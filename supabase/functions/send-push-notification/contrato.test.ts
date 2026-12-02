/**
 * QA-021: o corpo de `send-push-notification` entrava sem validacao nenhuma e
 * ia direto para `notifications`. Estes testes exercitam o contrato real
 * (`PushNotificationContract`), nao uma copia.
 *   deno test --allow-net --allow-env --allow-read supabase/functions/send-push-notification/contrato.test.ts
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ContractValidator, PushNotificationContract } from "../_shared/contracts.ts";

const valido = {
  title: "Aprovacao pendente",
  message: "A solicitacao 1023 aguarda sua aprovacao.",
  type: "aprovacao",
  priority: "high",
  action_url: "/aprovacoes",
  user_ids: ["00000000-0000-0000-0000-000000000001"],
};

function checa(payload: unknown) {
  return ContractValidator.validate(PushNotificationContract, payload);
}

Deno.test("021: payload real do chamador interno passa", () => {
  // Exatamente os 9 campos que _shared/notifications.ts:179 envia.
  const r = checa({
    user_ids: ["00000000-0000-0000-0000-000000000001"],
    title: "SLA estourado",
    message: "Pedido 42 passou do prazo.",
    type: "sla_overdue",
    priority: "critical",
    data: { tenant_id: "00000000-0000-0000-0000-0000000000aa" },
    action_url: "/pedidos/42",
    action_label: "Ver pedido",
    skip_in_app: true,
  });
  assertEquals(r.isValid, true, JSON.stringify(r.errors));
});

Deno.test("021: priority fora do enum e recusada (antes entrava na tabela)", () => {
  assertEquals(checa({ ...valido, priority: "urgentissimo" }).isValid, false);
});

Deno.test("021: priority ausente assume medium em vez de gravar undefined", () => {
  const { priority, ...semPriority } = valido;
  const r = checa(semPriority);
  assertEquals(r.isValid, true, JSON.stringify(r.errors));
  assertEquals((r.data as { priority: string }).priority, "medium");
});

Deno.test("021: priority em maiuscula e aceita e normalizada", () => {
  const r = checa({ ...valido, priority: "HIGH" });
  assertEquals(r.isValid, true);
  assertEquals((r.data as { priority: string }).priority, "high");
});

Deno.test("021: title/message/type vazios ou ausentes sao recusados", () => {
  for (const campo of ["title", "message", "type"]) {
    assertEquals(checa({ ...valido, [campo]: "" }).isValid, false, `${campo} vazio`);
    assertEquals(checa({ ...valido, [campo]: "   " }).isValid, false, `${campo} em branco`);
    const sem = { ...valido } as Record<string, unknown>;
    delete sem[campo];
    assertEquals(checa(sem).isValid, false, `${campo} ausente`);
    assertEquals(checa({ ...valido, [campo]: 123 }).isValid, false, `${campo} nao string`);
  }
});

Deno.test("021: action_url para host de fora e recusado (open redirect)", () => {
  for (const mau of [
    "https://evil.example.com/pix",
    "//evil.example.com/x",
    "javascript:alert(1)",
    "aprovacoes",
    "/pedidos/%2e%2e",
  ]) {
    assertEquals(checa({ ...valido, action_url: mau }).isValid, false, mau);
  }
});

Deno.test("021: action_url ausente ou nulo continua valido", () => {
  const { action_url, ...sem } = valido;
  assertEquals(checa(sem).isValid, true);
  assertEquals(checa({ ...valido, action_url: null }).isValid, true);
});

Deno.test("021: user_ids tem de ser uuid, e o teto de 500 e respeitado", () => {
  assertEquals(checa({ ...valido, user_ids: ["nao-e-uuid"] }).isValid, false);
  const muitos = Array.from({ length: 501 }, () => "00000000-0000-0000-0000-000000000001");
  assertEquals(checa({ ...valido, user_ids: muitos }).isValid, false);
  const limite = Array.from({ length: 500 }, () => "00000000-0000-0000-0000-000000000001");
  assertEquals(checa({ ...valido, user_ids: limite }).isValid, true);
});

Deno.test("021: campo desconhecido e erro explicito, nao silencio", () => {
  assertEquals(checa({ ...valido, tenant_id: "00000000-0000-0000-0000-000000000001" }).isValid, false);
});

Deno.test("021: title e message gigantes sao recusados", () => {
  assertEquals(checa({ ...valido, title: "a".repeat(201) }).isValid, false);
  assertEquals(checa({ ...valido, message: "a".repeat(2001) }).isValid, false);
});

Deno.test("021: nao-objeto no corpo e recusado sem estourar", () => {
  for (const mau of [null, 42, "texto", [], true]) {
    assertEquals(checa(mau).isValid, false, JSON.stringify(mau));
  }
});
