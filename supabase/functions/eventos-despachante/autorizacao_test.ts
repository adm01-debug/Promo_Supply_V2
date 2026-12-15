import { assertEquals, assertNotEquals } from 'jsr:@std/assert@1';
import { criarPortaoDoDespachante } from './autorizacao.ts';

const CHAVE = 'chave-de-servico-do-projeto';
const SEGREDO = 'segredo-do-cron-externo';

const req = (headers: Record<string, string> = {}) =>
  new Request('https://exemplo.test/functions/v1/eventos-despachante', { method: 'POST', headers });

Deno.test('portao: sem segredo configurado nao existe portao', () => {
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: undefined, chaveDeServico: undefined }), null);
  assertEquals(criarPortaoDoDespachante({ segredoDoCron: '  ', chaveDeServico: '' }), null);
});

Deno.test('portao: cron do banco (Bearer da chave de servico) passa e ganha o x-cron-secret', () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  const liberado = portao.autorizar(req({ authorization: `Bearer ${CHAVE}` }));
  assertNotEquals(liberado, null);
  assertEquals(liberado!.headers.get('x-cron-secret'), SEGREDO);
  assertEquals(portao.segredoCron, SEGREDO);
});

Deno.test('portao: cron externo manda x-cron-secret e passa', () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  assertEquals(portao.autorizar(req({ 'x-cron-secret': SEGREDO }))?.headers.get('x-cron-secret'), SEGREDO);
});

Deno.test('portao: sem env de cron, a chave de servico tambem e o segredo do handler', () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: undefined, chaveDeServico: CHAVE })!;
  assertEquals(portao.segredoCron, CHAVE);
  assertEquals(portao.autorizar(req({ authorization: `Bearer ${CHAVE}` }))?.headers.get('x-cron-secret'), CHAVE);
});

Deno.test('portao: sem credencial, credencial errada e segredo errado sao recusados', () => {
  const portao = criarPortaoDoDespachante({ segredoDoCron: SEGREDO, chaveDeServico: CHAVE })!;
  assertEquals(portao.autorizar(req()), null);
  assertEquals(portao.autorizar(req({ authorization: `Bearer outra-chave` })), null);
  assertEquals(portao.autorizar(req({ 'x-cron-secret': 'outro-segredo' })), null);
  assertEquals(portao.autorizar(req({ authorization: `${CHAVE}` })), null);
});