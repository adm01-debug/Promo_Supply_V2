/**
 * A chave identifica o sistema (0.23.3), com requisição assinada de verdade:
 *
 *   deno test --node-modules-dir=none edge/_shared/promo-tarefas/remetente.test.ts
 */
import { assertEquals } from 'jsr:@std/assert@1';
import { cabecalhosAssinados } from './assinatura.ts';
import type { BancoTarefas, EventoRecebido } from './banco.ts';
import { criarBancoSupabase } from './bancoSupabase.ts';
import { REGISTRO } from './contratos.gerado.ts';
import { criarHandlerRecebedor } from './eventos.ts';
import { criarHandlerInbox } from './inbox.ts';
import { lerModoRemetente, lerRemetentes, type ModoRemetente } from './remetente.ts';

const COMUM = 'chave-comum-de-teste';
const DE = { dp: 'chave-do-dp', supply: 'chave-do-supply', champions: 'chave-do-champions' };
const REMETENTES = lerRemetentes({
  PROMO_EVENTOS_DE_DP: DE.dp,
  PROMO_EVENTOS_DE_SUPPLY: JSON.stringify({ ativa: DE.supply, proxima: 'chave-nova-do-supply' }),
  PROMO_EVENTOS_DE_CHAMPIONS: DE.champions,
  PROMO_EVENTOS_DE_VAZIO: '  ',
  PROMO_EVENTOS_SUPPLY: 'chave-de-saida-nao-conta',
  PROMO_EVENTOS_WEBHOOK_SECRETS: COMUM,
});

function portas(extra: { modoRemetente?: ModoRemetente; segredos?: string[]; remetentes?: Record<string, string[]> } = {}) {
  const chegou: EventoRecebido[] = [];
  const banco = {
    processarEvento: (e: EventoRecebido) => { chegou.push(e); return Promise.resolve({ repetido: false, criadas: [], concluidas: [] }); },
  } as unknown as BancoTarefas;
  const comum = { segredos: [COMUM], remetentes: REMETENTES, logErro: () => {}, ...extra };
  return {
    chegou,
    'tarefas-inbox': criarHandlerInbox({ ...comum, banco }),
    'eventos-inbox': criarHandlerRecebedor({ ...comum, caixa: { receber: (e) => { chegou.push(e as EventoRecebido); return Promise.resolve(true); } } }),
  };
}
async function mandar(handler: (r: Request) => Promise<Response>, chave: string, tipo: string, origem = 'quem-quiser') {
  const corpo = JSON.stringify({ evento_id: crypto.randomUUID(), tipo, origem, ids: { dp_colaborador_id: 'x' }, dados: { sistema: 'tarefa', perfil: 'admin' } });
  const r = await handler(new Request('http://local/x', { method: 'POST', headers: await cabecalhosAssinados(chave, corpo), body: corpo }));
  const j = await r.json();
  return r.status === 200 ? 200 : `${r.status} ${j.erro}`;
}
const PORTAS = ['tarefas-inbox', 'eventos-inbox'] as const;

Deno.test('só o DP, com a chave dele, provisiona acesso; dizer que é o DP no envelope não adianta', async () => {
  for (const porta of PORTAS) {
    for (const tipo of ['acesso.provisionar', 'acesso.revogar']) {
      const p = portas();
      assertEquals(await mandar(p[porta], DE.supply, tipo, 'dp'), '403 tipo_de_outro_sistema', porta);
      assertEquals(await mandar(p[porta], COMUM, tipo, 'dp'), '403 remetente_nao_identificado', porta);
      assertEquals(await mandar(p[porta], 'chave-errada', tipo, 'dp'), '401 assinatura_invalida', porta);
      assertEquals(p.chegou.length, 0);
      assertEquals(await mandar(p[porta], DE.dp, tipo), 200, porta);
      assertEquals(p.chegou.length, 1);
    }
  }
});

