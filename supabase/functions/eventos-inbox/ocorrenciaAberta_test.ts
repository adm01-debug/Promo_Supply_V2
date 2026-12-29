import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';
import {
  criarHandlerOcorrenciaAberta,
  type BancoOcorrencia,
  type ResultadoOcorrencia,
} from './ocorrenciaAberta.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-19T11:05:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';
const OCORRENCIA = 'e21a7c34-0000-4000-8000-000000000077';

/** Corpo com os campos do contrato `ocorrencia.aberta@1` (ids e dados obrigatorios). */
function envelope(sobre: { raiz?: Record<string, unknown>; dados?: Record<string, unknown>; ids?: Record<string, string> } = {}) {
  return {
    evento_id: EVENTO,
    tipo: 'ocorrencia.aberta',
    versao: 1,
    origem: 'estoki',
    ocorrido_em: '2026-12-19T11:03:21.482913+00:00',
    ids: {
      supply_pedido_compra_id: OC,
      champions_item_id: '77431',
      singu_fornecedor_id: '3321',
      ...(sobre.ids ?? {}),
    },
    dados: {
      ocorrencia_id: OCORRENCIA,
      quantidade_divergente: 12,
      motivo: 'pecas reprovadas na triagem',
      aberta_em: '2026-12-19T11:00:00+00:00',
      ...(sobre.dados ?? {}),
    },
    ...(sobre.raiz ?? {}),
  };
}

async function post(corpo: unknown, opts: { segredo?: string; ts?: number } = {}): Promise<Request> {
  const texto = JSON.stringify(corpo);
  const cab = await cabecalhosAssinados(opts.segredo ?? SEGREDO, texto, opts.ts ?? AGORA);
  return new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST',
    headers: cab,
    body: texto,
  });
}

function bancoFalso(resultado: ResultadoOcorrencia | Error, chamadas: unknown[] = []) {
  const banco: BancoOcorrencia = {
    registrar(e) {
      chamadas.push(e);
      return resultado instanceof Error ? Promise.reject(resultado) : Promise.resolve(resultado);
    },
  };
  return banco;
}

const OK: ResultadoOcorrencia = {
  repetido: false,
  pedido_id: OC,
  ocorrencia_id: OCORRENCIA,
  aberta: true,
  ocorrencias_abertas: 1,
  parcela_ja_liberada: false,
};

Deno.test('ocorrencia.aberta: registra na OC e segura o saldo', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    ok: true,
    repetido: false,
    pedido_id: OC,
    ocorrencia_id: OCORRENCIA,
    aberta: true,
    ocorrencias_abertas: 1,
    parcela_ja_liberada: false,
  });
  assertEquals(chamadas.length, 1);
  const chamada = chamadas[0] as { evento_id: string; origem: string; ids: Record<string, string>; dados: Record<string, unknown> };
  assertEquals(chamada.evento_id, EVENTO);
  assertEquals(chamada.origem, 'estoki');
  assertEquals(chamada.ids.supply_pedido_compra_id, OC);
  assertEquals(chamada.dados.quantidade_divergente, 12);
});

