import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  OFFLINE_STORAGE_KEY,
  getOfflineEntries,
  saveOfflineEntries,
  isLineComplete,
  statusFromReceived,
  caminhoDeStatus,
  aplicarStatusRecebimento,
  buildReceivingObservation,
  gravarItensRecebidos,
  parseQuantidade,
  limparSincronizadas,
  MAX_ENTRIES_FILA,
  ORDERS_CACHE_KEY,
  getCachedOrdersInfo,
  getCachedOrders,
  saveCachedOrders,
} from '../recebimentoHelpers';
import type { CamposStatusPedido, ReceivingEntry } from '../recebimentoHelpers';

const makeEntry = (overrides: Partial<ReceivingEntry> = {}): ReceivingEntry => ({
  pedido_id: 'PED-001',
  pedido_numero: 'OC-001',
  items: [{ item_id: 'ITEM-1', quantidade_recebida: 5, observacao: '' }],
  observacao_geral: '',
  timestamp: '2024-06-15T10:00:00Z',
  synced: false,
  ...overrides,
});

// â”€â”€â”€ OFFLINE_STORAGE_KEY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

describe('OFFLINE_STORAGE_KEY', () => {
  it('is a non-empty string', () => {
    expect(typeof OFFLINE_STORAGE_KEY).toBe('string');
    expect(OFFLINE_STORAGE_KEY.length).toBeGreaterThan(0);
  });

  it('equals "offline-receiving-entries"', () => {
    expect(OFFLINE_STORAGE_KEY).toBe('offline-receiving-entries');
  });

  it('uses kebab-case (no spaces, no underscores)', () => {
    expect(OFFLINE_STORAGE_KEY).not.toContain(' ');
    expect(OFFLINE_STORAGE_KEY).not.toContain('_');
    expect(OFFLINE_STORAGE_KEY).toMatch(/^[a-z-]+$/);
  });
});

// â”€â”€â”€ getOfflineEntries â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

describe('getOfflineEntries', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns empty array when nothing is stored', () => {
    const result = getOfflineEntries();
    expect(result).toEqual([]);
  });

  it('returns stored entries', () => {
    const entries = [makeEntry(), makeEntry({ pedido_id: 'PED-002', synced: true })];
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(entries));
    const result = getOfflineEntries();
    expect(result).toHaveLength(2);
  });

  it('preserves entry fields', () => {
    const entry = makeEntry({ pedido_id: 'PED-X', synced: true, observacao_geral: 'ok' });
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entry]));
    const result = getOfflineEntries();
    expect(result[0].pedido_id).toBe('PED-X');
    expect(result[0].synced).toBe(true);
    expect(result[0].observacao_geral).toBe('ok');
  });

  it('returns empty array when JSON is malformed', () => {
    localStorage.setItem(OFFLINE_STORAGE_KEY, 'not-valid-json');
    const result = getOfflineEntries();
    expect(result).toEqual([]);
  });

  it('returns empty array when key contains "[]"', () => {
    localStorage.setItem(OFFLINE_STORAGE_KEY, '[]');
    const result = getOfflineEntries();
    expect(result).toEqual([]);
  });

  it('returns array type', () => {
    expect(Array.isArray(getOfflineEntries())).toBe(true);
  });

  it('returns single entry array', () => {
    const entry = makeEntry();
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entry]));
    expect(getOfflineEntries()).toHaveLength(1);
  });

  it('returns entries with items array', () => {
    const entry = makeEntry({
      items: [
        { item_id: 'A', quantidade_recebida: 3, observacao: 'bom' },
        { item_id: 'B', quantidade_recebida: 7, observacao: '' },
      ],
    });
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entry]));
    const result = getOfflineEntries();
    expect(result[0].items).toHaveLength(2);
    expect(result[0].items[0].item_id).toBe('A');
  });
});

// â”€â”€â”€ saveOfflineEntries â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

