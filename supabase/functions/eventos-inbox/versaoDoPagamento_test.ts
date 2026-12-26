/**
 * Versionamento v1/v2 do payload de `pagamento.efetuado`.
 *
 * O que estes testes travam: o formato antigo (v1 = RB-012) CONTINUA aceito e
 * produz exatamente o mesmo registro que o novo (v2 = registro central), e a
 * resposta passa a dizer qual versao foi lida e que a v1 tem sucessora.
 */
import { assertEquals, assertExists } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { ehErroDeContrato } from '../_shared/contrato_erro.ts';
import {
  DESCONTINUACAO_V1,
  headersDaVersao,
  NOME_CONTRATO,
  PagamentoEfetuadoContrato,
  versaoDoPagamento,
  type VersaoLida,
} from './versaoDoPagamento.ts';
import {
  type BancoComprovantes,
  criarHandlerPagamentoEfetuado,
  type ResultadoRegistro,
} from './pagamentoEfetuado.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-15T14:05:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';
const TENANT = '11111111-2222-4333-8444-555555555555';
const CONTA = 'c1d2e3f4-0000-4000-8000-000000000001';
const TRANSFERENCIA = '9a8b7c6d-0000-4000-8000-000000000002';
const PAGAMENTO = 'e3a6a0f0-61a4-4c3a-b1d1-7f6c2b9d0001';
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x31, 0x32, 0x33]);

async function sha256(b: Uint8Array): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as unknown as ArrayBuffer))]
    .map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function arquivo(): Promise<Record<string, unknown>> {
  return {
    bucket: 'comprovantes-financeiro',
    caminho: 'emp/pagamentos/cp/tr.pdf',
    mime_type: 'application/pdf',
    tamanho_bytes: PDF.length,
    sha256: await sha256(PDF),
    url_assinada: 'https://fin.supabase.co/storage/v1/object/sign/comprovantes-financeiro/emp/tr.pdf?token=abc',
    url_expira_em: '2026-12-22T14:03:21.000Z',
  };
}

const NEGOCIO = {
  idempotency_key: `pagamento.efetuado:${OC}:2`,
  parcela: 2,
  total_parcelas: 3,
  valor: 987.65,
  valor_solicitado: 1000,
  data_pagamento: '2026-12-15',
  meio: 'pix',
};

/** RB-012: os dois ids do Finance em `ids`, arquivo em `dados.comprovante`. */
async function envelopeV1() {
  return {
    evento_id: EVENTO,
    tipo: 'pagamento.efetuado',
    versao: 1,
    origem: 'finance',
    ocorrido_em: '2026-12-15T14:03:21.482913+00:00',
    ids: {
      supply_pedido_compra_id: OC,
      supply_pagamento_id: PAGAMENTO,
      finance_conta_pagar_id: CONTA,
      finance_transferencia_id: TRANSFERENCIA,
    },
    dados: { ...NEGOCIO, comprovante: await arquivo() },
  };
}

/** Registro central: `finance_titulo_id`, ids em `dados`, arquivo em `comprovante_arquivo`. */
async function envelopeV2() {
  return {
    evento_id: EVENTO,
    tipo: 'pagamento.efetuado',
    versao: 1,
    origem: 'finance',
    ocorrido_em: '2026-12-15T14:03:21.482913+00:00',
    ids: { supply_pedido_compra_id: OC, finance_titulo_id: CONTA },
    dados: {
      ...NEGOCIO,
      finance_transferencia_id: TRANSFERENCIA,
      supply_pagamento_id: PAGAMENTO,
      comprovante: 'https://fin.promo.test/comprovantes/tr.pdf',
      comprovante_arquivo: await arquivo(),
    },
  };
}

async function post(corpo: unknown, headers: Record<string, string> = {}): Promise<Request> {
  const texto = JSON.stringify(corpo);
  const cab = await cabecalhosAssinados(SEGREDO, texto, AGORA);
  return new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST',
    headers: { ...cab, ...headers },
    body: texto,
  });
}

