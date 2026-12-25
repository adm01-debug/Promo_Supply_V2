import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SPOT_QUOTA_RESERVE,
  upsertBatchedSpotPedidos,
  SpotUpsertError,
  buildInternalReference,
  chunk,
  decodeServiceCode,
  describeSpotError,
  evaluateQuota,
  extractPriceTiers,
  parseCatalogs,
  parseSpotDecimal,
  priceForQuantity,
  readOrdersDetails,
  parseSpotDate,
  assignInternalReferences,
  SPOT_ORDER_STATUSES,
  resolveCategoryName,
  splitTypeCodes,
  spotProductImageUrl,
} from '../../../supabase/functions/_shared/spot_api';

describe('parseSpotDecimal', () => {
  it('converte vírgula decimal (HandlingCosts "2,5")', () => {
    expect(parseSpotDecimal('2,5')).toBe(2.5);
  });
  it('aceita número e string com espaços', () => {
    expect(parseSpotDecimal(0.342)).toBe(0.342);
    expect(parseSpotDecimal(' 1 234,75 ')).toBeCloseTo(1234.75);
  });
  it('devolve null para vazio ou inválido', () => {
    expect(parseSpotDecimal('')).toBeNull();
    expect(parseSpotDecimal(null)).toBeNull();
    expect(parseSpotDecimal('abc')).toBeNull();
    expect(parseSpotDecimal(Number.NaN)).toBeNull();
  });
});

describe('decodeServiceCode', () => {
  it('decodifica o formato padrão de 4 partes', () => {
    expect(decodeServiceCode('11103.18.23.SCR1-01-01')).toEqual({
      productReference: '11103',
      componentId: '18',
      locationId: '23',
      tableCodeOption: 'SCR1-01-01',
    });
  });
  it('junta partes 4+5 quando o split dá 5 elementos', () => {
    expect(decodeServiceCode('11103.18.23.SCR1-01.F')?.tableCodeOption).toBe('SCR1-01.F');
  });
  it('rejeita códigos incompletos', () => {
    expect(decodeServiceCode('11103.18.23')).toBeNull();
    expect(decodeServiceCode('')).toBeNull();
  });
});

describe('describeSpotError', () => {
  it('trata ausência de erro como sucesso', () => {
    expect(describeSpotError(null)).toBeNull();
    expect(describeSpotError(undefined)).toBeNull();
  });
  it('marca 13 como reautenticável e w2 como retryable', () => {
    expect(describeSpotError('13')?.reauth).toBe(true);
    expect(describeSpotError('w2')?.retryable).toBe(true);
    expect(describeSpotError('w2')?.reauth).toBe(false);
  });
  it('marca 22 (Invalid session) como reautenticável', () => {
    // Observado em producao no getOrders (12/2026): o token do portal cai e a
    // SPOT responde {"ErrorCode":22,"ErrorMessage":"Invalid session."}. Fora do
    // mapa o codigo virava "desconhecido nao-retentavel" e a edge nunca
    // reautenticava, entao spot_pedidos ficava vazio mesmo com status success.
    expect(describeSpotError(22)?.reauth).toBe(true);
    expect(describeSpotError(22)?.message).toMatch(/inv[aá]lida/i);
  });
  it('erro 14 e 70 não são retentáveis', () => {
    expect(describeSpotError('14')?.retryable).toBe(false);
    expect(describeSpotError('70')?.message).toMatch(/duplicada/i);
  });
  it('usa fallback para códigos desconhecidos', () => {
    const info = describeSpotError('999', 'boom');
    expect(info?.code).toBe('999');
    expect(info?.message).toBe('boom');
  });
});

describe('evaluateQuota', () => {
  it('permite endpoints ilimitados', () => {
    expect(evaluateQuota('OrderV1', 5_000).allowed).toBe(true);
  });
  it('bloqueia Stocks acima de 96 menos a reserva', () => {
    expect(evaluateQuota('Stocks', 90).allowed).toBe(true);
    expect(evaluateQuota('Stocks', 96 - SPOT_QUOTA_RESERVE).allowed).toBe(false);
  });
  it('bloqueia catálogo acima de 22 menos a reserva', () => {
    expect(evaluateQuota('products', 19).allowed).toBe(true);
    expect(evaluateQuota('products', 20).allowed).toBe(false);
    expect(evaluateQuota('products', 20).reason).toMatch(/Limite diário/);
  });
});

