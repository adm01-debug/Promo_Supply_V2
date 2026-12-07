import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { autorizarInvocacao } from "./acesso.ts";

const req = new Request("https://x.test/maintain-partitions", { method: "POST" });
const negado = (s: number) => new Response("{}", { status: s });

Deno.test("cron valido passa sem consultar o admin", async () => {
  let consultou = false;
  const r = await autorizarInvocacao(req, {
    verifyCron: () => null,
    guardAdmin: () => { consultou = true; return Promise.resolve({}); },
  });
  assertEquals(r, null);
  assertEquals(consultou, false);
});

Deno.test("sem cron, admin valido passa", async () => {
  const r = await autorizarInvocacao(req, {
    verifyCron: () => negado(401),
    guardAdmin: () => Promise.resolve({}),
  });
  assertEquals(r, null);
});

Deno.test("sem cron e sem ser admin, devolve a recusa do guard (403)", async () => {
  const r = await autorizarInvocacao(req, {
    verifyCron: () => negado(401),
    guardAdmin: () => Promise.resolve({ response: negado(403) }),
  });
  assertEquals(r?.status, 403);
});
