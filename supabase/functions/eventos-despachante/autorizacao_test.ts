import { assertEquals, assertNotEquals } from 'jsr:@std/assert@1';
import { criarPortaoDoDespachante } from './autorizacao.ts';

const CHAVE = 'chave-de-servico-do-projeto';
const SEGREDO = 'segredo-do-cron-externo';
const DO_VAULT = 'valor-que-esta-no-vault-do-banco';

const req = (headers: Record<string, string> = {}) =>
  new Request('https://exemplo.test/functions/v1/eventos-despachante', { method: 'POST', headers });

Deno.test('portao: sem nenhuma prova configurada nao existe portao', () => {
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: undefined, chaveDeServico: undefined }), null);
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: '  ', chaveDeServico: '' }), null);
});

Deno.test('portao: cron do banco (Bearer da chave de servico) passa e ganha o x-cron-secret', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  const liberado = await portao.autorizar(req({ authorization: `Bearer ${CHAVE}` }));
  assertNotEquals(liberado, null);
  assertEquals(liberado!.headers.get('x-cron-secret'), SEGREDO);
  assertEquals(portao.segredoCron, SEGREDO);
});

Deno.test('portao: cron externo manda x-cron-secret e passa', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  const liberado = await portao.autorizar(req({ 'x-cron-secret': SEGREDO }));
  assertEquals(liberado?.headers.get('x-cron-secret'), SEGREDO);
});

Deno.test('portao: sem env de cron, a chave de servico tambem e o segredo do handler', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: undefined, chaveDeServico: CHAVE })!;
  assertEquals(portao.segredoCron, CHAVE);
  const liberado = await portao.autorizar(req({ authorization: `Bearer ${CHAVE}` }));
  assertEquals(liberado?.headers.get('x-cron-secret'), CHAVE);
});

Deno.test('portao: sem credencial, credencial errada e segredo errado sao recusados', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  assertEquals(await portao.autorizar(req()), null);
  assertEquals(await portao.autorizar(req({ authorization: `Bearer outra-chave` })), null);
  assertEquals(await portao.autorizar(req({ 'x-cron-secret': 'outro-segredo' })), null);
  assertEquals(await portao.autorizar(req({ authorization: `${CHAVE}` })), null);
});

Deno.test('portao: token do Vault passa pela conferencia no banco, mesmo sem env', async () => {
  const vistos: string[] = [];
  const portao = criarPortaoDoDespachante({
    conferirNoBanco: async (token) => {
      vistos.push(token);
      return token === DO_VAULT;
    },
  })!;
  const liberado = await portao.autorizar(req({ authorization: `Bearer ${DO_VAULT}` }));
  assertNotEquals(liberado, null);
  assertEquals(vistos, [DO_VAULT]);
  assertEquals(liberado!.headers.get('x-cron-secret'), portao.segredoCron);
});

Deno.test('portao: conferencia no banco que nega, falha ou recebe token curto nao libera', async () => {
  let chamadas = 0;
  const nega = criarPortaoDoDespachante({
    conferirNoBanco: async () => {
      chamadas++;
      return false;
    },
  })!;
  assertEquals(await nega.autorizar(req({ 'x-cron-secret': 'segredo-qualquer-do-vault' })), null);

  const falha = criarPortaoDoDespachante({
    conferirNoBanco: async () => {
      throw new Error('rpc fora');
    },
  })!;
  assertEquals(await falha.autorizar(req({ authorization: `Bearer ${DO_VAULT}` })), null);

  const curto = criarPortaoDoDespachante({ conferirNoBanco: async () => true })!;
  assertEquals(await curto.autorizar(req({ 'x-cron-secret': 'curto' })), null);
  assertEquals(chamadas, 1);
});