describe('saveOfflineEntries', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores entries in localStorage', () => {
    const entries = [makeEntry()];
    saveOfflineEntries(entries);
    const raw = localStorage.getItem(OFFLINE_STORAGE_KEY);
    expect(raw).not.toBeNull();
  });

  it('stored value can be parsed back', () => {
    const entries = [makeEntry({ pedido_id: 'PED-SAVE' })];
    saveOfflineEntries(entries);
    const parsed = JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY)!);
    expect(parsed[0].pedido_id).toBe('PED-SAVE');
  });

  it('overwrites previously stored entries', () => {
    saveOfflineEntries([makeEntry({ pedido_id: 'OLD' })]);
    saveOfflineEntries([makeEntry({ pedido_id: 'NEW-1' }), makeEntry({ pedido_id: 'NEW-2' })]);
    const result = getOfflineEntries();
    expect(result).toHaveLength(2);
    expect(result[0].pedido_id).toBe('NEW-1');
  });

  it('stores empty array', () => {
    saveOfflineEntries([]);
    expect(getOfflineEntries()).toEqual([]);
  });

  it('round-trips synced flag correctly', () => {
    const entry = makeEntry({ synced: true });
    saveOfflineEntries([entry]);
    expect(getOfflineEntries()[0].synced).toBe(true);
  });

  it('round-trips timestamp correctly', () => {
    const ts = '2024-12-25T00:00:00Z';
    saveOfflineEntries([makeEntry({ timestamp: ts })]);
    expect(getOfflineEntries()[0].timestamp).toBe(ts);
  });

  it('stores multiple entries correctly', () => {
    const entries = [
      makeEntry({ pedido_id: 'P1' }),
      makeEntry({ pedido_id: 'P2' }),
      makeEntry({ pedido_id: 'P3' }),
    ];
    saveOfflineEntries(entries);
    const result = getOfflineEntries();
    expect(result).toHaveLength(3);
    expect(result.map(e => e.pedido_id)).toEqual(['P1', 'P2', 'P3']);
  });

  it('getOfflineEntries is idempotent (same result called twice)', () => {
    const entries = [makeEntry({ pedido_id: 'IDEM' })];
    saveOfflineEntries(entries);
    const r1 = getOfflineEntries();
    const r2 = getOfflineEntries();
    expect(r1).toEqual(r2);
  });

  it('round-trips items array with observacao values', () => {
    const entry = makeEntry({
      items: [{ item_id: 'Z', quantidade_recebida: 10, observacao: 'com avaria' }],
    });
    saveOfflineEntries([entry]);
    const result = getOfflineEntries();
    expect(result[0].items[0].observacao).toBe('com avaria');
    expect(result[0].items[0].quantidade_recebida).toBe(10);
  });
});

// ─── statusFromReceived / isLineComplete ────────────────────────────────────

describe('statusFromReceived', () => {
  const items = [
    { id: 'A', quantidade: 100 },
    { id: 'B', quantidade: 50 },
  ];

  it('marca parcial quando recebe 1 de 100 (nao entregue)', () => {
    expect(statusFromReceived(items, { A: 1, B: 0 })).toBe('parcial');
  });

  it('so marca entregue quando todas as linhas cobrem a quantidade pedida', () => {
    expect(statusFromReceived(items, { A: 100, B: 50 })).toBe('entregue');
  });

  it('marca parcial quando uma linha esta completa e a outra nao', () => {
    expect(statusFromReceived(items, { A: 100, B: 10 })).toBe('parcial');
  });

  it('nao mexe no status quando nada foi recebido', () => {
    expect(statusFromReceived(items, { A: 0, B: 0 })).toBeUndefined();
  });

  it('aceita recebimento acima do pedido como completo', () => {
    expect(statusFromReceived(items, { A: 120, B: 50 })).toBe('entregue');
  });

  it('isLineComplete compara com a quantidade pedida, nao com zero', () => {
    expect(isLineComplete({ quantidade: 10 }, 1)).toBe(false);
    expect(isLineComplete({ quantidade: 10 }, 10)).toBe(true);
  });
});

