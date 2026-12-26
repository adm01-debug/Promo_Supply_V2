import { assertEquals, assertMatch } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import {
  baixarComprovante,
  type BancoComprovantes,
  criarHandlerPagamentoEfetuado,
  RecusaDeNegocio,
  type ResultadoRegistro,
  urlDeDownloadValida,
} from './pagamentoEfetuado.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-15T14:05:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';
const TENANT = '11111111-2222-4333-8444-555555555555';
const PDF: Uint8Array<ArrayBuffer> = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x31, 0x32, 0x33]);

async function sha256(b: Uint8Array<ArrayBuffer>): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function envelope(sobre: { dados?: Record<string, unknown>; comprovante?: Record<string, unknown>; raiz?: Record<string, unknown> } = {}) {
  return {
    evento_id: EVENTO,
    tipo: 'pagamento.efetuado',
    versao: 1,
    origem: 'finance',
    ocorrido_em: '2026-12-15T14:03:21.482913+00:00',
    ids: {
      supply_pedido_compra_id: OC,
      supply_pagamento_id: 'e3a6a0f0-61a4-4c3a-b1d1-7f6c2b9d0001',
      finance_conta_pagar_id: 'c1d2e3f4-0000-4000-8000-000000000001',
      finance_transferencia_id: '9a8b7c6d-0000-4000-8000-000000000002',
    },
    dados: {
      idempotency_key: `pagamento.efetuado:${OC}:2`,
      compra_numero: 'OC-2026-0001',
      parcela: 2,
      total_parcelas: 3,
      valor: 987.65,
      valor_solicitado: 1000,
      moeda: 'BRL',
      data_pagamento: '2026-12-15',
      meio: 'pix',
      comprovante: {
        bucket: 'comprovantes-financeiro',
        caminho: 'emp/pagamentos/cp/tr.pdf',
        mime_type: 'application/pdf',
        tamanho_bytes: PDF.length,
        sha256: await sha256(PDF),
        url_assinada: 'https://fin.supabase.co/storage/v1/object/sign/comprovantes-financeiro/emp/tr.pdf?token=abc',
        url_expira_em: '2026-12-22T14:03:21.000Z',
        ...(sobre.comprovante ?? {}),
      },
      ...(sobre.dados ?? {}),
    },
    ...(sobre.raiz ?? {}),
  };
}

async function post(corpo: unknown, opts: { segredo?: string; sinal?: Record<string, string>; ts?: number } = {}): Promise<Request> {
  const texto = JSON.stringify(corpo);
  const cab = await cabecalhosAssinados(opts.segredo ?? SEGREDO, texto, opts.ts ?? AGORA);
  return new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST',
    headers: { ...cab, ...(opts.sinal ?? {}) },
    body: texto,
  });
}

/** Banco em memória com as duas travas do SQL: evento_id e chave da parcela. */
function criarBancoFake(opts: { recusa?: string } = {}) {
  const eventos = new Set<string>();
  const comprovantes = new Map<string, { id: string; arquivo: string | null }>();
  const chamadas = { registrar: 0, anexar: 0, falhas: [] as string[] };
  const banco: BancoComprovantes = {
    registrar(e) {
      chamadas.registrar++;
      if (opts.recusa) return Promise.reject(new RecusaDeNegocio(opts.recusa, opts.recusa));
      const chave = String(e.dados.idempotency_key);
      let r: ResultadoRegistro;
      if (eventos.has(e.evento_id) || comprovantes.has(chave)) {
        const c = comprovantes.get(chave)!;
        r = { repetido: true, comprovante_id: c.id, pedido_id: OC, tenant_id: TENANT, envio_status: c.arquivo ? 'pendente_envio' : 'aguardando_arquivo', arquivo_pendente: !c.arquivo };
      } else {
        const c = { id: crypto.randomUUID(), arquivo: null };
        comprovantes.set(chave, c);
        r = { repetido: false, comprovante_id: c.id, pedido_id: OC, tenant_id: TENANT, envio_status: 'aguardando_arquivo', arquivo_pendente: true };
      }
      eventos.add(e.evento_id);
      return Promise.resolve(r);
    },
    anexar(a) {
      chamadas.anexar++;
      for (const c of comprovantes.values()) {
        if (c.id === a.comprovante_id && !c.arquivo) {
          c.arquivo = a.caminho;
          return Promise.resolve(true);
        }
      }
      return Promise.resolve(false);
    },
    registrarFalha(_id, erro) {
      chamadas.falhas.push(erro);
      return Promise.resolve();
    },
  };
  return { banco, comprovantes, chamadas };
}

