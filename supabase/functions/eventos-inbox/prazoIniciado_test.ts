import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';
import {
  criarHandlerPrazoIniciado,
  origemEhChampions,
  type BancoPrazo,
  type ResultadoPrazo,
} from './prazoIniciado.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-15T14:05:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';
const EVENTO = '2a1d7f4c-9e33-4b18-8d02-6c5b4a3f2e10';

/** Corpo igual ao contrato `pedido.prazo_iniciado` v1 (ids + dados obrigatorios). */
function envelope(sobre: { raiz?: Record<string, unknown>; dados?: Record<string, unknown>; ids?: Record<string, string> } = {}) {
  return {
    evento_id: EVENTO,
    tipo: 'pedido.prazo_iniciado',
    versao: 1,
    origem: 'champions',
    ocorrido_em: '2026-12-15T14:03:21.482913+00:00',
    ids: {
      champions_pedido_id: '10888',
      supply_pedido_compra_id: OC,
      ...(sobre.ids ?? {}),
    },
    dados: {
      contagem_iniciada_em: '2026-12-15T14:00:00+00:00',
      entrega_prometida_ate: '2027-01-20',
      despacho_limite_sugerido: '2027-01-12',
      prioridade: 'normal',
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

function bancoFalso(resultado: ResultadoPrazo | Error, chamadas: unknown[] = []) {
  const banco: BancoPrazo = {
    registrar(e) {
      chamadas.push(e);
      return resultado instanceof Error ? Promise.reject(resultado) : Promise.resolve(resultado);
    },
  };
  return banco;
}

const OK: ResultadoPrazo = {
  repetido: false,
  pedido_id: OC,
  data_previsao: '2027-01-20',
  despacho_limite_sugerido: '2027-01-12',
  prioridade: 'normal',
};

Deno.test('prazo prometido: grava a data na OC e devolve o despacho-limite', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    ok: true,
    repetido: false,
    pedido_id: OC,
    data_previsao: '2027-01-20',
    despacho_limite_sugerido: '2027-01-12',
    prioridade: 'normal',
  });
  assertEquals(chamadas.length, 1);
  const chamada = chamadas[0] as { ids: Record<string, string>; dados: Record<string, unknown>; origem: string };
  assertEquals(chamada.origem, 'champions');
  assertEquals(chamada.ids.supply_pedido_compra_id, OC);
  assertEquals(chamada.ids.champions_pedido_id, '10888');
  assertEquals(chamada.dados.entrega_prometida_ate, '2027-01-20');
});

Deno.test('prazo prometido: assinatura ausente ou errada nao chega ao banco', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope(), { segredo: 'outro-segredo' }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('prazo prometido: carimbo velho e recusado (janela de 5 min)', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope(), { ts: AGORA - 6 * 60_000 }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('prazo prometido: origem que nao e o Champions e recusada', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope({ raiz: { origem: 'zapp' } })));
  assertEquals(res.status, 422);
  assertEquals(await res.json(), { erro: 'origem_invalida' });
  assertEquals(chamadas.length, 0);
});

Deno.test('prazo prometido: versao diferente de 1 e recusada', async () => {
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ raiz: { versao: 2 } })));
  assertEquals(res.status, 422);
  // O corpo agora traz o formato unico (code/message/fields) AO LADO das chaves
  // legadas que o despachante do emissor ja le, e diz quais versoes sao aceitas.
  const corpo = await res.json() as {
    erro: string;
    versao: number;
    code: string;
    fields: { field: string; message: string }[];
  };
  assertEquals(corpo.erro, 'versao_nao_suportada');
  assertEquals(corpo.versao, 2);
  assertEquals(corpo.code, 'versao_de_contrato_desconhecida');
  assertEquals(corpo.fields[0].field, '_contract_version');
  assertEquals(corpo.fields[0].message, 'Versoes aceitas: v1.');
});

Deno.test('prazo prometido: data fora do formato AAAA-MM-DD nao chega ao banco', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ dados: { entrega_prometida_ate: '20/01/2027' } })));
  assertEquals(res.status, 422);
  assertEquals((await res.json()).erro, 'evento_invalido');
  assertEquals(chamadas.length, 0);
});

Deno.test('prazo prometido: prioridade fora do enum e recusada', async () => {
  const handler = criarHandlerPrazoIniciado({ segredos: [SEGREDO], banco: bancoFalso(OK), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ dados: { prioridade: 'urgentissimo' } })));
  assertEquals(res.status, 422);
});

Deno.test('prazo prometido: OC desconhecida responde 422 (reenvio nao conserta)', async () => {
  const handler = criarHandlerPrazoIniciado({
    segredos: [SEGREDO],
    banco: bancoFalso(new RecusaDeNegocio('pedido_desconhecido', 'nao existe')),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 422);
  assertEquals(await res.json(), { erro: 'pedido_desconhecido' });
});

Deno.test('prazo prometido: falha do banco responde 500 para o despachante reenviar', async () => {
  const handler = criarHandlerPrazoIniciado({
    segredos: [SEGREDO],
    banco: bancoFalso(new Error('conexao recusada')),
    agoraMs: () => AGORA,
    logErro: () => {},
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 500);
  assertEquals(await res.json(), { erro: 'falha_ao_registrar' });
});

Deno.test('prazo prometido: evento repetido responde ok sem mexer no pedido', async () => {
  const handler = criarHandlerPrazoIniciado({
    segredos: [SEGREDO],
    banco: bancoFalso({ repetido: true, pedido_id: OC }),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  assertEquals((await res.json()).repetido, true);
});

Deno.test('origemEhChampions: aceita as grafias do mesmo sistema e recusa o resto', () => {
  for (const ok of ['champions', 'Champions', 'promo_champions', 'Promo_Champions_V2.1']) {
    assertEquals(origemEhChampions(ok), true, ok);
  }
  for (const nao of ['estoki', 'zapp', 'finance', 'supply', '']) {
    assertEquals(origemEhChampions(nao), false, nao);
  }
});
