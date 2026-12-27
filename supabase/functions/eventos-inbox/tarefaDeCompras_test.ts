import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { eventoIdDe, gerarTarefaDeCompras, type EventoDeCompras } from '../_shared/tarefasDeCompras.ts';
import { criarHandlerTarefaDeCompras, type EventoRecebido, type TipoRecebido } from './tarefaDeCompras.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-28T11:05:00Z');
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';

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

const ITEM = { champions_item_id: 'I1', gifts_produto_id: 'G1', nome: 'Garrafa 500 ml', cor: 'azul', fornecimento: 'liso', quantidade: 10, valor_unitario: 45.3 };
const FORMALIZADO = {
  evento_id: EVENTO, tipo: 'pedido.formalizado', versao: 2, origem: 'champions', ocorrido_em: '2026-12-28T11:03:21Z',
  ids: { champions_pedido_id: 'P1', singu_empresa_id: 'E1', singu_contato_id: 'C1', dp_colaborador_id: 'V1' },
  dados: {
    numero: 'PED-1', valor_total: 453, cliente: { razao_social: 'Cliente', cnpj: '00000000000000' },
<<<<<<< HEAD
    itens: [ITEM, { ...ITEM, champions_item_id: 'I2', nome: 'Caneca' }, { ...ITEM, champions_item_id: 'I3', fornecimento: 'fabricado', personalizacoes: [{ tecnica: 'laser', local: 'frente' }] }],
=======
    itens: [ITEM, { ...ITEM, champions_item_id: 'I2', nome: 'Caneca' }, { ...ITEM, champions_item_id: 'I3', fornecimento: 'fabricado' }],
>>>>>>> origin/main
  },
};

async function enviar(corpo: Record<string, unknown>, opts: { segredo?: string; falhaNa?: number; repetido?: boolean; semRegra?: boolean } = {}) {
  const chamadas: EventoDeCompras[] = [];
  const guardados: Array<{ e: EventoRecebido; motivo: string | null; depoisDe: number }> = [];
<<<<<<< HEAD
  const falhas: Array<{ e: EventoRecebido; erro: string }> = [];
=======
>>>>>>> origin/main
  const handler = criarHandlerTarefaDeCompras({
    tipo: corpo.tipo as TipoRecebido,
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    logErro: () => {},
    banco: {
      gerar(e) {
        chamadas.push(e);
        if (opts.falhaNa === chamadas.length) return Promise.reject(new Error('motor fora'));
        if (opts.semRegra) return Promise.resolve({ repetido: false, criadas: 0, motivo: 'sem_regra_ativa' as const });
        return Promise.resolve({ repetido: opts.repetido ?? false, criadas: opts.repetido ? 0 : 1 });
      },
      guardar(e, motivo) {
        guardados.push({ e, motivo, depoisDe: chamadas.length });
        return Promise.resolve();
      },
<<<<<<< HEAD
      anotarFalha(e, erro) {
        falhas.push({ e, erro });
        return Promise.resolve();
      },
=======
>>>>>>> origin/main
    },
  });
  const texto = JSON.stringify(corpo);
  const res = await handler(new Request('https://supply.test/functions/v1/eventos-inbox', {
    method: 'POST', body: texto, headers: await cabecalhosAssinados(opts.segredo ?? SEGREDO, texto, AGORA),
  }));
<<<<<<< HEAD
  return { status: res.status, corpo: await res.json(), chamadas, guardados, falhas };
}

Deno.test('pedido.formalizado v2: uma tarefa por item liso; o fabricado com gravacao espera a O.S.', async () => {
=======
  return { status: res.status, corpo: await res.json(), chamadas, guardados };
}

Deno.test('pedido.formalizado v2: uma tarefa por item liso; o fabricado espera a O.S.', async () => {
>>>>>>> origin/main
  const r = await enviar(FORMALIZADO);
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, tarefas_criadas: 2 }]);
  assertEquals(r.chamadas.map((c) => [c.tipo, c.dados.champions_pedido_id, c.dados.champions_item_id, c.dados.numero]), [
    ['pedido.criado', 'P1', 'I1', 'PED-1'],
    ['pedido.criado', 'P1', 'I2', 'PED-1'],
  ]);
  assertEquals((r.chamadas[0].dados.item as Record<string, unknown>).descricao, 'Garrafa 500 ml');
  assertEquals(new Set([EVENTO, ...r.chamadas.map((c) => c.evento_id)]).size, 3);
  const denovo = await enviar(FORMALIZADO);
  assertEquals(denovo.chamadas.map((c) => c.evento_id), r.chamadas.map((c) => c.evento_id));
});