function criarArmazemFake() {
  const guardados: Array<{ caminho: string; mime: string; bytes: number }> = [];
  return {
    guardados,
    armazem: {
      guardar(caminho: string, bytes: Uint8Array, mime: string) {
        guardados.push({ caminho, mime, bytes: bytes.length });
        return Promise.resolve();
      },
    },
  };
}

function criarBuscaFake(corpo: Uint8Array<ArrayBuffer> | null, status = 200) {
  const urls: string[] = [];
  const opcoes: RequestInit[] = [];
  const buscar = ((url: string | URL, init?: RequestInit) => {
    urls.push(String(url));
    opcoes.push(init ?? {});
    return Promise.resolve(new Response(corpo, { status }));
  }) as typeof fetch;
  return { buscar, urls, opcoes };
}

function montar(extra: { banco?: BancoComprovantes; buscar?: typeof fetch; segredos?: string[] } = {}) {
  const b = criarBancoFake();
  const a = criarArmazemFake();
  const f = criarBuscaFake(PDF);
  const logs: unknown[][] = [];
  const handler = criarHandlerPagamentoEfetuado({
    segredos: extra.segredos ?? [SEGREDO],
    banco: extra.banco ?? b.banco,
    armazem: a.armazem,
    buscar: extra.buscar ?? f.buscar,
    agoraMs: () => AGORA,
    logErro: (...args) => logs.push(args),
  });
  return { handler, b, a, f, logs };
}

Deno.test('assinatura: sem cabeçalhos, errada, fora da janela e sem segredo recusam antes de tocar no banco', async () => {
  const { handler, b } = montar();
  const corpo = await envelope();
  const semAssinatura = new Request('https://supply.test/', { method: 'POST', body: JSON.stringify(corpo) });
  assertEquals((await handler(semAssinatura)).status, 401);
  assertEquals((await handler(await post(corpo, { segredo: 'outro' }))).status, 401);
  assertEquals((await handler(await post(corpo, { ts: AGORA - 10 * 60_000 }))).status, 401);
  assertEquals((await handler(new Request('https://supply.test/', { method: 'GET' }))).status, 405);
  const semSegredo = montar({ segredos: [] });
  assertEquals((await semSegredo.handler(await post(corpo))).status, 500);
  assertEquals(b.chamadas.registrar, 0);
  assertEquals(semSegredo.b.chamadas.registrar, 0);
});

Deno.test('evento que não é pagamento.efetuado v1 do Finance é recusado com 422', async () => {
  const { handler, b } = montar();
  assertEquals((await handler(await post(await envelope({ raiz: { tipo: 'pagamento.solicitado' } })))).status, 422);
  assertEquals((await handler(await post(await envelope({ raiz: { versao: 2 } })))).status, 422);
  assertEquals((await handler(await post(await envelope({ raiz: { origem: 'champions' } })))).status, 422);
  assertEquals(b.chamadas.registrar, 0);
});

