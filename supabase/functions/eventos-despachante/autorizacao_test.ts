import { assertEquals, assertNotEquals } from 'jsr:@std/assert@1';
import { criarPortaoDoDespachante, SEGREDO_NORMALIZADO } from './autorizacao.ts';

const SEGREDO = 'segredo-do-cron-externo';
const CHAVE_DE_SERVICO = 'service-role-key-que-pode-ser-a-anon';
const DO_VAULT = 'valor-que-esta-no-vault-do-banco';

const req = (headers: Record<string, string> = {}) =>
  new Request('https://exemplo.test/functions/v1/eventos-despachante', { method: 'POST', headers });

// A conferencia no banco nunca aceita outro token: `eventos_despachante_autorizado`
// compara so com `promo_eventos_cron` do Vault.
const confere = (certo: string) => async (token: string) => token === certo;

Deno.test('portao: sem nenhuma prova configurada nao existe portao', () => {
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: undefined }), null);
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: '  ' }), null);
});

Deno.test('portao: a chave de servico NAO e prova (pode ser a anon key)', async () => {
  const portao = criarPortaoDoDespachante({
    segredoDoCron: SEGREDO,
    conferirNoBanco: confere(SEGREDO),
  })!;
  assertEquals(await portao.autorizar(req({ authorization: `Bearer ${CHAVE_DE_SERVICO}` })), null);
  assertEquals(await portao.autorizar(req({ 'x-cron-secret': CHAVE_DE_SERVICO })), null);
  // E o bearer com o segredo certo passa pelo banco, nao por comparacao local.
  assertNotEquals(await portao.autorizar(req({ authorization: `Bearer ${SEGREDO}` })), null);
});

Deno.test('portao: cron do banco (Bearer do segredo do Vault) passa e ganha o x-cron-secret', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, conferirNoBanco: confere(DO_VAULT) })!;
  const liberado = await portao.autorizar(req({ authorization: `Bearer ${DO_VAULT}` }));
  assertNotEquals(liberado, null);
  assertEquals(liberado!.headers.get('x-cron-secret'), SEGREDO);
  assertEquals(portao.segredoCron, SEGREDO);
});

Deno.test('portao: cron externo manda x-cron-secret e passa', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, conferirNoBanco: confere(DO_VAULT) })!;
  const liberado = await portao.autorizar(req({ 'x-cron-secret': SEGREDO }));
  assertEquals(liberado?.headers.get('x-cron-secret'), SEGREDO);
});

Deno.test('portao: sem env de cron, quem libera e o banco e o handler usa o segredo normalizado', async () => {
  const portao = criarPortaoDoDespachante({ conferirNoBanco: confere(DO_VAULT) })!;
  assertEquals(portao.segredoCron, SEGREDO_NORMALIZADO);
  assertEquals(await portao.autorizar(req({ authorization: `Bearer ${CHAVE_DE_SERVICO}` })), null);
  const liberado = await portao.autorizar(req({ authorization: `Bearer ${DO_VAULT}` }));
  assertEquals(liberado?.headers.get('x-cron-secret'), SEGREDO_NORMALIZADO);
});

Deno.test('portao: sem credencial, credencial errada e segredo errado sao recusados', async () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, conferirNoBanco: confere(DO_VAULT) })!;
  assertEquals(await portao.autorizar(req()), null);
  assertEquals(await portao.autorizar(req({ authorization: `Bearer outra-chave` })), null);
  assertEquals(await portao.autorizar(req({ 'x-cron-secret': 'outro-segredo' })), null);
  assertEquals(await portao.autorizar(req({ authorization: `${SEGREDO}` })), null);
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