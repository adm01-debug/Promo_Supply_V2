import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  BAN_DURATION_ATIVO,
  BAN_DURATION_DESATIVADO,
  estaAtivo,
  interpretarCorpo,
} from "./acoes.ts";

const AGORA = Date.parse("2026-12-07T12:00:00.000Z");
const FUTURO = new Date(AGORA + 86_400_000).toISOString();
const PASSADO = new Date(AGORA - 86_400_000).toISOString();
const UID = "5f0c1c4e-1b6e-4f5c-9a55-0c1f6f2f9d11";

Deno.test("estaAtivo: sem ban, ban vencido e data ilegivel contam como ativo", () => {
  assertEquals(estaAtivo({ banned_until: null }, AGORA), true);
  assertEquals(estaAtivo(undefined, AGORA), true);
  assertEquals(estaAtivo({ banned_until: PASSADO }, AGORA), true);
  assertEquals(estaAtivo({ banned_until: "lixo" }, AGORA), true);
});

Deno.test("estaAtivo: ban no futuro e desativado", () => {
  assertEquals(estaAtivo({ banned_until: FUTURO }, AGORA), false);
});

Deno.test("interpretarCorpo aceita status e definir_ativo", () => {
  assertEquals(interpretarCorpo({ acao: "status" }), { acao: "status" });
  assertEquals(
    interpretarCorpo({ acao: "definir_ativo", user_id: UID.toUpperCase(), ativo: false }),
    { acao: "definir_ativo", userId: UID, ativo: false },
  );
});

Deno.test("interpretarCorpo recusa corpo, id, flag e acao invalidos", () => {
  assertEquals("erro" in (interpretarCorpo(null) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "apagar" }) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "definir_ativo", user_id: "x", ativo: true }) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "definir_ativo", user_id: UID, ativo: "false" }) as object), true);
});

Deno.test("duracoes de ban: desativar usa ~100 anos, ativar remove o ban", () => {
  assertEquals(BAN_DURATION_DESATIVADO, "876000h");
  assertEquals(BAN_DURATION_ATIVO, "none");
});