describe('parseCatalogs e TypeCodes', () => {
  it('divide catálogos multi-valor sem duplicar', () => {
    expect(parseCatalogs('SPOT, Novidades ,SPOT')).toEqual(['SPOT', 'Novidades']);
    expect(parseCatalogs('')).toEqual([]);
  });
  it('separa TypeCode legado do novo', () => {
    expect(splitTypeCodes('10', '0035')).toEqual({ legacy: '10', modern: '0035' });
    expect(splitTypeCodes('0028')).toEqual({ legacy: null, modern: '0028' });
  });
  it('resolve categoria por qualquer um dos dois códigos', () => {
    expect(resolveCategoryName('10', null)).toBe('Squeezes & Copos');
    expect(resolveCategoryName(null, '0034')).toBe('Esporte & Ar Livre');
    expect(resolveCategoryName('999', null)).toBeNull();
  });
});

describe('faixas de preço', () => {
  const optional = { MinQt1: 1, Price1: 1.5, MinQt2: 100, Price2: '1,2', MinQt3: 0, Price3: 9 };
  it('extrai e ordena faixas válidas', () => {
    expect(extractPriceTiers(optional)).toEqual([
      { minQty: 1, price: 1.5 },
      { minQty: 100, price: 1.2 },
    ]);
  });
  it('escolhe o preço da maior faixa atingida', () => {
    const tiers = extractPriceTiers(optional);
    expect(priceForQuantity(tiers, 50)).toBe(1.5);
    expect(priceForQuantity(tiers, 100)).toBe(1.2);
    expect(priceForQuantity([], 10)).toBeNull();
  });
});

describe('readOrdersDetails', () => {
  it('lê a chave OrdersDetails (com S)', () => {
    expect(readOrdersDetails({ OrdersDetails: [{ OrderStamp: 'ws1' }] })).toHaveLength(1);
  });
  it('aceita a grafia legada e payloads inválidos', () => {
    expect(readOrdersDetails({ OrderDetails: [{}] })).toHaveLength(1);
    expect(readOrdersDetails(null)).toEqual([]);
  });
});