Deno.test('histórico (0.23.4): a marca do envelope chega às duas portas; acesso, falta de data e marca em `dados` não passam', async () => {
  const mandarH = async (handler: (r: Request) => Promise<Response>, tipo: string, extra: Record<string, unknown>) => {
    const corpo = JSON.stringify({ evento_id: crypto.randomUUID(), tipo, origem: 'dp', ids: {}, dados: { x: 1, _historico: true }, ...extra });
    const r = await handler(new Request('http://local/x', { method: 'POST', headers: await cabecalhosAssinados(DE.dp, corpo), body: corpo }));
    return `${r.status} ${(await r.json()).erro ?? ''}`.trim();
  };
  const ocorrido_em = '2026-12-01T10:00:00Z';
  for (const porta of PORTAS) {
    const p = portas();
    assertEquals(await mandarH(p[porta], 'acesso.provisionar', { historico: true, ocorrido_em }), '422 acesso_nao_vai_como_historico', porta);
    assertEquals(await mandarH(p[porta], 'colaborador.admitido', { historico: true }), '422 historico_sem_data', porta);
    assertEquals(p.chegou.length, 0);
    assertEquals(await mandarH(p[porta], 'colaborador.admitido', { historico: true, ocorrido_em }), '200', porta);
    assertEquals(await mandarH(p[porta], 'colaborador.admitido', { ocorrido_em }), '200', porta);
  }
  const t = portas();
  await mandarH(t['tarefas-inbox'], 'colaborador.admitido', { historico: true, ocorrido_em });
  await mandarH(t['tarefas-inbox'], 'colaborador.admitido', { historico: 'true', ocorrido_em });
  assertEquals(t.chegou.map((e) => e.dados._historico), [true, undefined], 'só a marca do envelope, e só o valor verdadeiro');
});

Deno.test('quem se identifica só manda o que publica; teste de rota e aviso do kit todos mandam', async () => {
  for (const porta of PORTAS) {
    const p = portas();
    assertEquals(await mandar(p[porta], DE.supply, 'compra.emitida'), 200);
    assertEquals(await mandar(p[porta], 'chave-nova-do-supply', 'compra.emitida'), 200, 'a chave nova, durante a troca');
    assertEquals(await mandar(p[porta], DE.supply, 'colaborador.criado'), '403 tipo_de_outro_sistema');
    assertEquals(await mandar(p[porta], DE.champions, 'lead.atribuido'), '403 tipo_de_outro_sistema', 'só o Singu entrega lead');
    for (const tipo of ['kit.rota.teste', 'tarefa.criada']) assertEquals(await mandar(p[porta], DE.supply, tipo), 200, tipo);
    // Tipo que o registro não conhece segue: quem decide é o modo do contrato.
    assertEquals(await mandar(p[porta], DE.supply, 'coisa.nova'), 200);
  }
});

Deno.test('chave comum continua valendo na transição, e deixa de valer em exigir', async () => {
  for (const porta of PORTAS) {
    assertEquals(await mandar(portas()[porta], COMUM, 'compra.emitida'), 200);
    assertEquals(await mandar(portas({ modoRemetente: 'exigir' })[porta], COMUM, 'compra.emitida'), '403 remetente_nao_identificado');
    assertEquals(await mandar(portas({ modoRemetente: 'exigir' })[porta], DE.supply, 'compra.emitida'), 200);
    // Sem a lista comum, a porta funciona só com as chaves por sistema; sem nenhuma, é erro de configuração.
    assertEquals(await mandar(portas({ segredos: [] })[porta], DE.supply, 'compra.emitida'), 200);
    assertEquals(await mandar(portas({ segredos: [] })[porta], COMUM, 'compra.emitida'), '401 assinatura_invalida');
    assertEquals(await mandar(portas({ segredos: [], remetentes: {} })[porta], DE.dp, 'compra.emitida'), '500 sem_segredo');
  }
});

Deno.test('a mesma chave em dois sistemas não identifica nenhum, e sistema fora do registro é recusado', async () => {
  const igual = portas({ remetentes: { dp: ['mesma'], supply: ['mesma'] } });
  assertEquals(await mandar(igual['tarefas-inbox'], 'mesma', 'acesso.provisionar'), '403 remetente_nao_identificado');
  assertEquals(await mandar(igual['tarefas-inbox'], 'mesma', 'compra.emitida'), 200);
  const estranho = portas({ remetentes: { inventado: ['k'] } });
  assertEquals(await mandar(estranho['tarefas-inbox'], 'k', 'compra.emitida'), '403 remetente_desconhecido');
});

