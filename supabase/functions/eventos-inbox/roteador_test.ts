import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { criarHandlerRecebedor, type Envelope } from '../_shared/promo-tarefas/eventos.ts';
import { criarRoteadorDeEventos, semTamanho, tipoDoCorpo, type HandlerDeEvento } from './roteador.ts';

const SEGREDO = 'segredo-de-teste';
const AGORA = Date.parse('2026-12-15T14:05:00Z');
const URL_INBOX = 'https://supply.test/functions/v1/eventos-inbox';

async function post(corpo: string, opts: { segredo?: string; ts?: number } = {}): Promise<Request> {
  const cab = await cabecalhosAssinados(opts.segredo ?? SEGREDO, corpo, opts.ts ?? AGORA);
  return new Request(URL_INBOX, { method: 'POST', headers: cab, body: corpo });
}

/** Handler que devolve o corpo que recebeu, para provar que os bytes nao mudaram. */
function handlerEco(status = 200): { handler: HandlerDeEvento; corpos: string[] } {
  const corpos: string[] = [];
  return {
    corpos,
    handler: async (req) => {
      corpos.push(await req.text());
      return new Response(JSON.stringify({ ok: true }), { status });
    },
  };
}

Deno.test('roteador entrega o tipo registrado com o corpo byte a byte', async () => {
  const pagamento = handlerEco();
  const triagem = handlerEco();
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: { 'pagamento.efetuado': pagamento.handler, 'triagem.ok': triagem.handler },
  });
  const corpo = '{"evento_id":"7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11","tipo":"triagem.ok","versao":1,"origem":"estoki","ids":{},"dados":{"quantidade_aprovada":7}}';

  const res = await roteador(await post(corpo));
  assertEquals(res.status, 200);
  assertEquals(triagem.corpos, [corpo]);
  assertEquals(pagamento.corpos.length, 0);
});

Deno.test('roteador nao chama handler de outro tipo', async () => {
  const pagamento = handlerEco();
  const triagem = handlerEco();
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: { 'pagamento.efetuado': pagamento.handler, 'triagem.ok': triagem.handler },
  });
  const res = await roteador(await post('{"tipo":"pagamento.efetuado","ids":{},"dados":{}}'));
  assertEquals(res.status, 200);
  assertEquals(pagamento.corpos.length, 1);
  assertEquals(triagem.corpos.length, 0);
});

Deno.test('tipo sem receptor com assinatura valida: 422 tipo_nao_suportado', async () => {
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: { 'triagem.ok': handlerEco().handler },
  });
  const res = await roteador(await post('{"tipo":"os.fechada","ids":{},"dados":{}}'));
  assertEquals(res.status, 422);
  assertEquals(await res.json(), { erro: 'tipo_nao_suportado', tipo: 'os.fechada' });
});

Deno.test('tipo sem receptor e sem assinatura: 401 (nao revela receptor)', async () => {
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: { 'triagem.ok': handlerEco().handler },
  });
  const res = await roteador(await post('{"tipo":"os.fechada","ids":{},"dados":{}}', { segredo: 'errado' }));
  assertEquals(res.status, 401);
});

Deno.test('corpo que nao e JSON: 400 json_invalido', async () => {
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: { 'triagem.ok': handlerEco().handler },
  });
  const res = await roteador(await post('nao-e-json'));
  assertEquals(res.status, 400);
  assertEquals((await res.json() as { erro: string }).erro, 'json_invalido');
});

Deno.test('metodo diferente de POST: 405', async () => {
  const roteador = criarRoteadorDeEventos({ segredos: [SEGREDO], handlers: { 'triagem.ok': handlerEco().handler } });
  const res = await roteador(new Request(URL_INBOX, { method: 'GET' }));
  assertEquals(res.status, 405);
});

Deno.test('tipoDoCorpo le so o tipo, sem confiar no resto', () => {
  assertEquals(tipoDoCorpo('{"tipo":"triagem.ok"}'), 'triagem.ok');
  assertEquals(tipoDoCorpo('{"tipo":42}'), null);
  assertEquals(tipoDoCorpo('[]'), null);
  assertEquals(tipoDoCorpo('{"sem":"tipo"}'), null);
  assertEquals(tipoDoCorpo('<xml/>'), null);
});

Deno.test('semTamanho tira content-length e host, mantem a assinatura', () => {
  const cab = semTamanho(new Headers({ 'content-length': '300', host: 'x', 'x-timestamp': '1', 'x-webhook-signature': 'abc' }));
  assertEquals(cab.get('content-length'), null);
  assertEquals(cab.get('host'), null);
  assertEquals(cab.get('x-timestamp'), '1');
  assertEquals(cab.get('x-webhook-signature'), 'abc');
});

// Teste de rota do kit (0.20.0): o aviso `kit.rota.teste` de qualquer emissor chega a caixa de
// entrada pelo recebedor padrao do kit, sem passar por handler de negocio.
Deno.test('roteador entrega kit.rota.teste ao recebedor do kit e recusa quem nao assina', async () => {
  const recebidos: Envelope[] = [];
  const pagamento = handlerEco();
  const roteador = criarRoteadorDeEventos({
    segredos: [SEGREDO],
    agoraMs: () => AGORA,
    handlers: {
      'pagamento.efetuado': pagamento.handler,
      'kit.rota.teste': criarHandlerRecebedor({
        segredos: [SEGREDO],
        agoraMs: () => AGORA,
        caixa: {
          receber(e) {
            recebidos.push(e);
            return Promise.resolve(true);
          },
        },
      }),
    },
  });
  const id = '5b0a6f0e-1c1d-4a0e-9a53-0a6f3f2b1c22';
  const corpo = JSON.stringify({
    evento_id: id,
    tipo: 'kit.rota.teste',
    versao: 1,
    origem: 'finance',
    ocorrido_em: '2026-12-15T14:04:00Z',
    ids: { rota_teste_id: id, correlacao_id: id },
    dados: { destino: 'supply' },
  });

  const ok = await roteador(await post(corpo));
  assertEquals(ok.status, 200);
  assertEquals(await ok.json(), { ok: true, repetido: false });
  assertEquals(recebidos.map((e) => [e.tipo, e.origem, e.ids.rota_teste_id]), [['kit.rota.teste', 'finance', id]]);
  assertEquals(pagamento.corpos.length, 0);

  const semChave = await roteador(await post(corpo, { segredo: 'outra-chave' }));
  assertEquals(semChave.status, 401);
  assertEquals(recebidos.length, 1);
});
