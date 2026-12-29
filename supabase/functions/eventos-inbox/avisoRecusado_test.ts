import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';
import { criarHandlerAvisoRecusado, type ResultadoRecusa } from './avisoRecusado.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-29T14:10:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';

/** O exemplo do contrato `compra.aviso_recusado@1` do kit. */
function envelope(sobre: { raiz?: Record<string, unknown>; dados?: Record<string, unknown>; ids?: Record<string, unknown> } = {}) {
  return {
    evento_id: '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11',
    tipo: 'compra.aviso_recusado',
    versao: 1,
    origem: 'finance',
    ocorrido_em: '2026-12-29T14:10:00Z',
    ids: { supply_pedido_compra_id: OC, ...(sobre.ids ?? {}) },
    dados: {
      aviso_id: '0d5a1c7e-3a5b-4c1f-8a77-6b1f5a3e9c21',
      aviso_tipo: 'compra.encerrada',
      motivo: 'itens_nao_fecham',
      texto: 'As quantidades dos itens não fecham com o total da compra. Confira e envie de novo.',
      recusado_em: '2026-12-29T13:00:00Z',
      revisao: 2,
      resolvido_em: '2026-12-29T14:10:00Z',
      resolvido_por_aviso_id: '7c2f9b40-51d8-4c0e-9a5e-2f0b8d6a4e13',
      ...(sobre.dados ?? {}),
    },
    ...(sobre.raiz ?? {}),
  };
}

async function enviar(corpo: unknown, resultado: ResultadoRecusa | Error = { repetido: false, pedido_id: OC, aberto: false }, segredo = SEGREDO) {
  const chamadas: Array<Record<string, unknown>> = [];
  const handler = criarHandlerAvisoRecusado({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    logErro: () => {},
    banco: { registrar: (e) => { chamadas.push(e); return resultado instanceof Error ? Promise.reject(resultado) : Promise.resolve(resultado); } },
  });
  const texto = JSON.stringify(corpo);
  const res = await handler(new Request('https://supply.test/x', { method: 'POST', headers: await cabecalhosAssinados(segredo, texto, AGORA), body: texto }));
  return { status: res.status, corpo: await res.json(), chamadas };
}

Deno.test('compra.aviso_recusado: registra o exemplo do contrato', async () => {
  const r = await enviar(envelope());
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, pedido_id: OC, aberto: false }]);
  assertEquals((r.chamadas[0].dados as Record<string, unknown>).revisao, 2);
});

Deno.test('compra.aviso_recusado: aceita recusa aberta, com resolvido_em ausente ou nulo', async () => {
  for (const resolvido_em of [undefined, null]) {
    const r = await enviar(envelope({ dados: { revisao: 1, resolvido_em, resolvido_por_aviso_id: undefined } }), { repetido: false, pedido_id: OC, aberto: true });
    assertEquals([r.status, r.corpo.aberto], [200, true]);
  }
});

Deno.test('compra.aviso_recusado: so o Finance manda, com a chave dele', async () => {
  assertEquals((await enviar(envelope({ raiz: { origem: 'estoki' } }))).status, 422);
  assertEquals((await enviar(envelope(), undefined, 'outra-chave')).status, 401);
});

Deno.test('compra.aviso_recusado: fora do contrato nao chega ao banco', async () => {
  for (const sobre of [{ dados: { revisao: 0 } }, { dados: { aviso_tipo: 'compra.emitida' } }, { dados: { texto: 'x'.repeat(301) } }, { ids: { supply_pedido_compra_id: 'OC-1' } }]) {
    const r = await enviar(envelope(sobre));
    assertEquals([r.status, r.chamadas.length], [422, 0]);
  }
});

Deno.test('compra.aviso_recusado: compra desconhecida e 422; falha do banco e 500', async () => {
  assertEquals((await enviar(envelope(), new RecusaDeNegocio('pedido_desconhecido', 'x'))).status, 422);
  assertEquals((await enviar(envelope(), new Error('fora do ar'))).status, 500);
});