Deno.test('a chave comum cadastrada por engano como a do DP não faz ninguém passar por ele', async () => {
  for (const porta of PORTAS) {
    for (const dp of [[COMUM], [COMUM, 'nova-do-dp']]) {
      const p = portas({ remetentes: { dp } });
      assertEquals(await mandar(p[porta], COMUM, 'acesso.provisionar', 'dp'), '403 remetente_nao_identificado', porta);
      assertEquals(p.chegou.length, 0);
      assertEquals(await mandar(p[porta], COMUM, 'compra.emitida'), 200, 'o resto segue como chave comum');
      if (dp.length > 1) assertEquals(await mandar(p[porta], 'nova-do-dp', 'acesso.provisionar'), 200, 'a nova, só do DP, identifica');
    }
  }
});

Deno.test('quem tem a chave de um sistema não diz que é outro; nome livre e o próprio nome passam', async () => {
  for (const porta of PORTAS) {
    const p = portas();
    assertEquals(await mandar(p[porta], DE.champions, 'tarefa.criada', 'supply'), '403 origem_nao_confere', porta);
    assertEquals(await mandar(p[porta], DE.champions, 'tarefa.criada', ' Supply '), '403 origem_nao_confere', porta);
    assertEquals(p.chegou.length, 0);
    for (const origem of ['champions', 'promo-champions', '']) assertEquals(await mandar(p[porta], DE.champions, 'tarefa.criada', origem || 'x'), 200, origem);
    // Vira custo de compra: a chave comum não basta, diga o que disser a origem.
    assertEquals(await mandar(p[porta], COMUM, 'cotacao.respondida', 'supply'), '403 remetente_nao_identificado');
    assertEquals(await mandar(p[porta], DE.champions, 'cotacao.respondida', 'champions'), '403 tipo_de_outro_sistema');
    assertEquals(await mandar(p[porta], DE.supply, 'cotacao.respondida', 'supply'), 200);
  }
});

Deno.test('a comum de uma porta também não identifica ninguém na outra', async () => {
  for (const [lista, valor] of [['PROMO_EVENTOS_WEBHOOK_SECRETS', '{"ativa":"dos-eventos","velha":"antiga"}'], ['PROMO_TAREFAS_WEBHOOK_SECRETS', 'das-tarefas, dos-eventos']]) {
    const remetentes = lerRemetentes({ [lista]: valor, PROMO_EVENTOS_DE_DP: '{"ativa":"dos-eventos","proxima":"so-do-dp"}', PROMO_EVENTOS_DE_SUPPLY: 'dos-eventos' });
    assertEquals(remetentes, { dp: ['so-do-dp'] }, lista);
    for (const porta of PORTAS) {
      assertEquals(await mandar(portas({ remetentes })[porta], 'dos-eventos', 'acesso.provisionar', 'dp'), '401 assinatura_invalida', porta);
      assertEquals(await mandar(portas({ remetentes })[porta], 'so-do-dp', 'acesso.provisionar'), 200, porta);
    }
  }
});

Deno.test('o banco recebe quem mandou, e só nos papéis de acesso usa a função nova', async () => {
  const chamadas: Array<[string, unknown]> = [];
  const banco = criarBancoSupabase({ rpc: (fn, args) => { chamadas.push([fn, args.p_remetente]); return Promise.resolve({ data: {}, error: null }); } });
  const e = { evento_id: 'x', origem: null, dados: {} };
  await banco.processarEvento({ ...e, tipo: 'acesso.provisionar', remetente: 'dp' });
  await banco.processarEvento({ ...e, tipo: 'acesso.revogar' });
  await banco.processarEvento({ ...e, tipo: 'compra.emitida', remetente: 'supply' });
  assertEquals(chamadas, [['tarefas_processar_acesso', 'dp'], ['tarefas_processar_acesso', null], ['tarefas_processar_evento', undefined]]);
});

Deno.test('registro: todo sistema que publica algo tem nome curto, sem repetir', () => {
  const nomes = Object.values(REGISTRO.sistemas ?? {});
  assertEquals(new Set(nomes).size, nomes.length);
  const donos = new Set(REGISTRO.eventos.flatMap((e) => e.dono.match(/[A-Z][A-Za-z]+(?:_[A-Za-z0-9.]+)+/g) ?? []));
  assertEquals([...donos].filter((d) => !nomes.includes(d)), []);
  assertEquals(REGISTRO.eventos.filter((e) => e.so_identificado).map((e) => e.tipo), ['acesso.provisionar', 'acesso.revogar', 'cotacao.respondida', 'pedido.cancelamento_consultado']);
  assertEquals([lerModoRemetente('exigir'), lerModoRemetente('sim'), lerModoRemetente(undefined)], ['exigir', 'transicao', 'transicao']);
});