describe('pedidos por status (OrdersV1)', () => {
  it('nao usa ALL: a API responde lista vazia sem erro', () => {
    expect(SPOT_ORDER_STATUSES).not.toContain('ALL');
    expect(new Set(SPOT_ORDER_STATUSES).size).toBe(8);
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    expect(edge).not.toMatch(/status:\s*["']ALL["']/i);
    expect(edge).toContain('for (const status of SPOT_ORDER_STATUSES)');
    // Rajada derruba a sessao na SPOT (erro 22) — tem de ser em serie.
    expect(edge).not.toMatch(/Promise\.all\(\s*SPOT_ORDER_STATUSES/);
  });

  it('nao pre-valida a sessao com ValidateSession a cada ciclo', () => {
    // Medido em prod 2026-12-21: ValidateSession respondia 0 para um token que
    // a chamada seguinte aceitava, cada reautenticacao abria sessao nova na
    // SPOT (34 em 19/12) e a rajada fazia a seguinte voltar sem token e cair
    // para erro 22. A sessao passa a ser validada pela propria chamada: o
    // erro 22 e' o sinal de sessao morta, tratado no callSpot.
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    expect(edge).not.toContain('/ValidateSession?token=');
    expect(edge).not.toMatch(/validateSession\s*\(/);
    // Token em cache dentro da validade e' usado sem ida extra na SPOT.
    expect(edge).toMatch(/if \(cached && age < SESSION_TTL_MS\) return cached;/);
  });

  // A regra antiga ("duas falhas seguidas") nunca era atingida: `authFailures`
  // vivia dentro de `callSpot` e `getOrders` faz um callSpot por status, entao o
  // contador zerava a cada chamada e o token recusado voltava eternamente.
  it('troca a sessao logo na primeira recusa do token', () => {
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    expect(edge).toContain('const REAUTH_PER_CALL = 1;');
    expect(edge).toContain('token = await authenticatePaced(db, logger);');
  });

  // 2026-12-25: a SPOT devolvia Token novo mas o antigo levava erro 22 por
  // alguns instantes; o ciclo morria no meio das 8 consultas e so 19 de 59
  // ciclos em 24h entregavam os 8 status.
  it('espaca autenticacao e chamadas para a SPOT nao derrubar a sessao', () => {
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    expect(edge).toContain('const MIN_SPOT_INTERVAL_MS = 3000;');
    // O slot e' reservado antes da chamada, senao dois ciclos concorrentes
    // pegam o mesmo horario e saem em rajada.
    expect(edge).toMatch(/lastSpotCallAt = Date\.now\(\);\s*[\s\S]*?return authenticate/);
    expect(edge).toMatch(/const pacing = lastSpotCallAt \+ MIN_SPOT_INTERVAL_MS - Date\.now\(\);/);
  });

  it('invalida o token recusado antes de pedir outro', () => {
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    const posInvalidacao = edge.indexOf('update({ is_valid: false })');
    const posNovoToken = edge.indexOf('token = await authenticatePaced(db, logger);');
    expect(posInvalidacao).toBeGreaterThan(-1);
    expect(posNovoToken).toBeGreaterThan(posInvalidacao);
  });

  it('sem Token novo da SPOT, segue com a sessao em cache', () => {
    const edge = readFileSync(resolve(__dirname, '../../../supabase/functions/spot-api/index.ts'), 'utf8');
    expect(edge).toContain('API SPOT nao devolveu token novo');
  });

  it('le a data no formato dia/mes/ano da SPOT', () => {
    expect(parseSpotDate('13/3/2026')).toBe('2026-03-13');
    expect(parseSpotDate('6/3/2026')).toBe('2026-03-06');
    expect(parseSpotDate('2026-03-06T10:00:00')).toBe('2026-03-06');
  });

  it('referencia repetida fica so com o pedido vigente, e quem perde vem antes no lote', () => {
    const rows = assignInternalReferences([
      ['novo', { Status: 'PROCESSED', Date: '13/3/2026', InternalReference: 'PEDIDO 1' }],
      ['velho', { Status: 'CANCELED', Date: '14/3/2026', InternalReference: 'PEDIDO 1' }],
      ['outro', { Status: 'CANCELED', Date: '1/3/2026', InternalReference: 'PEDIDO 2' }],
      ['vazio', { Status: 'PROCESSING', Date: '', InternalReference: '' }],
    ]);
    const ref = Object.fromEntries(rows.map((r) => [r.stamp, r.internalReference]));
    expect(ref).toEqual({ novo: 'PEDIDO 1', velho: null, outro: 'PEDIDO 2', vazio: null });
    const primeiraComRef = rows.findIndex((r) => r.internalReference !== null);
    expect(rows.slice(primeiraComRef).every((r) => r.internalReference !== null)).toBe(true);
  });

  it('data vazia ou impossivel vira null, nunca erro de gravacao', () => {
    for (const v of ['', null, undefined, '31/2/2026', 'a confirmar']) expect(parseSpotDate(v)).toBeNull();
  });
});

describe('utilitários', () => {
  it('gera referências internas únicas', () => {
    const a = buildInternalReference();
    const b = buildInternalReference();
    expect(a).not.toBe(b);
    expect(a.startsWith('PS-')).toBe(true);
  });
  it('monta URL de imagem a partir do SKU', () => {
    expect(spotProductImageUrl('93269-103')).toBe('https://ws.spotgifts.com.br/Products/93269_103.jpg');
    expect(spotProductImageUrl('')).toBeNull();
  });
  it('divide arrays grandes em lotes', () => {
    const items = Array.from({ length: 1001 }, (_, i) => i);
    const batches = chunk(items, 500);
    expect(batches).toHaveLength(3);
    expect(batches[2]).toHaveLength(1);
    expect(() => chunk(items, 0)).toThrow();
  });
});


describe('spot-api: acoes do cron', () => {
  const fonte = readFileSync(resolve(process.cwd(), 'supabase/functions/spot-api/index.ts'), 'utf8');

  const extraiSet = (nome: string): string[] => {
    const re = new RegExp('const ' + nome + '[^=]*= new Set<Action>\\(\\[([\\s\\S]*?)\\]\\)');
    const m = fonte.match(re);
    if (!m) throw new Error('nao achei ' + nome);
    const acoes: string[] = [];
    const re2 = /"([A-Za-z]+)"/g;
    let x;
    while ((x = re2.exec(m[1])) !== null) acoes.push(x[1]);
    return acoes;
  };

  it('permite getOrders no cron — sem isso spot_pedidos fica vazio', () => {
    expect(extraiSet('CRON_ACTIONS')).toContain('getOrders');
  });

  it('os syncs de catalogo sairam do cron — o catalogo agora vem do PIM (INT-01)', () => {
    const cron = extraiSet('CRON_ACTIONS');
    for (const a of ['syncCatalog', 'syncCustomization', 'syncStock']) {
      expect(cron).not.toContain(a);
      expect(extraiSet('VALID_ACTIONS')).not.toContain(a);
    }
  });

  it('nao sobra writer do espelho local de catalogo no codigo da edge', () => {
    for (const tabela of ['spot_produtos', 'spot_skus', 'spot_estoque', 'spot_customization_options']) {
      expect(fonte).not.toContain(`"${tabela}"`);
    }
  });

  it('mantem createOrder fora do cron — cria compromisso financeiro', () => {
    expect(extraiSet('CRON_ACTIONS')).not.toContain('createOrder');
  });

  it('getOrders envia o parametro Status - a API SPOT responde ErrorCode 2 sem ele', () => {
    const bloco = fonte.match(/callSpot<Record<string, unknown>>\(db, logger, "OrdersV1"[\s\S]{0,200}?\);/);
    expect(bloco?.[0] ?? '').toMatch(/query: { status,/);
  });

  it('readOrdersDetails desembrulha OrderV1Result do OrderV1', () => {
    // OrderV1 devolve { OrderV1Result: { OrderDetails: [...] } }; o leitor plano
    // lia [] e createOrder nunca gravava o pedido criado.
    const envelopado = { OrderV1Result: { OrderDetails: [{ OrderStamp: 'ABC123' }] } };
    expect(readOrdersDetails(envelopado)).toHaveLength(1);
    expect(readOrdersDetails(envelopado)[0].OrderStamp).toBe('ABC123');
  });

  it('readOrdersDetails continua lendo a resposta plana do OrdersV1', () => {
    const plano = { OrdersDetails: [{ OrderStamp: 'X1' }, { OrderStamp: 'X2' }] };
    expect(readOrdersDetails(plano)).toHaveLength(2);
  });

  it('readOrdersDetails aceita OrderDetails singular', () => {
    expect(readOrdersDetails({ OrderDetails: [{ OrderStamp: 'S1' }] })).toHaveLength(1);
  });

  it('readOrdersDetails devolve [] para payload sem detalhes', () => {
    expect(readOrdersDetails({ ErrorCode: 2 })).toEqual([]);
    expect(readOrdersDetails(null)).toEqual([]);
  });
  it('toda acao do cron existe em VALID_ACTIONS (senao 400 antes do 403)', () => {
    const validas = extraiSet('VALID_ACTIONS');
    for (const a of extraiSet('CRON_ACTIONS')) expect(validas).toContain(a);
  });
});

describe('spot-api: cota contada por requisicao HTTP', () => {
  const fonte = readFileSync(resolve(process.cwd(), 'supabase/functions/spot-api/index.ts'), 'utf8');

  const bloco = (assinatura: string, fim = '\n}'): string => {
    const inicio = fonte.indexOf(assinatura);
    if (inicio < 0) throw new Error('nao achei ' + assinatura);
    const termino = fonte.indexOf(fim, inicio);
    if (termino < 0) throw new Error('nao achei o fim de ' + assinatura);
    return fonte.slice(inicio, termino);
  };

  it('usedToday ignora a recusa por quota — ela nao chega ao fornecedor', () => {
    expect(bloco('async function usedToday(')).toContain('.neq("status", "quota_blocked")');
  });

  it('cada tentativa HTTP abre a propria linha de log, antes do fetch', () => {
    const exec = bloco('const execute = async (', '\n  };');
    expect(exec).toContain('openAttempt(db, endpoint, action)');
    expect(exec.indexOf('openAttempt')).toBeLessThan(exec.indexOf('await fetch('));
  });

  it('a resposta fecha a linha da tentativa com sucesso ou erro', () => {
    const exec = bloco('const execute = async (', '\n  };');
    expect(exec).toContain('closeAttempt(db, attemptId, { status: "success"');
    expect(exec).toContain('status: "error"');
  });

  it('nao grava linha extra por chamada logica — contaria a cota duas vezes', () => {
    const chamada = bloco('async function callSpot<');
    expect(chamada.match(/logCall\(/g) ?? []).toHaveLength(1);
    expect(chamada).toContain('status: "quota_blocked"');
  });
});

describe('upsertBatchedSpotPedidos', () => {
  const logger = { errors: [] as string[], warns: [] as string[],
    error(m: string) { this.errors.push(m); }, warn(m: string) { this.warns.push(m); } };

  /** Client falso que reproduz o indice unico (spot_order_id + internal_reference). */
  function fakeDb() {
    const store = new Map<string, Record<string, unknown>>();
    const refs = new Set<string>();
    store.set('A', { spot_order_id: 'A', internal_reference: 'REF-1' });
    refs.add('REF-1');
    return {
      store,
      from() {
        return {
          upsert: async (values: unknown, opts?: { onConflict?: string }) => {
            const list = Array.isArray(values) ? values : [values as Record<string, unknown>];
            for (const row of list) {
              const ref = row.internal_reference;
              const sameRow = store.get(String(row.spot_order_id));
              if (typeof ref === 'string' && refs.has(ref) && sameRow?.internal_reference !== ref) {
                return { error: { code: '23505', message:
                  'duplicate key value violates unique constraint "idx_spot_pedidos_internal_ref"' } };
              }
              store.set(String(row.spot_order_id), { ...row });
              if (typeof ref === 'string') refs.add(ref);
            }
            void opts;
            return { error: null };
          },
        };
      },
    };
  }

  it('referencia ja usada por pedido fora do lote nao derruba a gravacao', async () => {
    const db = fakeDb();
    const r = await upsertBatchedSpotPedidos({
      db, logger, table: 'spot_pedidos',
      rows: [{ spot_order_id: 'B', internal_reference: 'REF-1' }, { spot_order_id: 'C', internal_reference: 'REF-2' }],
    });
    expect(r).toEqual({ saved: 2, withoutReference: 1 });
    expect(db.store.get('A')!.internal_reference).toBe('REF-1');
    expect(db.store.get('B')!.internal_reference).toBeNull();
    expect(db.store.get('C')!.internal_reference).toBe('REF-2');
    expect(logger.warns[logger.warns.length - 1]).toContain('1 pedido(s) ficaram sem');
  });

  it('conflito de spot_order_id que nao seja de referencia continua estourando', async () => {
    const db = { from: () => ({ upsert: async () => ({ error: { code: '23505', message: 'duplicate key value violates unique constraint "spot_pedidos_spot_order_id_key"' } }) }) };
    await expect(upsertBatchedSpotPedidos({ db, logger, table: 'spot_pedidos', rows: [{ spot_order_id: 'X' }] }))
      .rejects.toBeInstanceOf(SpotUpsertError);
  });

  it('sem colisao grava o lote inteiro em uma chamada', async () => {
    const calls: number[] = [];
    const db = { from: () => ({ upsert: async (v: unknown) => { calls.push(Array.isArray(v) ? v.length : 1); return { error: null }; } }) };
    const r = await upsertBatchedSpotPedidos({ db, logger, table: 'spot_pedidos', rows: [{ spot_order_id: '1' }, { spot_order_id: '2' }] });
    expect(r).toEqual({ saved: 2, withoutReference: 0 });
    expect(calls).toEqual([2]);
  });
});
