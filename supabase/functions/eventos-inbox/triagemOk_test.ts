import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';
import {
  criarHandlerTriagemOk,
  type BancoTriagem,
  type ResultadoTriagem,
} from './triagemOk.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-15T14:05:00Z');
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';
const EVENTO = '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11';

/** Corpo igual ao que `publicar_triagem_ok` do Estoki publica (campos reais do produtor). */
function envelope(sobre: { raiz?: Record<string, unknown>; dados?: Record<string, unknown>; ids?: Record<string, string> } = {}) {
  return {
    evento_id: EVENTO,
    tipo: 'triagem.ok',
    versao: 1,
    origem: 'estoki',
    ocorrido_em: '2026-12-15T14:03:21.482913+00:00',
    ids: {
      supply_pedido_compra_id: OC,
      champions_pedido_id: '10888',
      champions_item_id: '77431',
      singu_fornecedor_id: '3321',
      ...(sobre.ids ?? {}),
    },
    dados: {
      resultado: 'aprovado',
      liberacao: 'total',
      quantidade_aprovada: 120,
      quantidade_recebida: 120,
      quantidade_reprovada: 0,
      quantidade_liberada: 120,
      lote: 'LT-2026-0142',
      estoki_triagem_id: '9f1c2b3d-0000-4000-8000-000000000001',
      estoki_lote_id: '9f1c2b3d-0000-4000-8000-000000000002',
      concluida_em: '2026-12-15T14:00:00+00:00',
      aprovado_em: '2026-12-15T14:00:00+00:00',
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

function bancoFalso(resultado: ResultadoTriagem | Error, chamadas: unknown[] = []) {
  const banco: BancoTriagem = {
    registrar(e) {
      chamadas.push(e);
      return resultado instanceof Error ? Promise.reject(resultado) : Promise.resolve(resultado);
    },
  };
  return banco;
}

const OK: ResultadoTriagem = { repetido: false, pedido_id: OC, status: 'aprovado', liberacao: 'total', parcelas_liberadas: 1 };

Deno.test('triagem.ok total: registra na OC e libera a parcela do saldo', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });

  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    ok: true,
    repetido: false,
    pedido_id: OC,
    status: 'aprovado',
    liberacao: 'total',
    parcelas_liberadas: 1,
  });
  assertEquals(chamadas.length, 1);
  const chamada = chamadas[0] as { evento_id: string; origem: string; ids: Record<string, string> };
  assertEquals(chamada.evento_id, EVENTO);
  assertEquals(chamada.origem, 'estoki');
  assertEquals(chamada.ids.supply_pedido_compra_id, OC);
});

Deno.test('segredo do Finance nao assina triagem.ok (cada emissor tem a sua chave)', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope(), { segredo: 'segredo-do-finance' }));
  assertEquals(res.status, 401);
  assertEquals((await res.json() as { erro: string }).erro, 'assinatura_invalida');
  assertEquals(chamadas.length, 0);
});

Deno.test('sem `liberacao`: 422 com o campo que faltou (nada e liberado por omissao)', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const corpo = envelope();
  delete (corpo.dados as Record<string, unknown>).liberacao;
  const res = await handler(await post(corpo));
  assertEquals(res.status, 422);
  const saida = await res.json() as { erro: string; campo: string };
  assertEquals(saida.erro, 'evento_invalido');
  assertEquals(saida.campo, 'dados.liberacao');
  assertEquals(chamadas.length, 0);
});

Deno.test('sem `quantidade_recebida`: 422 (nao herda a quantidade aprovada)', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const corpo = envelope();
  delete (corpo.dados as Record<string, unknown>).quantidade_recebida;
  const res = await handler(await post(corpo));
  assertEquals(res.status, 422);
  const saida = await res.json() as { erro: string; campo: string };
  assertEquals(saida.erro, 'evento_invalido');
  assertEquals(saida.campo, 'dados.quantidade_recebida');
  assertEquals(chamadas.length, 0);
});

