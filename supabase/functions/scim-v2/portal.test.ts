import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { temVinculoNoPortal } from "./portal.ts";

Deno.test("temVinculoNoPortal: vinculo ativo bloqueia; sem vinculo ou sem tabela, segue", () => {
  assertEquals(temVinculoNoPortal({ data: [{ id: "1" }], error: null }), true);
  assertEquals(temVinculoNoPortal({ data: [], error: null }), false);
  assertEquals(temVinculoNoPortal({ data: null, error: { code: "PGRST205" } }), false);
  assertEquals(temVinculoNoPortal({ data: null, error: { code: "42P01" } }), false);
});

Deno.test("temVinculoNoPortal: outro erro nao vira 'sem vinculo'", () => {
  assertThrows(() => temVinculoNoPortal({ data: null, error: { code: "57014", message: "timeout" } }));
});