describe('buildReceivingObservation', () => {
  it('devolve null quando nao ha observacao', () => {
    expect(buildReceivingObservation({ A: '', B: '   ' }, '')).toBeNull();
  });

  it('consolida observacoes de itens e a geral', () => {
    expect(buildReceivingObservation({ A: 'caixa amassada' }, 'entregar depois'))
      .toBe('Itens: caixa amassada — entregar depois');
  });

  it('usa so a observacao geral quando nao ha nota por item', () => {
    expect(buildReceivingObservation({}, 'faltou 1 unidade')).toBe('faltou 1 unidade');
  });

  it('acrescenta a nota nova em vez de apagar a observacao que a OC gravou', () => {
    expect(buildReceivingObservation({}, 'faltou 1 unidade', 'entregar em 2 remessas'))
      .toBe('entregar em 2 remessas — faltou 1 unidade');
  });

  it('nao duplica a nota quando o sync offline repete a gravacao', () => {
    expect(buildReceivingObservation({}, 'faltou 1 unidade', 'faltou 1 unidade'))
      .toBe('faltou 1 unidade');
  });

  it('devolve null sem nota nova, para nao sobrescrever a observacao do pedido', () => {
    expect(buildReceivingObservation({ A: '   ' }, '  ', 'entregar em 2 remessas')).toBeNull();
  });
});

describe('gravarItensRecebidos', () => {
  const itens = [
    { item_id: 'ITEM-1', quantidade_recebida: 5 },
    { item_id: 'ITEM-2', quantidade_recebida: 2 },
  ];

  it('grava todos os itens e devolve null quando todos atualizam', async () => {
    const chamadas: [string, number][] = [];
    const erro = await gravarItensRecebidos(itens, async (id, quantidade) => {
      chamadas.push([id, quantidade]);
      return { data: [{ id }], error: null };
    });

    expect(erro).toBeNull();
    expect(chamadas).toEqual([['ITEM-1', 5], ['ITEM-2', 2]]);
  });

  it('acusa a linha que a RLS filtrou em silencio (0 linhas, sem erro)', async () => {
    const erro = await gravarItensRecebidos(
      [{ item_id: 'ITEM-9', quantidade_recebida: 1 }],
      async () => ({ data: [], error: null }),
    );

    expect(erro).toContain('ITEM-9');
    expect(erro).toContain('nenhuma linha atualizada');
  });

  it('devolve a mensagem do banco e para no primeiro item que falhar', async () => {
    const tentados: string[] = [];
    const erro = await gravarItensRecebidos(itens, async (id) => {
      tentados.push(id);
      return id === 'ITEM-1'
        ? { data: null, error: { message: 'permission denied for table pedido_itens' } }
        : { data: [{ id }], error: null };
    });

    expect(erro).toContain('permission denied');
    expect(tentados).toEqual(['ITEM-1']);
  });

  it('a tela confere as linhas afetadas e repassa a observacao existente', async () => {
    const src = await readFile(
      join(process.cwd(), 'src/pages/recebimento/RecebimentoOffline.tsx'),
      'utf8',
    );

    expect(src).toContain('gravarItensRecebidos(entry.items, atualizarItem)');
    expect(src).toContain('selectedOrder.observacoes ?? null');
    expect(src).not.toMatch(/\.update\(\{ quantidade_recebida: item\.quantidade_recebida \}\)/);
  });
});

// Contrato copiado de public.validate_pedido_status_transition no banco (trigger
// trg_validate_pedido_status). Qualquer aresta fora desta tabela derruba o UPDATE.
const TRANSICOES_DO_BANCO: Record<string, string[]> = {
  pendente: ['aprovado', 'cancelado'],
  aprovado: ['enviado', 'em_transito', 'cancelado'],
  enviado: ['em_transito', 'entregue', 'cancelado'],
  em_transito: ['entregue', 'parcial', 'cancelado'],
  entregue: ['parcial'],
  parcial: ['entregue'],
  cancelado: [],
  concluido: [],
};

