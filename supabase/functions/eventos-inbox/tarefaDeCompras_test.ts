import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { eventoIdDe, gerarTarefaDeCompras } from '../_shared/tarefasDeCompras.ts';
import { criarHandlerTarefaDeCompras, type BancoDeCompras } from './tarefaDeCompras.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-28T11:05:00Z');
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';
type Chamada = Parameters<BancoDeCompras['registrar']>[0];

const PEDIDO = {
  evento_id: EVENTO, tipo: 'pedido.criado', versao: 1, origem: 'champions', ocorrido_em: '2026-12-28T11:03:21Z',
  ids: { champions_pedido_id: 'P1', champions_item_id: 'I1', singu_empresa_id: 'E1' },
  dados: { numero: 'PED-1', valor_total: 100, prazo_dias: 10, item: { gifts_produto_id: 'G1', quantidade: 10 } },
};
const OS = {
  evento_id: EVENTO, tipo: 'os.fechada', versao: 1, origem: 'design', ocorrido_em: '2026-12-28T11:03:21Z',
  ids: { design_os_id: 'OS1', champions_pedido_id: 'P1', champions_item_id: 'I1' },
  dados: { arte_url: 'a', mockup_url: 'm', cores: [], pedido_numero: 'PED-1' },
};

async function enviar(corpo: Record<string, unknown>, opts: { segredo?: string; falha?: boolean; repetido?: boolean } = {}) {
  const chamadas: Chamada[] = [];
  const handler = criarHandlerTarefaDeCompras({
    tipo: corpo.tipo === 'os.fechada' ? 'os.fechada' : 'pedido.criado',
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    logErro: () => {},
    banco: {
      registrar(e) {
        chamadas.push(e);
        if (opts.falha) return Promise.reject(new Error('motor fora'));
        return Promise.resolve({ repetido: opts.repetido ?? false, criadas: opts.repetido ? 0 : 1 });
      },
    },
  });
  const texto = JSON.stringify(corpo);
  const res = await handler(new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST', body: texto, headers: await cabecalhosAssinados(opts.segredo ?? SEGREDO, texto, AGORA),
  }));
  return { status: res.status, corpo: await res.json(), chamadas };
}

Deno.test('pedido.criado vira tarefa, com os ids que formam a chave junto dos dados', async () => {
  const r = await enviar(PEDIDO);
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, tarefas_criadas: 1 }]);
  assertEquals(r.chamadas[0].tipo, 'pedido.criado');
  assertEquals(r.chamadas[0].dados.champions_pedido_id, 'P1');
  assertEquals(r.chamadas[0].dados.champions_item_id, 'I1');
  assertEquals(r.chamadas[0].dados.numero, 'PED-1');
});

Deno.test('os.fechada vira tarefa com o numero do pedido no lugar do id interno', async () => {
  const r = await enviar(OS);
  assertEquals(r.status, 200);
  assertEquals(r.chamadas[0].dados.design_os_id, 'OS1');
  assertEquals(r.chamadas[0].dados.os, 'do pedido PED-1');
  const semNumero = await enviar({ ...OS, dados: { arte_url: 'a' } });
  assertEquals('os' in semNumero.chamadas[0].dados, false);
});

Deno.test('reenvio responde repetido, sem tarefa nova', async () => {
  assertEquals((await enviar(PEDIDO, { repetido: true })).corpo, { ok: true, repetido: true, tarefas_criadas: 0 });
});

Deno.test('motor falhou: 500, para o emissor tentar de novo', async () => {
  const r = await enviar(PEDIDO, { falha: true });
  assertEquals([r.status, r.corpo.erro], [500, 'falha_ao_registrar']);
});

Deno.test('recusa assinatura errada, origem trocada, versao desconhecida e campo ausente, sem tocar no banco', async () => {
  const casos: Array<[Record<string, unknown>, number, string?]> = [
    [PEDIDO, 401, 'outro-segredo'],
    [{ ...PEDIDO, origem: 'design' }, 422],
    [{ ...OS, origem: 'champions' }, 422],
    [{ ...PEDIDO, versao: 9 }, 422],
    [{ ...PEDIDO, ids: { champions_pedido_id: 'P1' } }, 422],
    [{ ...PEDIDO, dados: { numero: 'PED-1' } }, 422],
    [{ ...OS, ids: { champions_pedido_id: 'P1', champions_item_id: 'I1' } }, 422],
  ];
  for (const [corpo, status, segredo] of casos) {
    const r = await enviar(corpo, { segredo });
    assertEquals([r.status, r.chamadas.length], [status, 0], JSON.stringify(corpo));
  }
});

Deno.test('a eventos-inbox tem tratador para os dois tipos', async () => {
  const fonte = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
  for (const tipo of ['pedido.criado', 'os.fechada']) {
    assertEquals(fonte.includes(`'${tipo}': criarHandlerTarefaDeCompras({ tipo: '${tipo}'`), true, tipo);
  }
});

Deno.test('erro devolvido pelo banco como texto vira falha, nao sucesso', async () => {
  const com = (data: unknown, error: { message: string } | null = null) =>
    gerarTarefaDeCompras({ rpc: () => Promise.resolve({ data, error }) }, { evento_id: EVENTO, tipo: 'pedido.criado', origem: 'champions', dados: {} })
      .then((r) => JSON.stringify(r), (e) => `lancou ${e.message}`);
  assertEquals(await com({ erro: 'quebrou' }), 'lancou quebrou');
  assertEquals(await com({ sem_tratador: true }), 'lancou nenhuma regra ativa para pedido.criado');
  assertEquals(await com(null, { message: 'sem permissao' }), 'lancou sem permissao');
  assertEquals(await com({ repetido: false, criadas: ['t1'] }), '{"repetido":false,"criadas":1}');
});

Deno.test('eventoIdDe: mesma entrega, mesmo uuid', async () => {
  const a = await eventoIdDe('receive-os-sync:os:1');
  assertEquals(a, await eventoIdDe('receive-os-sync:os:1'));
  assertEquals(a === await eventoIdDe('receive-os-sync:os:2'), false);
  assertEquals(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(a), true);
});
