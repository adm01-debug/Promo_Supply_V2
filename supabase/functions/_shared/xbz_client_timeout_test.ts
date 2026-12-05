/**
 * Medido em producao 05/12/2026: a XBZ (consultaPedidos, ~3 MB) levou 51s e
 * 50,7s em duas rodadas seguidas, enquanto o transporte desistia em 50s e a
 * sync era marcada como falha ? o watchdog acusava integracao parada com a
 * fornecedora respondendo 200.
 *
 * Guarda o piso da espera: abaixo da medicao, a sync volta a falhar de forma
 * intermitente. A espera precisa caber na wall clock da edge (~150s).  */
import { assert, assertMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const fonte = Deno.readTextFileSync(new URL('./xbz_client.ts', import.meta.url));

Deno.test('espera da resposta XBZ cobre a latencia medida e cabe na wall clock da edge', () => {
  const m = fonte.match(/const XBZ_RPC_WAIT_MS = ([\d_]+);/);
  assert(m, 'constante XBZ_RPC_WAIT_MS ausente');
  const espera = Number(m![1].replace(/_/g, ''));
  assert(espera >= 90_000, `espera ${espera}ms abaixo da latencia medida da XBZ (51s)`);
  assert(espera <= 110_000, `espera ${espera}ms estoura a wall clock da edge`);
});

Deno.test('laco do xbzGet continua lendo a resposta publicada', () => {
  assertMatch(fonte, /!current\.pending/);
  assertMatch(fonte, /payload = current/);
});