Deno.test('contrato: campo faltando ou fora do formato é 422 e nada é gravado', async () => {
  const { handler, b } = montar();
  const casos = [
    { comprovante: { sha256: 'abc' } },
    { comprovante: { mime_type: 'text/html' } },
    { comprovante: { tamanho_bytes: 11 * 1024 * 1024 } },
    { dados: { parcela: 13 } },
    { dados: { idempotency_key: 'qualquer-coisa' } },
    { dados: { data_pagamento: '15/12/2026' } },
  ];
  for (const c of casos) {
    const r = await handler(await post(await envelope(c)));
    assertEquals(r.status, 422, JSON.stringify(c));
  }
  const semIds = await envelope();
  (semIds.ids as Record<string, string>).supply_pedido_compra_id = 'nao-e-uuid';
  assertEquals((await handler(await post(semIds))).status, 422);
  assertEquals(b.chamadas.registrar, 0);
});

Deno.test('evento novo: registra, baixa, confere, guarda no bucket do tenant e anexa à OC', async () => {
  const { handler, b, a, f } = montar();
  const res = await handler(await post(await envelope()));
  assertEquals(res.status, 200);
  const corpo = await res.json();
  assertEquals(corpo.ok, true);
  assertEquals(corpo.repetido, false);
  assertEquals(corpo.arquivo_anexado, true);
  assertEquals(b.chamadas.registrar, 1);
  assertEquals(b.chamadas.anexar, 1);
  assertEquals(f.urls.length, 1);
  assertEquals(f.opcoes[0].redirect, 'error', 'nunca segue redirecionamento do link assinado');
  assertEquals(a.guardados, [{ caminho: `${TENANT}/finance/${OC}/${EVENTO}.pdf`, mime: 'application/pdf', bytes: PDF.length }]);
});

Deno.test('CRITÉRIO DE PRONTO: o mesmo evento recebido 2x gera 1 comprovante, 1 download e 1 anexo', async () => {
  const { handler, b, a, f } = montar();
  const r1 = await handler(await post(await envelope()));
  const r2 = await handler(await post(await envelope()));
  assertEquals([r1.status, r2.status], [200, 200]);
  assertEquals((await r2.json()).repetido, true);
  assertEquals(b.comprovantes.size, 1);
  assertEquals(b.chamadas.anexar, 1);
  assertEquals(f.urls.length, 1);
  assertEquals(a.guardados.length, 1);
});