Deno.test('ocorrencia.aberta repetida: responde 2xx sem abrir de novo', async () => {
  const handler = criarHandlerOcorrenciaAberta({
    segredos: [SEGREDO],
    banco: bancoFalso({ repetido: true, pedido_id: OC, ocorrencia_id: OCORRENCIA, aberta: false }),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  const corpo = await res.json() as { repetido: boolean; aberta: boolean; ocorrencias_abertas: number };
  assertEquals(corpo.repetido, true);
  assertEquals(corpo.aberta, false);
  assertEquals(corpo.ocorrencias_abertas, 0);
});

Deno.test('ocorrencia.aberta com o saldo ja liberado: devolve o aviso para o comprador', async () => {
  const handler = criarHandlerOcorrenciaAberta({
    segredos: [SEGREDO],
    banco: bancoFalso({ ...OK, parcela_ja_liberada: true }),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  const corpo = await res.json() as { parcela_ja_liberada: boolean };
  assertEquals(corpo.parcela_ja_liberada, true);
});

Deno.test('ocorrencia.aberta: recusa de negocio do banco vira 422', async () => {
  const handler = criarHandlerOcorrenciaAberta({
    segredos: [SEGREDO],
    banco: bancoFalso(new RecusaDeNegocio('pedido_desconhecido', 'pedido_desconhecido: a OC nao existe')),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 422);
  assertEquals((await res.json() as { erro: string }).erro, 'pedido_desconhecido');
});

Deno.test('ocorrencia.aberta: falha inesperada do banco vira 500 e loga', async () => {
  const logs: unknown[][] = [];
  const handler = criarHandlerOcorrenciaAberta({
    segredos: [SEGREDO],
    banco: bancoFalso(new Error('timeout no banco')),
    agoraMs: () => AGORA,
    logErro: (...args: unknown[]) => logs.push(args),
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 500);
  assertEquals((await res.json() as { erro: string }).erro, 'falha_ao_registrar');
  assertEquals(logs.length, 1);
});

Deno.test('ocorrencia.aberta: payload fora do contrato e 422 sem chamar o banco', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const semMotivo = await handler(await post(envelope({ dados: { motivo: '' } })));
  assertEquals(semMotivo.status, 422);
  assertEquals((await semMotivo.json() as { campo: string }).campo, 'dados.motivo');

  const semOcorrenciaId = await handler(await post(envelope({ dados: { ocorrencia_id: '' } })));
  assertEquals(semOcorrenciaId.status, 422);
  assertEquals((await semOcorrenciaId.json() as { campo: string }).campo, 'dados.ocorrencia_id');

  const semQuantidade = await handler(await post(envelope({ dados: { quantidade_divergente: '12' } })));
  assertEquals(semQuantidade.status, 422);

  const semItem = await handler(await post(envelope({ ids: { champions_item_id: '' } })));
  assertEquals(semItem.status, 422);
  assertEquals((await semItem.json() as { campo: string }).campo, 'ids.champions_item_id');

  assertEquals(chamadas.length, 0);
});

Deno.test('ocorrencia.aberta com quantidade vazia: o Estoque ainda nao sabe quantas, e o saldo ja espera', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const vazia = await handler(await post(envelope({
    dados: { quantidade_divergente: null, quantidade_desconhecida_motivo: 'volume ausente' },
  })));
  assertEquals(vazia.status, 200);
  assertEquals(chamadas.length, 1);
  const dados = (chamadas[0] as { dados: Record<string, unknown> }).dados;
  assertEquals(dados.quantidade_divergente, null);
  assertEquals(dados.quantidade_desconhecida_motivo, 'volume ausente');

  // Campo ausente continua sendo aviso incompleto, nao "ninguem sabe".
  const corpo = envelope();
  delete (corpo.dados as Record<string, unknown>).quantidade_divergente;
  assertEquals((await handler(await post(corpo))).status, 422);
  assertEquals(chamadas.length, 1);
});

Deno.test('ocorrencia.aberta sem assinatura valida: 401 e nada e registrado', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope(), { segredo: 'outro-segredo' }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('ocorrencia.aberta fora da janela de 5 min: 401', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope(), { ts: AGORA - 10 * 60 * 1000 }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('handler de ocorrencia: tipo, versao e origem errados sao 422', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerOcorrenciaAberta({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const tipo = await handler(await post(envelope({ raiz: { tipo: 'triagem.ok' } })));
  assertEquals(tipo.status, 422);
  assertEquals((await tipo.json() as { erro: string }).erro, 'tipo_nao_suportado');

  const versao = await handler(await post(envelope({ raiz: { versao: 2 } })));
  assertEquals(versao.status, 422);
  assertEquals((await versao.json() as { erro: string }).erro, 'versao_nao_suportada');

  const origem = await handler(await post(envelope({ raiz: { origem: 'champions' } })));
  assertEquals(origem.status, 422);
  assertEquals((await origem.json() as { erro: string }).erro, 'origem_invalida');

  assertEquals(chamadas.length, 0);
});