Deno.test('triagem.ok repetida: responde 2xx sem liberar de novo', async () => {
  const handler = criarHandlerTriagemOk({
    segredos: [SEGREDO],
    banco: bancoFalso({ ...OK, repetido: true, parcelas_liberadas: 0 }),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 200);
  const corpo = await res.json() as { repetido: boolean; parcelas_liberadas: number };
  assertEquals(corpo.repetido, true);
  assertEquals(corpo.parcelas_liberadas, 0);
});

Deno.test('triagem.ok sem assinatura valida: 401 e nada e registrado', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope(), { segredo: 'outro-segredo' }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('triagem.ok fora da janela de 5 min: 401', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope(), { ts: AGORA - 10 * 60 * 1000 }));
  assertEquals(res.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('tipo diferente no handler de triagem: 422', async () => {
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ raiz: { tipo: 'pagamento.efetuado' } })));
  assertEquals(res.status, 422);
  assertEquals((await res.json() as { erro: string }).erro, 'tipo_nao_suportado');
});

Deno.test('origem que nao e o Estoki: 422', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ raiz: { origem: 'finance' } })));
  assertEquals(res.status, 422);
  assertEquals((await res.json() as { erro: string }).erro, 'origem_invalida');
  assertEquals(chamadas.length, 0);
});

Deno.test('versao 2: 422 sem chamar o banco', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const res = await handler(await post(envelope({ raiz: { versao: 2 } })));
  assertEquals(res.status, 422);
  assertEquals(chamadas.length, 0);
});

Deno.test('sem quantidade_aprovada: 422 com o campo que faltou', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const corpo = envelope();
  delete (corpo.dados as Record<string, unknown>).quantidade_aprovada;
  const res = await handler(await post(corpo));
  assertEquals(res.status, 422);
  const saida = await res.json() as { erro: string; campo: string };
  assertEquals(saida.erro, 'evento_invalido');
  assertEquals(saida.campo, 'dados.quantidade_aprovada');
  assertEquals(chamadas.length, 0);
});

Deno.test('ids curtos (compra_id/pedido_id) viram os universais do contrato', async () => {
  const chamadas: unknown[] = [];
  const handler = criarHandlerTriagemOk({ segredos: [SEGREDO], banco: bancoFalso(OK, chamadas), agoraMs: () => AGORA });
  const corpo = envelope({ ids: { compra_id: OC, pedido_id: '10888', champions_item_id: '77431' } });
  delete (corpo.ids as Record<string, string>).supply_pedido_compra_id;
  delete (corpo.ids as Record<string, string>).champions_pedido_id;
  const res = await handler(await post(corpo));
  assertEquals(res.status, 200);
  const ids = (chamadas[0] as { ids: Record<string, string> }).ids;
  assertEquals(ids.supply_pedido_compra_id, OC);
  assertEquals(ids.champions_pedido_id, '10888');
  assertEquals((ids as Record<string, string>).compra_id, undefined);
});

Deno.test('recusa de negocio do banco: 422 com o codigo, sem 500', async () => {
  const handler = criarHandlerTriagemOk({
    segredos: [SEGREDO],
    banco: bancoFalso(new RecusaDeNegocio('triagem_de_outro_item', 'triagem_de_outro_item: item 1 nao e o da OC 2')),
    agoraMs: () => AGORA,
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 422);
  assertEquals((await res.json() as { erro: string }).erro, 'triagem_de_outro_item');
});

Deno.test('falha inesperada do banco: 500 para o Estoki reenviar', async () => {
  const handler = criarHandlerTriagemOk({
    segredos: [SEGREDO],
    banco: bancoFalso(new Error('connection reset')),
    agoraMs: () => AGORA,
    logErro: () => {},
  });
  const res = await handler(await post(envelope()));
  assertEquals(res.status, 500);
  assertEquals((await res.json() as { erro: string }).erro, 'falha_ao_registrar');
});