describe('caminhoDeStatus', () => {
  it('nao gera transicao quando o pedido ja esta no alvo', () => {
    expect(caminhoDeStatus('entregue', 'entregue')).toEqual([]);
    expect(caminhoDeStatus('parcial', 'parcial')).toEqual([]);
  });

  it('aprovado nao pula direto para entregue nem para parcial', () => {
    expect(caminhoDeStatus('aprovado', 'entregue')).toEqual(['em_transito', 'entregue']);
    expect(caminhoDeStatus('aprovado', 'parcial')).toEqual(['em_transito', 'parcial']);
  });

  it('enviado vai direto para entregue mas passa por em_transito no parcial', () => {
    expect(caminhoDeStatus('enviado', 'entregue')).toEqual(['entregue']);
    expect(caminhoDeStatus('enviado', 'parcial')).toEqual(['em_transito', 'parcial']);
  });

  it('em_transito entrega ou parcializa em um passo', () => {
    expect(caminhoDeStatus('em_transito', 'entregue')).toEqual(['entregue']);
    expect(caminhoDeStatus('em_transito', 'parcial')).toEqual(['parcial']);
  });

  it('parcial completa pelo caminho ja existente', () => {
    expect(caminhoDeStatus('parcial', 'entregue')).toEqual(['entregue']);
    expect(caminhoDeStatus('entregue', 'parcial')).toEqual(['parcial']);
  });

  it('pendente chega ao recebimento passando pela aprovacao', () => {
    expect(caminhoDeStatus('pendente', 'entregue')).toEqual(['aprovado', 'em_transito', 'entregue']);
  });

  it('sem caminho legal devolve null em vez de gravar status proibido', () => {
    expect(caminhoDeStatus('cancelado', 'entregue')).toBeNull();
    expect(caminhoDeStatus('cancelado', 'parcial')).toBeNull();
    expect(caminhoDeStatus('concluido', 'parcial')).toBeNull();
  });

  it('toda aresta produzida existe na maquina de estados do banco', () => {
    const origens = Object.keys(TRANSICOES_DO_BANCO);
    for (const origem of origens) {
      for (const alvo of ['entregue', 'parcial'] as const) {
        const caminho = caminhoDeStatus(origem, alvo);
        if (!caminho) continue;
        let atual = origem;
        for (const passo of caminho) {
          expect(TRANSICOES_DO_BANCO[atual], `${atual} -> ${passo}`).toContain(passo);
          atual = passo;
        }
        expect(atual).toBe(alvo);
      }
    }
  });
});

describe('aplicarStatusRecebimento', () => {
  const ok = async () => ({ error: null });

  it('passa por em_transito antes de entregar um pedido aprovado', async () => {
    const patches: { id: string; campos: CamposStatusPedido }[] = [];
    const erro = await aplicarStatusRecebimento(
      async (id, campos) => { patches.push({ id, campos }); return ok(); },
      'PED-1', 'aprovado', 'entregue', 'recebido com avaria',
    );

    expect(erro).toBeNull();
    expect(patches.map(p => p.campos.status)).toEqual(['em_transito', 'entregue']);
    expect(patches[0].campos.observacoes).toBe('recebido com avaria');
    expect(patches[1].campos.observacoes).toBeUndefined();
    expect(patches[0].campos.data_entrega).toBeUndefined();
    expect(typeof patches[1].campos.data_entrega).toBe('string');
  });

  it('devolve a mensagem do banco e para no primeiro passo que falhar', async () => {
    const patches: (string | undefined)[] = [];
    const erro = await aplicarStatusRecebimento(
      async (_id, campos) => {
        patches.push(campos.status);
        return campos.status === 'entregue'
          ? { error: { message: 'Transicao de status invalida' } }
          : ok();
      },
      'PED-1', 'aprovado', 'entregue',
    );

    expect(erro).toBe('Transicao de status invalida');
    expect(patches).toEqual(['em_transito', 'entregue']);
  });

  it('nao toca no banco quando nao existe caminho legal', async () => {
    let chamadas = 0;
    const erro = await aplicarStatusRecebimento(
      async () => { chamadas++; return ok(); },
      'PED-1', 'cancelado', 'entregue',
    );

    expect(erro).toBe('Transicao de status invalida: cancelado -> entregue');
    expect(chamadas).toBe(0);
  });

  it('so grava observacoes quando o pedido ja esta no status alvo', async () => {
    const patches: CamposStatusPedido[] = [];
    const erro = await aplicarStatusRecebimento(
      async (_id, campos) => { patches.push(campos); return ok(); },
      'PED-1', 'entregue', 'entregue', 'conferido',
    );

    expect(erro).toBeNull();
    expect(patches).toEqual([{ observacoes: 'conferido' }]);
  });
});