Deno.test('pedido.formalizado: preco de venda e dados do cliente nao entram na tarefa', async () => {
  const tudo = JSON.stringify((await enviar(FORMALIZADO)).chamadas);
  for (const proibido of ['45.3', '453', 'cnpj', 'Cliente', 'E1', 'C1', 'V1']) assertEquals(tudo.includes(proibido), false, proibido);
});

<<<<<<< HEAD
const descricaoDa = (c: EventoDeCompras) => (c.dados.item as Record<string, unknown>).descricao;

Deno.test('fabricado sem gravacao se compra ja, com o aviso para conferir', async () => {
  for (const personalizacoes of [undefined, null, []]) {
    const r = await enviar({ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [{ ...ITEM, fornecimento: 'fabricado', personalizacoes }] } });
    assertEquals([r.status, r.corpo.tarefas_criadas], [200, 1]);
    assertEquals(descricaoDa(r.chamadas[0]), 'Garrafa 500 ml - conferir se tem gravação');
  }
});

Deno.test('fabricado gravado pelo fornecedor espera a O.S.; liso gravado por fora se compra ja, sem aviso', async () => {
  const com = (extra: Record<string, unknown>) => enviar({ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [{ ...ITEM, ...extra }] } });
  assertEquals((await com({ fornecimento: 'fabricado', gravacao_externa: true })).corpo.motivo, 'aguarda_os');
  const liso = await com({ gravacao_externa: true });
  assertEquals([liso.corpo.tarefas_criadas, descricaoDa(liso.chamadas[0])], [1, 'Garrafa 500 ml']);
});

Deno.test('pedido so de fabricado com gravacao: guarda o evento com o motivo, sem tarefa', async () => {
  const r = await enviar({ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [{ ...ITEM, fornecimento: 'fabricado', personalizacoes: [{ tecnica: 'laser' }] }] } });
=======
Deno.test('pedido so de fabricado: guarda o evento com o motivo, sem tarefa', async () => {
  const r = await enviar({ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [{ ...ITEM, fornecimento: 'fabricado' }] } });
>>>>>>> origin/main
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, tarefas_criadas: 0, motivo: 'aguarda_os' }]);
  assertEquals([r.chamadas.length, r.guardados[0].motivo], [0, 'aguarda_os']);
});

Deno.test('pedido.formalizado que falha no segundo item: 500 e nada guardado, para o reenvio completar', async () => {
  const r = await enviar(FORMALIZADO, { falhaNa: 2 });
  assertEquals([r.status, r.corpo.erro, r.guardados.length], [500, 'falha_ao_registrar', 0]);
<<<<<<< HEAD
  assertEquals(r.falhas.map((f) => [f.e.evento_id, f.e.tipo, f.erro]), [[EVENTO, 'pedido.formalizado', 'motor fora']]);
=======
>>>>>>> origin/main
});

Deno.test('os.fechada de gravacao interna nao libera compra e fica guardada com o motivo', async () => {
  const r = await enviar({ ...OS, dados: { ...OS.dados, execucao: 'interna' } });
  assertEquals([r.status, r.corpo.motivo, r.corpo.tarefas_criadas], [200, 'gravacao_interna', 0]);
  assertEquals([r.chamadas.length, r.guardados[0].motivo], [0, 'gravacao_interna']);
  assertEquals((await enviar({ ...OS, dados: { ...OS.dados, execucao: 'externa' } })).corpo.tarefas_criadas, 1);
});

Deno.test('guarda o evento depois de gerar a tarefa: o gatilho da caixa usaria os dados crus', async () => {
  for (const corpo of [PEDIDO, OS, FORMALIZADO]) {
    const r = await enviar(corpo);
    assertEquals([r.guardados.length, r.guardados[0].depoisDe, r.guardados[0].motivo], [1, r.chamadas.length, null]);
    assertEquals(r.guardados[0].e.dados, corpo.dados);
  }
});

Deno.test('regra desligada no banco: aceita e diz o motivo, sem reenvio sem fim', async () => {
  const r = await enviar(PEDIDO, { semRegra: true });
  assertEquals([r.status, r.corpo.motivo, r.guardados[0].motivo], [200, 'sem_regra_ativa', 'sem_regra_ativa']);
});

