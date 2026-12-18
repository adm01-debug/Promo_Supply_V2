/**
 * O transporte XBZ esperava a resposta do pg_net pelo `pending` devolvido por
 * `xbz_api_result`, mas descartava o objeto logo depois e repetia o laco: a
 * resposta publicada nunca era lida e toda chamada terminava em 504 "XBZ sem
 * resposta", mesmo com a XBZ respondendo 200.
 *
 * Guarda o contrato do laco: sai com `pending = false` e para imediatamente na
 * primeira resposta publicada.
 */
import { assert, assertMatch, assertNotMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const fonte = Deno.readTextFileSync(new URL('./xbz_client.ts', import.meta.url));

const trechoDoLaco = (): string => {
  const inicio = fonte.indexOf('const deadline = Date.now() + XBZ_RPC_WAIT_MS');
  assert(inicio >= 0, 'laco de espera do xbzGet ausente');
  const fim = fonte.indexOf('if (!payload)', inicio);
  assert(fim > inicio, 'fim do laco de espera ausente');
  return fonte.slice(inicio, fim);
};

Deno.test('xbzGet para quando o pg_net publica a resposta', () => {
  const trecho = trechoDoLaco();
  assertMatch(trecho, /!current\.pending/, 'o laco nao testa `pending` da resposta atual');
  assertMatch(trecho, /payload = current/, 'a resposta publicada nao e guardada');
  assertMatch(trecho, /break/, 'o laco nao termina ao receber a resposta');
});

Deno.test('xbzGet nao zera a resposta ja recebida', () => {
  assertNotMatch(
    trechoDoLaco(),
    /payload = null/,
    'a resposta publicada continua sendo descartada dentro do laco',
  );
  assertNotMatch(
    trechoDoLaco(),
    /if \(!payload\?\.pending\) break/,
    'condicao antiga voltou: sai do laco justamente quando a resposta esta pendente',
  );
});
