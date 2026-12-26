import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { eventoManifestacao, motivoRecusa, podeOperarFiscal, recusadaPelaSefaz } from "./regras.ts";

const CHAVE = "35260112345678000195550010000000011000000010";
const nota = { chave_acesso: CHAVE, status: "pendente" };
const manifestar = { action: "manifest", type: "NFe", documentId: "d1", documento: nota, evento: "ciencia" };

Deno.test("so admin, finance e buyer operam fiscal", () => {
  for (const papel of ["admin", "finance", "buyer"]) assert(podeOperarFiscal([papel]), papel);
  for (const papel of ["coordinator", "viewer", "diretor", "assistente"]) assert(!podeOperarFiscal([papel]), papel);
  assert(!podeOperarFiscal([]));
});

Deno.test("recusa da SEFAZ nao conta como envio", () => {
  for (const s of ["rejected", "Rejeitado", "denied", "denegada", "error", "dispatch_error", "failed"]) {
    assert(recusadaPelaSefaz(s), s);
  }
  for (const s of ["authorized", "processed", "135", undefined]) assert(!recusadaPelaSefaz(s), String(s));
});

Deno.test("manifestacao exige nota da empresa com chave de NF-e", () => {
  assertEquals(motivoRecusa(manifestar), null);
  assertEquals(motivoRecusa({ ...manifestar, documentId: undefined })?.rule, "required");
  assertEquals(motivoRecusa({ ...manifestar, documento: null })?.rule, "not_found");
  assertEquals(motivoRecusa({ ...manifestar, type: "CTe" })?.field, "type");
  assertEquals(motivoRecusa({ ...manifestar, documento: { ...nota, status: "rejeitada" } })?.rule, "rejected");
  for (const chave of [null, "123", CHAVE.slice(0, 20) + "57" + CHAVE.slice(22)]) {
    assertEquals(motivoRecusa({ ...manifestar, documento: { ...nota, chave_acesso: chave } })?.rule, "invalid_key");
  }
});

Deno.test("evento de manifestacao e normalizado e de lista fechada", () => {
  assertEquals(eventoManifestacao(" Ciencia "), "ciencia");
  assertEquals(eventoManifestacao(undefined), "ciencia");
  assertEquals(motivoRecusa({ ...manifestar, evento: "ciencia2" })?.field, "payload.evento");
});

Deno.test("send sem nota passa; com nota de outra empresa nao", () => {
  assertEquals(motivoRecusa({ action: "send", type: "NFe" }), null);
  assertEquals(motivoRecusa({ action: "send", type: "NFe", documentId: "x", documento: null })?.rule, "not_found");
});
