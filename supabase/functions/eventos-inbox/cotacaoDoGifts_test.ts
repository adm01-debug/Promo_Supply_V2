import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import type { EventoDaCaixa } from '../_shared/tarefasDeCompras.ts';
import { criarHandlerCotacaoDoGifts, type TipoDeCotacao } from './cotacaoDoGifts.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

const AGORA = Date.parse('2026-12-28T11:05:00Z');
const BASE = { evento_id: '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11', versao: 1, origem: 'gifts', ocorrido_em: '2026-12-28T11:03:21Z' };
const PEDIDO = {
  ...BASE,
  tipo: 'cotacao.solicitada',
  ids: { gifts_orcamento_id: 'O1', gifts_item_id: 'I1', dp_colaborador_id: 'V1' },
  dados: { revisao: 1, orcamento_numero: 'ORC-7', descricao: 'Caixa de madeira', quantidade: 200, gravacao: { tecnica: 'laser', local: 'tampa', cores: 1 }, foto_ref: 'arq-1' },
};
const CANCELA = { ...BASE, tipo: 'cotacao.cancelada', ids: { gifts_orcamento_id: 'O1', gifts_item_id: 'I1' }, dados: { revisao: 1, motivo: 'item_removido' } };

async function enviar(corpo: Record<string, unknown>, opts: { segredo?: string; erro?: Error } = {}) {
  const chamadas: Array<[TipoDeCotacao, EventoDaCaixa]> = [];
  const falhas: string[] = [];
  const handler = criarHandlerCotacaoDoGifts({
    tipo: corpo.tipo as TipoDeCotacao,
    segredos: ['segredo'],
    agoraMs: () => AGORA,
    logErro: () => {},
    banco: {
      registrar(tipo, e) {
        chamadas.push([tipo, e]);
        return opts.erro ? Promise.reject(opts.erro) : Promise.resolve({ repetido: false, revisao_atual: 1 });
      },
      anotarFalha(_e, erro) {
        falhas.push(erro);
        return Promise.resolve();
      },
    },
  });
  const texto = JSON.stringify(corpo);
  const res = await handler(new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST', body: texto, headers: await cabecalhosAssinados(opts.segredo ?? 'segredo', texto, AGORA),
  }));
  return { status: res.status, corpo: await res.json(), chamadas, falhas };
}

Deno.test('pedido e cancelamento chegam ao banco com o contrato combinado', async () => {
  const r = await enviar(PEDIDO);
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, revisao_atual: 1 }]);
  assertEquals([r.chamadas[0][0], r.chamadas[0][1].ids, r.chamadas[0][1].dados], ['cotacao.solicitada', PEDIDO.ids, PEDIDO.dados]);
  assertEquals((await enviar(CANCELA)).chamadas[0][0], 'cotacao.cancelada');
});

Deno.test('cliente, preco de venda e custo do vendedor sao descartados antes de guardar', async () => {
  const r = await enviar({
    ...PEDIDO,
    ids: { ...PEDIDO.ids, singu_empresa_id: 'CLIENTE' },
    dados: { ...PEDIDO.dados, cliente: 'Fulano', preco_venda: 45.3, custo_informado: 12 },
  });
  assertEquals([r.status, r.chamadas[0][1].ids, r.chamadas[0][1].dados], [200, PEDIDO.ids, PEDIDO.dados]);
});

Deno.test('recusa assinatura, origem, versao, revisao, quantidade e motivo fora do contrato, sem tocar no banco', async () => {
  const casos: Array<[Record<string, unknown>, number, string?]> = [
    [PEDIDO, 401, 'outro'],
    [{ ...PEDIDO, origem: 'champions' }, 422],
    [{ ...PEDIDO, versao: 2 }, 422],
    [{ ...PEDIDO, dados: { ...PEDIDO.dados, revisao: undefined } }, 422],
    [{ ...PEDIDO, dados: { ...PEDIDO.dados, revisao: 0 } }, 422],
    [{ ...PEDIDO, dados: { ...PEDIDO.dados, quantidade: 0 } }, 422],
    [{ ...PEDIDO, dados: { ...PEDIDO.dados, responder_ate: 'amanha' } }, 422],
    [{ ...PEDIDO, ids: { gifts_orcamento_id: 'O1', gifts_item_id: 'I1' } }, 422],
    [{ ...CANCELA, dados: { revisao: 1, motivo: 'outro' } }, 422],
  ];
  for (const [corpo, status, segredo] of casos) {
    const r = await enviar(corpo, { segredo });
    assertEquals([r.status, r.chamadas.length, r.falhas.length], [status, 0, 0], JSON.stringify(corpo));
  }
});

Deno.test('cancelamento antes do pedido: 422 para o Gifts repetir, sem entrar na lista de erros', async () => {
  const r = await enviar(CANCELA, { erro: new RecusaDeNegocio('pedido_desconhecido', 'x') });
  assertEquals([r.status, r.corpo, r.falhas], [422, { erro: 'pedido_desconhecido' }, []]);
});

Deno.test('banco falhou: 500 e o evento fica na lista de erros', async () => {
  const r = await enviar(PEDIDO, { erro: new Error('tarefa_nao_criada: x') });
  assertEquals([r.status, r.corpo.erro, r.falhas], [500, 'falha_ao_registrar', ['tarefa_nao_criada: x']]);
});

Deno.test('a eventos-inbox liga os dois tipos com a senha do Gifts', async () => {
  const fonte = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
  for (const tipo of ['cotacao.solicitada', 'cotacao.cancelada']) {
    assertEquals(fonte.includes(`'${tipo}': criarHandlerCotacaoDoGifts({ tipo: '${tipo}', segredos: segredosGifts,`), true, tipo);
  }
  const banco = fonte.slice(fonte.indexOf('const bancoCotacao'), fonte.indexOf('Deno.serve('));
  assertEquals(banco.includes('await fecharErro(supabase, e.evento_id)'), true, 'reenvio que da certo fecha o erro');
});
