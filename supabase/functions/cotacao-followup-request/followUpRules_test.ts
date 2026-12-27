import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dedupePattern, dedupeSinceIso, mensagemFollowUpManual, quoteMarker } from "./followUpRules.ts";
import { dedupePattern as cronPattern, quoteMarker as cronMarker } from "../check-cotacao-followup/cotacaoFollowUp.ts";

Deno.test("marcador manual e identico ao do cron (dedupe casa entre os dois caminhos)", () => {
  assertEquals(quoteMarker("COT-12", "id"), cronMarker("COT-12", "id"));
  assertEquals(dedupePattern("COT-12", "id"), cronPattern("COT-12", "id"));
  assertEquals(quoteMarker(null, "id"), "#id ");
});

Deno.test("janela de dedupe de 24h", () => {
  const agora = new Date("2026-03-10T12:00:00.000Z");
  assertEquals(dedupeSinceIso(agora), "2026-03-09T12:00:00.000Z");
});

Deno.test("mensagem manual delimita o numero", () => {
  assertEquals(
    mensagemFollowUpManual("COT-3", "Caneca"),
    'Follow-up manual: a cotacao #COT-3 do item "Caneca" segue sem resposta. Entre em contato com o fornecedor.',
  );
  assertEquals(mensagemFollowUpManual("COT-3", "   "), 'Follow-up manual: a cotacao #COT-3 do item "item" segue sem resposta. Entre em contato com o fornecedor.');
});