Deno.test('evento DIFERENTE para a mesma parcela continua dando 1 comprovante e 1 anexo', async () => {
  const { handler, b, a } = montar();
  await handler(await post(await envelope()));
  const outro = await envelope({ raiz: { evento_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' } });
  const r = await handler(await post(outro));
  assertEquals(r.status, 200);
  assertEquals(b.comprovantes.size, 1);
  assertEquals(b.chamadas.anexar, 1);
  assertEquals(a.guardados.length, 1);
});

Deno.test('arquivo que falha: 502 para o Finance reenviar, motivo registrado; no reenvio conclui sem duplicar', async () => {
  const ruim = criarBuscaFake(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x31, 0x32, 0x99]));
  const { handler, b, a } = montar({ buscar: ruim.buscar });
  const r1 = await handler(await post(await envelope()));
  assertEquals(r1.status, 502);
  assertEquals((await r1.json()).motivo, 'sha256_diferente');
  assertEquals(b.chamadas.falhas, ['sha256_diferente']);
  assertEquals(b.chamadas.anexar, 0);
  assertEquals(a.guardados.length, 0);

  const bom = criarHandlerPagamentoEfetuado({
    segredos: [SEGREDO], banco: b.banco, armazem: a.armazem, buscar: criarBuscaFake(PDF).buscar, agoraMs: () => AGORA,
  });
  const r2 = await bom(await post(await envelope()));
  assertEquals(r2.status, 200);
  assertEquals(b.comprovantes.size, 1);
  assertEquals(b.chamadas.anexar, 1);
  assertEquals(a.guardados.length, 1);
});

Deno.test('link: expirado, host fora de *.supabase.co, bucket trocado e http não chegam a abrir conexão', async () => {
  const casos: Array<[string, Record<string, unknown>]> = [
    ['link_expirado', { url_expira_em: '2026-12-15T14:00:00.000Z' }],
    ['link_invalido', { url_assinada: 'https://interno.exemplo.com/storage/v1/object/sign/comprovantes-financeiro/x?token=1' }],
    ['link_invalido', { url_assinada: 'https://fin.supabase.co/storage/v1/object/sign/outro-bucket/x?token=1' }],
    ['link_invalido', { url_assinada: 'http://fin.supabase.co/storage/v1/object/sign/comprovantes-financeiro/x?token=1' }],
    ['link_invalido', { url_assinada: 'https://u:p@fin.supabase.co/storage/v1/object/sign/comprovantes-financeiro/x?token=1' }],
  ];
  for (const [motivo, comprovante] of casos) {
    const f = criarBuscaFake(PDF);
    const { handler } = montar({ buscar: f.buscar });
    const r = await handler(await post(await envelope({ comprovante })));
    assertEquals(r.status, 502);
    assertEquals((await r.json()).motivo, motivo);
    assertEquals(f.urls.length, 0, motivo);
  }
});

Deno.test('arquivo: tamanho, tipo pelos bytes e HTTP de erro são conferidos', async () => {
  const dados = (await envelope()).dados.comprovante as Parameters<typeof baixarComprovante>[0];
  const rodar = (corpo: Uint8Array<ArrayBuffer> | null, status = 200, c = dados) =>
    baixarComprovante(c, { buscar: criarBuscaFake(corpo, status).buscar, agoraMs: AGORA }).then(() => 'ok', (e) => e.motivo);
  assertEquals(await rodar(PDF), 'ok');
  assertEquals(await rodar(new Uint8Array([...PDF, 0x00])), 'maior_que_o_declarado');
  assertEquals(await rodar(PDF.slice(0, 5)), 'tamanho_diferente');
  assertEquals(await rodar(PDF, 403), 'http_403');
  const html = new TextEncoder().encode('<html>12'); // 8 bytes; declara PDF
  assertEquals(await rodar(html, 200, { ...dados, tamanho_bytes: html.length, sha256: await sha256(html) }), 'tipo_diferente');
});

Deno.test('OC ou parcela que o Supply não conhece: 422 com o código, sem baixar arquivo', async () => {
  for (const codigo of ['pedido_desconhecido', 'parcela_desconhecida', 'pagamento_divergente']) {
    const f = criarBuscaFake(PDF);
    const { handler } = montar({ banco: criarBancoFake({ recusa: codigo }).banco, buscar: f.buscar });
    const r = await handler(await post(await envelope()));
    assertEquals(r.status, 422);
    assertEquals((await r.json()).erro, codigo);
    assertEquals(f.urls.length, 0);
  }
});

Deno.test('falha do banco ao registrar é 500 (o Finance reenvia) e não vaza detalhe nem a URL assinada', async () => {
  const banco: BancoComprovantes = {
    registrar: () => Promise.reject(new Error('conexao perdida')),
    anexar: () => Promise.resolve(false),
    registrarFalha: () => Promise.resolve(),
  };
  const { handler, logs } = montar({ banco });
  const r = await handler(await post(await envelope()));
  assertEquals(r.status, 500);
  assertEquals(await r.json(), { erro: 'falha_ao_registrar' });
  assertMatch(JSON.stringify(logs), /conexao perdida/);
  assertEquals(JSON.stringify(logs).includes('token=abc'), false);
});

Deno.test('urlDeDownloadValida', () => {
  const ok = 'https://x.supabase.co/storage/v1/object/sign/b/arq.pdf?token=1';
  assertEquals(urlDeDownloadValida(ok, 'b')?.hostname, 'x.supabase.co');
  assertEquals(urlDeDownloadValida(ok, 'outro'), null);
  assertEquals(urlDeDownloadValida('nao e url', 'b'), null);
  assertEquals(urlDeDownloadValida('https://x.supabase.co:8443/storage/v1/object/sign/b/a?token=1', 'b'), null);
  assertEquals(urlDeDownloadValida('https://supabase.co.evil.test/storage/v1/object/sign/b/a?token=1', 'b'), null);
});

/** Formato do registro central (Finance #955, migration 20261216120000), montado igual ao SQL de lá. */
async function envelopeContrato(sobre: { dados?: Record<string, unknown>; ids?: Record<string, unknown> } = {}) {
  const antigo = await envelope();
  const arquivo = antigo.dados.comprovante as Record<string, unknown>;
  return {
    ...antigo,
    ids: { supply_pedido_compra_id: OC, finance_titulo_id: antigo.ids.finance_conta_pagar_id, ...(sobre.ids ?? {}) },
    dados: {
      parcela_numero: 2,
      pagamento_id: antigo.ids.finance_transferencia_id,
      valor: 987.65,
      comprovante: arquivo.url_assinada,
      pago_em: '2026-12-15T03:00:00+00:00',
      comprovante_arquivo: arquivo,
      supply_pagamento_id: antigo.ids.supply_pagamento_id,
      finance_transferencia_id: antigo.ids.finance_transferencia_id,
      idempotency_key: antigo.dados.idempotency_key,
      compra_numero: 'OC-2026-0001',
      parcela: 2,
      total_parcelas: 3,
      valor_solicitado: 1000,
      moeda: 'BRL',
      data_pagamento: '2026-12-15',
      meio: 'pix',
      ...(sobre.dados ?? {}),
    },
  };
}

Deno.test('formato do registro central: aceito, o banco recebe os ids e o comprovante no formato RB-012', async () => {
  const vistos: Array<{ ids: Record<string, string>; dados: Record<string, unknown> }> = [];
  const b = criarBancoFake();
  const banco: BancoComprovantes = { ...b.banco, registrar: (e) => (vistos.push(e), b.banco.registrar(e)) };
  const { handler, a } = montar({ banco });
  const res = await handler(await post(await envelopeContrato()));
  assertEquals(res.status, 200);
  assertEquals((await res.json()).arquivo_anexado, true);
  const antigo = await envelope();
  assertEquals(vistos[0].ids.finance_conta_pagar_id, antigo.ids.finance_conta_pagar_id);
  assertEquals(vistos[0].ids.finance_transferencia_id, antigo.ids.finance_transferencia_id);
  assertEquals(vistos[0].ids.supply_pagamento_id, antigo.ids.supply_pagamento_id);
  assertEquals((vistos[0].dados.comprovante as Record<string, unknown>).sha256, (antigo.dados.comprovante as Record<string, unknown>).sha256);
  assertEquals(a.guardados.length, 1);
});

Deno.test('formato do registro central sem o arquivo do comprovante é 422 e nada é gravado', async () => {
  const { handler, b } = montar();
  const sem = await envelopeContrato();
  delete (sem.dados as Record<string, unknown>).comprovante_arquivo;
  assertEquals((await handler(await post(sem))).status, 422);
  const semTitulo = await envelopeContrato({ ids: { finance_titulo_id: 'nao-e-uuid' } });
  assertEquals((await handler(await post(semTitulo))).status, 422);
  assertEquals(b.chamadas.registrar, 0);
});

Deno.test('os dois formatos do mesmo pagamento não geram dois comprovantes', async () => {
  const { handler, b } = montar();
  assertEquals((await handler(await post(await envelope()))).status, 200);
  const novo = await envelopeContrato();
  (novo as Record<string, unknown>).evento_id = crypto.randomUUID();
  const r = await handler(await post(novo));
  assertEquals(r.status, 200);
  assertEquals((await r.json()).repetido, true);
  assertEquals(b.comprovantes.size, 1);
});