/** Guarda o que chegou ao banco, para comparar v1 com v2. */
function bancoQueGrava() {
  const registros: Array<{ ids: Record<string, string>; dados: Record<string, unknown> }> = [];
  const banco: BancoComprovantes = {
    registrar(e) {
      registros.push({ ids: e.ids, dados: e.dados as Record<string, unknown> });
      const r: ResultadoRegistro = {
        repetido: false,
        comprovante_id: '0f0f0f0f-0000-4000-8000-00000000000f',
        pedido_id: OC,
        tenant_id: TENANT,
        envio_status: 'aguardando_arquivo',
        arquivo_pendente: false,
      };
      return Promise.resolve(r);
    },
    anexar() {
      return Promise.resolve(true);
    },
    registrarFalha() {
      return Promise.resolve();
    },
  };
  return { banco, registros };
}

function montar() {
  const b = bancoQueGrava();
  const handler = criarHandlerPagamentoEfetuado({
    segredos: [SEGREDO],
    banco: b.banco,
    armazem: { guardar: () => Promise.resolve() },
    buscar: () => Promise.reject(new Error('nao deveria baixar')),
    agoraMs: () => AGORA,
    logErro: () => {},
  });
  return { handler, registros: b.registros };
}

function pedido(headers: Record<string, string> = {}): Request {
  return new Request('https://supply.test/x', { method: 'POST', headers });
}

function lida(v: ReturnType<typeof versaoDoPagamento>): VersaoLida {
  if (ehErroDeContrato(v)) throw new Error('esperava uma versao, veio recusa');
  return v;
}

Deno.test('sem header, o formato RB-012 e lido como v1', () => {
  const v = lida(versaoDoPagamento(
    pedido(),
    { finance_conta_pagar_id: CONTA, finance_transferencia_id: TRANSFERENCIA },
    { comprovante: { bucket: 'b' } },
  ));
  assertEquals(v.versao, 'v1');
  assertEquals(v.descontinuada, DESCONTINUACAO_V1);
});

Deno.test('sem header, `finance_titulo_id` e lido como v2', () => {
  const v = lida(versaoDoPagamento(pedido(), { finance_titulo_id: CONTA }, {}));
  assertEquals(v.versao, 'v2');
  assertEquals(v.descontinuada, undefined);
});

Deno.test('sem header, `comprovante_arquivo` sozinho ja indica v2', () => {
  // O Finance pode mandar o titulo so em `dados`; o arquivo separado e o outro
  // sinal do formato novo.
  const v = lida(versaoDoPagamento(pedido(), {}, { comprovante_arquivo: { bucket: 'b' } }));
  assertEquals(v.versao, 'v2');
});

Deno.test('o header vence o formato', () => {
  // Emissor em migracao: manda o corpo antigo mas ja declara v2.
  const v = lida(versaoDoPagamento(
    pedido({ 'X-Contract-Version': 'v2' }),
    { finance_conta_pagar_id: CONTA },
    {},
  ));
  assertEquals(v.versao, 'v2');
});

Deno.test('header aceita "2", "V2" e espaco em volta', () => {
  for (const bruto of ['2', 'V2', ' v2 ']) {
    assertEquals(lida(versaoDoPagamento(pedido({ 'X-Contract-Version': bruto }), {}, {})).versao, 'v2', bruto);
  }
});

Deno.test('header vazio nao conta como versao pedida', () => {
  // Proxy que injeta o header vazio nao pode derrubar um payload valido.
  const v = lida(versaoDoPagamento(pedido({ 'X-Contract-Version': '' }), { finance_titulo_id: CONTA }, {}));
  assertEquals(v.versao, 'v2');
});

Deno.test('versao que esta edge nao le vira recusa, dizendo as aceitas', () => {
  const r = versaoDoPagamento(pedido({ 'X-Contract-Version': 'v3' }), {}, {});
  if (!ehErroDeContrato(r)) throw new Error('esperava recusa');
  assertEquals(r.code, 'versao_de_contrato_desconhecida');
  assertEquals(r.fields[0].field, '_contract_version');
  assertEquals(r.fields[0].message, 'Versoes aceitas: v1, v2.');
  assertEquals(r.contract, { name: NOME_CONTRATO, version: 'v3' });
});