Deno.test('pedido.criado vira tarefa, com os ids que formam a chave junto dos dados', async () => {
  const r = await enviar(PEDIDO);
  assertEquals([r.status, r.corpo], [200, { ok: true, repetido: false, tarefas_criadas: 1 }]);
  assertEquals(r.chamadas[0].tipo, 'pedido.criado');
  assertEquals(r.chamadas[0].dados.champions_pedido_id, 'P1');
  assertEquals(r.chamadas[0].dados.champions_item_id, 'I1');
  assertEquals(r.chamadas[0].dados.numero, 'PED-1');
<<<<<<< HEAD
  // O contrato so traz o codigo do produto, e nao diz se o item e liso ou fabricado.
  assertEquals(descricaoDa(r.chamadas[0]), 'item do pedido PED-1 - conferir se tem gravação');
  const comNome = await enviar({ ...PEDIDO, dados: { ...PEDIDO.dados, item: { nome: 'Caneca', quantidade: 1 } } });
  assertEquals(comNome.chamadas[0].dados.item, { nome: 'Caneca', quantidade: 1, descricao: 'Caneca - conferir se tem gravação' });
=======
  // O contrato so traz o codigo do produto: o titulo sai com o numero do pedido.
  assertEquals((r.chamadas[0].dados.item as Record<string, unknown>).descricao, 'item do pedido PED-1');
  const comNome = await enviar({ ...PEDIDO, dados: { ...PEDIDO.dados, item: { nome: 'Caneca', quantidade: 1 } } });
  assertEquals(comNome.chamadas[0].dados.item, { nome: 'Caneca', quantidade: 1 });
>>>>>>> origin/main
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
  const r = await enviar(PEDIDO, { falhaNa: 1 });
  assertEquals([r.status, r.corpo.erro, r.guardados.length], [500, 'falha_ao_registrar', 0]);
});

Deno.test('recusa assinatura errada, origem trocada, versao desconhecida e campo ausente, sem tocar no banco', async () => {
  const casos: Array<[Record<string, unknown>, number, string?]> = [
    [PEDIDO, 401, 'outro-segredo'],
    [{ ...PEDIDO, origem: 'design' }, 422],
    [{ ...OS, origem: 'champions' }, 422],
    [{ ...PEDIDO, versao: 9 }, 422],
    [{ ...FORMALIZADO, versao: 1 }, 422],
    [{ ...FORMALIZADO, origem: 'design' }, 422],
    [{ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [] } }, 422],
    [{ ...FORMALIZADO, dados: { numero: 'PED-1', itens: [{ ...ITEM, fornecimento: undefined }] } }, 422],
    [{ ...OS, dados: { ...OS.dados, execucao: 'outra' } }, 422],
    [{ ...PEDIDO, ids: { champions_pedido_id: 'P1' } }, 422],
    [{ ...PEDIDO, dados: { numero: 'PED-1' } }, 422],
    [{ ...OS, ids: { champions_pedido_id: 'P1', champions_item_id: 'I1' } }, 422],
  ];
  for (const [corpo, status, segredo] of casos) {
    const r = await enviar(corpo, { segredo });
<<<<<<< HEAD
    assertEquals([r.status, r.chamadas.length, r.guardados.length, r.falhas.length], [status, 0, 0, 0], JSON.stringify(corpo));
=======
    assertEquals([r.status, r.chamadas.length, r.guardados.length], [status, 0, 0], JSON.stringify(corpo));
>>>>>>> origin/main
  }
});

Deno.test('a eventos-inbox tem tratador para os tres tipos, e o Design tem segredo proprio', async () => {
  const fonte = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
  for (const [tipo, segredo] of [['pedido.formalizado', 'Finance'], ['pedido.criado', 'Finance'], ['os.fechada', 'Design']]) {
    assertEquals(fonte.includes(`'${tipo}': criarHandlerTarefaDeCompras({ tipo: '${tipo}', segredos: segredos${segredo},`), true, tipo);
  }
});

Deno.test('erro devolvido pelo banco como texto vira falha, nao sucesso', async () => {
  const com = (data: unknown, error: { message: string } | null = null) =>
    gerarTarefaDeCompras({ rpc: () => Promise.resolve({ data, error }) }, { evento_id: EVENTO, tipo: 'pedido.criado', origem: 'champions', dados: {} })
      .then((r) => JSON.stringify(r), (e) => `lancou ${e.message}`);
  assertEquals(await com({ erro: 'quebrou' }), 'lancou quebrou');
  assertEquals(await com({ sem_tratador: true }), '{"repetido":false,"criadas":0,"motivo":"sem_regra_ativa"}');
  assertEquals(await com(null, { message: 'sem permissao' }), 'lancou sem permissao');
  assertEquals(await com({ repetido: false, criadas: ['t1'] }), '{"repetido":false,"criadas":1}');
});

Deno.test('eventoIdDe: mesma entrega, mesmo uuid', async () => {
  const a = await eventoIdDe('receive-os-sync:os:1');
  assertEquals(a, await eventoIdDe('receive-os-sync:os:1'));
  assertEquals(a === await eventoIdDe('receive-os-sync:os:2'), false);
  assertEquals(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(a), true);
});
