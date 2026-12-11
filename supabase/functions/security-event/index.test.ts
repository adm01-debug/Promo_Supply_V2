// Testes das regras puras de security-event. Sem rede e sem servidor: importa
// `eventos.ts`, nunca `index.ts` (que chama Deno.serve e deixaria o listener
// aberto, fazendo o `deno test` nunca terminar).
//
// Run with: deno test supabase/functions/security-event
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { EVENTOS_PERMITIDOS, ipDoHeader, validarEvento } from "./eventos.ts";

Deno.test("aceita os tipos da lista, com e sem origem", () => {
  for (const tipo of EVENTOS_PERMITIDOS) {
    assertEquals(validarEvento({ event_type: tipo }), { tipo, origem: null });
  }
  assertEquals(
    validarEvento({ event_type: "logout", origem: "idle-timeout" }),
    { tipo: "logout", origem: "idle-timeout" },
  );
});

Deno.test("recusa tipo fora da lista — nao deixa o cliente escolher o que auditar", () => {
  const r = validarEvento({ event_type: "permission_change" });
  assertEquals("error" in r, true);
});

Deno.test("recusa corpo que nao e objeto ou nao traz event_type", () => {
  for (const corpo of [null, undefined, "login", 42, ["login"], {}]) {
    const r = validarEvento(corpo);
    assertEquals("error" in r, true);
  }
});

Deno.test("recusa origem fora do formato fechado", () => {
  for (const origem of ["com acento", "MAIUSCULO", "a".repeat(65), "quebra\\nlinha", 7]) {
    const r = validarEvento({ event_type: "login", origem });
    assertEquals("error" in r, true);
  }
});

Deno.test("ipDoHeader usa o primeiro IP da cadeia e corta o resto", () => {
  const h = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1, 172.16.0.9" });
  assertEquals(ipDoHeader(h), "203.0.113.7");
  assertEquals(ipDoHeader(new Headers({ "x-real-ip": "198.51.100.4" })), "198.51.100.4");
  assertEquals(ipDoHeader(new Headers()), null);
});
