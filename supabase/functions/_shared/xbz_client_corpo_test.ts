/**
 * O corpo da resposta XBZ estourava o statement_timeout do PostgREST quando
 * vinha inteiro no jsonb do `xbz_api_result` (consultaPedidos: 522.261 bytes) e
 * a sync terminava em 504 mesmo com a XBZ respondendo 200.
 *
 * Guarda o contrato: leitura so' em fatias de ate' 256 KB via `xbz_api_body`,
 * gravacao explicita via `xbz_api_cache_put` quando a resposta publicada ainda
 * nao esta no cache, e id do pg_net normalizado antes de ir como `_req_id`.
 */
import { assert, assertMatch, assertNotMatch, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const fonte = Deno.readTextFileSync(new URL('./xbz_client.ts', import.meta.url));

const trecho = (marcador: string, fim: string): string => {
  const inicio = fonte.indexOf(marcador);
  assert(inicio >= 0, `trecho ausente: ${marcador}`);
  const parada = fonte.indexOf(fim, inicio);
  assert(parada > inicio, `fim do trecho ausente: ${fim}`);
  return fonte.slice(inicio, parada);
};

Deno.test('fatia de leitura respeita o teto de 256 KB do xbz_api_body', () => {
  const m = fonte.match(/XBZ_BODY_CHUNK\s*=\s*([\d_]+)/);
  assert(m, 'XBZ_BODY_CHUNK ausente');
  assertEquals(Number(m[1].replace(/_/g, '')), 262_144);
});

Deno.test('downloadBody pagina por offset e usa xbz_api_body', () => {
  const corpo = trecho('async function downloadBody', '\n}\n');
  assertMatch(corpo, /rpc\("xbz_api_body"/, 'o cliente nao chama xbz_api_body');
  assertMatch(corpo, /_from:\s*offset/, 'a fatia nao informa o offset');
  assertMatch(corpo, /offset \+= XBZ_BODY_CHUNK/, 'o laco nao avanca offset');
  assertMatch(corpo, /out \+= data/, 'as fatias nao sao concatenadas');
  assertMatch(corpo, /throw new XbzError\(502/, 'falha de transporte precisa estourar erro');
});

Deno.test('corpo so' + "'" + ' e baixado quando o payload nao traz body', () => {
  assertMatch(
    fonte,
    /payload\.body \?\? \(await downloadBody\(reqId, payload\.length \?\? 0\)\)/,
    'xbzGet nao usa downloadBody como fallback',
  );
});

Deno.test('resposta publicada e ainda fora do cache e gravada pela edge', () => {
  const laco = trecho('while (Date.now() < deadline)', 'if (!payload)');
  assertMatch(laco, /persistBody\(reqId\)/, 'o laco nao grava a resposta no cache');
  assertMatch(laco, /!current\.length/, 'a decisao de gravar ignora o tamanho do corpo');
  // O ramo "publicado e ainda nao gravado" de `xbz_api_result` devolve
  // `status: null, length: 0`. Exigir status aqui matava a gravacao e toda
  // sync terminava em 502 "sem resposta" com a XBZ respondendo 200.
  assertNotMatch(laco, /current\.status != null/, 'a gravacao ignora o ramo publicado-sem-status');
  assertNotMatch(laco, /semCorpoNoCache =[^;]*current\.status/, 'a gravacao volta a exigir status preenchido');
  const put = trecho('async function persistBody', '\n}\n');
  assertMatch(put, /rpc\("xbz_api_cache_put"/, 'persistBody nao chama xbz_api_cache_put');
  assertMatch(put, /res\.data === true/, 'persistBody nao confere o retorno da gravacao');
});

Deno.test('id do pg_net e normalizado antes de virar _req_id', () => {
  assertMatch(fonte, /const reqId = toRequestId\(enq\.data\)/, 'o id nao passa por toRequestId');
  const conv = trecho('export function toRequestId', '\n}\n');
  assertMatch(conv, /typeof value === "string"/, 'nao trata id devolvido como string');
  assertMatch(conv, /Number\(value\.trim\(\)\)/, 'nao converte a string para numero');
});

Deno.test('504 informa o motivo da espera', () => {
  const erro = trecho('if (!payload) {', '\n  }');
  assertMatch(erro, /req \$\{reqId\}/, 'a mensagem nao cita o pedido');
  assertMatch(erro, /ultima falha/, 'a mensagem nao cita a ultima falha do transporte');
});
