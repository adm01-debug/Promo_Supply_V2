/**
 * Guarda de regressao do teto de espera da XBZ.
 *
 * A `consultaPedidos` (~3 MB de JSON) levou 51,0s e 50,7s em duas rodadas
 * seguidas em 05/12/2026 (net._http_response 140143/140105 com a edge
 * respondendo "XBZ sem resposta em 50s" na rodada seguinte). Baixar a espera
 * de volta para 50s faz a sync ser dada como falha com a XBZ respondendo 200:
 * o heartbeat nunca renova e o `xbz_sync_stalled` fica aberto para sempre.
 *
 * Se este teste falhar, confira a latencia real medida em producao antes de
 * mexer no numero.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const SRC_PATH = new URL("./xbz_client.ts", import.meta.url);

Deno.test("teto de espera da XBZ cabe na latencia medida (51s)", async () => {
  const src = await Deno.readTextFile(SRC_PATH);
  const m = src.match(/const XBZ_RPC_WAIT_MS = ([\d_]+);/);
  assertEquals(m !== null, true, "XBZ_RPC_WAIT_MS nao encontrado em xbz_client.ts");
  const waitMs = Number(m![1].replaceAll("_", ""));
  assertEquals(
    waitMs >= 100_000,
    true,
    `XBZ_RPC_WAIT_MS=${waitMs}ms volta a desistir antes dos ~51s medidos da consultaPedidos`,
  );
});

Deno.test("teto de espera continua cabendo na wall clock da edge", async () => {
  const src = await Deno.readTextFile(SRC_PATH);
  const m = src.match(/const XBZ_RPC_WAIT_MS = ([\d_]+);/);
  const waitMs = Number(m![1].replaceAll("_", ""));
  assertEquals(waitMs <= 140_000, true, `XBZ_RPC_WAIT_MS=${waitMs}ms passa da wall clock de 150s`);
});