// --- fila offline: limpeza e cota -------------------------------------------------

describe('limparSincronizadas', () => {
  it('remove o que ja entrou no banco e mantem o que ainda falta', () => {
    const entries = [
      makeEntry({ timestamp: 't1', synced: true }),
      makeEntry({ timestamp: 't2', synced: false }),
      makeEntry({ timestamp: 't3', synced: true }),
    ];
    const restantes = limparSincronizadas(entries);
    expect(restantes.map(e => e.timestamp)).toEqual(['t2']);
  });

  it('mantem entrada bloqueada: ela guarda uma conferencia que nao chegou ao pedido', () => {
    const entries = [
      makeEntry({ timestamp: 'b1', synced: false, bloqueada: { motivo: 'mudou no banco', em: 'x' } }),
    ];
    expect(limparSincronizadas(entries)).toHaveLength(1);
  });

  it('corta o excesso pelas entradas mais novas quando passa do teto', () => {
    const entries = Array.from({ length: MAX_ENTRIES_FILA + 5 }, (_, i) =>
      makeEntry({ timestamp: `t${String(i).padStart(4, '0')}`, synced: false }),
    );
    const restantes = limparSincronizadas(entries);
    expect(restantes).toHaveLength(MAX_ENTRIES_FILA);
    expect(restantes[0].timestamp).toBe('t0005');
    expect(restantes[restantes.length - 1].timestamp).toBe(`t${String(MAX_ENTRIES_FILA + 4).padStart(4, '0')}`);
  });
});

describe('cache de pedidos com data', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guarda e devolve a hora em que o cache foi gravado', () => {
    saveCachedOrders([], new Date('2026-12-12T08:30:00Z'));
    const info = getCachedOrdersInfo();
    expect(info?.savedAt).toBe('2026-12-12T08:30:00.000Z');
  });

  it('le o formato antigo (array puro) sem perder o cache de quem ja usava a tela', () => {
    localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify([{ id: 'P1', numero: 'OC-1' }]));
    const info = getCachedOrdersInfo();
    expect(info?.orders).toHaveLength(1);
    expect(info?.savedAt).toBeNull();
  });

  it('getCachedOrders continua devolvendo so a lista', () => {
    localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify({ orders: [{ id: 'P1' }], savedAt: 'x' }));
    expect(getCachedOrders()).toHaveLength(1);
  });

  it('devolve null quando o cache esta corrompido', () => {
    localStorage.setItem(ORDERS_CACHE_KEY, '{nao-e-json');
    expect(getCachedOrdersInfo()).toBeNull();
  });
});

describe('parseQuantidade', () => {
  it('aceita inteiro digitado', () => {
    expect(parseQuantidade('12')).toEqual({ valor: 12, descartouFracao: false });
  });

  it('marca a fracao descartada em vez de truncar em silencio', () => {
    expect(parseQuantidade('2.7')).toEqual({ valor: 2, descartouFracao: true });
    expect(parseQuantidade('2,7')).toEqual({ valor: 2, descartouFracao: true });
  });

  it('trata campo vazio, texto e negativo como zero', () => {
    expect(parseQuantidade('')).toEqual({ valor: 0, descartouFracao: false });
    expect(parseQuantidade('abc')).toEqual({ valor: 0, descartouFracao: false });
    expect(parseQuantidade('-5')).toEqual({ valor: 0, descartouFracao: false });
  });
});