Deno.test('v1 anuncia descontinuacao nos headers; v2 nao', () => {
  const v1 = headersDaVersao(lida(versaoDoPagamento(pedido({ 'X-Contract-Version': 'v1' }), {}, {})));
  assertEquals(v1['X-Contract-Version'], 'v1');
  assertEquals(v1['X-Contract-Successor-Version'], 'v2');
  assertExists(v1['Deprecation']);

  const v2 = headersDaVersao(lida(versaoDoPagamento(pedido({ 'X-Contract-Version': 'v2' }), {}, {})));
  assertEquals(v2['X-Contract-Version'], 'v2');
  assertEquals(v2['X-Contract-Successor-Version'], undefined);
  assertEquals(v2['Deprecation'], undefined);
});

Deno.test('o contrato declara as duas versoes, com a v1 descontinuada', () => {
  assertEquals(Object.keys(PagamentoEfetuadoContrato.versoes).sort(), ['v1', 'v2']);
  assertEquals(PagamentoEfetuadoContrato.atual, 'v2');
  assertEquals(PagamentoEfetuadoContrato.versoes.v1.descontinuada?.sucessora, 'v2');
  assertEquals(PagamentoEfetuadoContrato.versoes.v2.descontinuada, undefined);
});

Deno.test('COMPATIBILIDADE RETROATIVA: v1 e v2 gravam o mesmo registro', async () => {
  // O ponto do versionamento: enquanto a v1 esta descontinuada mas aceita, os
  // dois formatos tem de chegar identicos ao banco.
  const a = montar();
  const ra = await a.handler(await post(await envelopeV1()));
  assertEquals(ra.status, 200);

  const b = montar();
  const rb = await b.handler(await post(await envelopeV2()));
  assertEquals(rb.status, 200);

  assertEquals(a.registros.length, 1);
  assertEquals(b.registros.length, 1);

  // Os quatro ids que o banco le tem de ser identicos nos dois formatos.
  const canonicos = (r: { ids: Record<string, string> }) => ({
    supply_pedido_compra_id: r.ids.supply_pedido_compra_id,
    supply_pagamento_id: r.ids.supply_pagamento_id,
    finance_conta_pagar_id: r.ids.finance_conta_pagar_id,
    finance_transferencia_id: r.ids.finance_transferencia_id,
  });
  assertEquals(canonicos(b.registros[0]), canonicos(a.registros[0]));
  assertEquals(canonicos(a.registros[0]).finance_conta_pagar_id, CONTA);

  // E o arquivo do comprovante tambem, venha de `comprovante` ou de
  // `comprovante_arquivo`.
  assertEquals(b.registros[0].dados.comprovante, a.registros[0].dados.comprovante);
  assertEquals(b.registros[0].dados.valor, a.registros[0].dados.valor);

  // `normalizarFormato` nao descarta nada: o id original do formato novo segue
  // no registro, ao lado do canonico.
  assertEquals(b.registros[0].ids.finance_titulo_id, CONTA);
  assertEquals(a.registros[0].ids.finance_titulo_id, undefined);
});

Deno.test('resposta do formato antigo avisa que existe sucessora', async () => {
  const { handler } = montar();
  const res = await handler(await post(await envelopeV1()));
  assertEquals(res.status, 200);
  assertEquals(res.headers.get('X-Contract-Version'), 'v1');
  assertEquals(res.headers.get('X-Contract-Successor-Version'), 'v2');
  assertExists(res.headers.get('Deprecation'));
});

Deno.test('resposta do formato novo nao carrega aviso de descontinuacao', async () => {
  const { handler } = montar();
  const res = await handler(await post(await envelopeV2()));
  assertEquals(res.status, 200);
  assertEquals(res.headers.get('X-Contract-Version'), 'v2');
  assertEquals(res.headers.get('Deprecation'), null);
});

Deno.test('versao desconhecida no header e 422 antes de tocar no banco', async () => {
  const { handler, registros } = montar();
  const res = await handler(await post(await envelopeV1(), { 'X-Contract-Version': 'v9' }));
  assertEquals(res.status, 422);
  const corpo = await res.json() as { code: string; fields: { field: string; message: string }[] };
  assertEquals(corpo.code, 'versao_de_contrato_desconhecida');
  assertEquals(corpo.fields[0].message, 'Versoes aceitas: v1, v2.');
  assertEquals(registros.length, 0);
});
