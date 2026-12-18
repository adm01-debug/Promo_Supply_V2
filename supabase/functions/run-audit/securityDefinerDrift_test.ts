import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  inteiro,
  listaDeAssinaturas,
  montarResultadoDrift,
} from "./securityDefinerDrift.ts";

const INICIO = "2026-12-06T04:00:00.000Z";
const AGORA = "2026-12-06T04:00:01.000Z";

Deno.test("inteiro aceita bigint vindo como string e descarta lixo", () => {
  assertEquals(inteiro("85"), 85);
  assertEquals(inteiro(11), 11);
  assertEquals(inteiro("abc"), 0);
  assertEquals(inteiro(null), 0);
  assertEquals(inteiro(undefined), 0);
});

Deno.test("listaDeAssinaturas aceita so array de string", () => {
  assertEquals(listaDeAssinaturas(["public.f(a integer)", "public.g()"]), [
    "public.f(a integer)",
    "public.g()",
  ]);
  assertEquals(listaDeAssinaturas([1, null, "public.h()", ""]), ["public.h()"]);
  assertEquals(listaDeAssinaturas("public.f()"), []);
  assertEquals(listaDeAssinaturas(null), []);
});

Deno.test("sem divergencia nao devolve alerta nem listas", () => {
  const r = montarResultadoDrift({
    retorno: { added: 0, removed: 0 },
    alerta: null,
    aprovadas: 117,
    inicio: INICIO,
    agora: AGORA,
  });
  assertEquals(r.added, 0);
  assertEquals(r.removed, 0);
  assertEquals(r.approved, 117);
  assertEquals(r.alert_id, null);
  assertEquals(r.added_list, []);
  assertEquals(r.removed_list, []);
  assertEquals(r.scan, "security_definer");
});

Deno.test("alerta desta execucao entra com as assinaturas", () => {
  const r = montarResultadoDrift({
    retorno: { added: "2", removed: "1" },
    alerta: {
      id: "alerta-1",
      created_at: "2026-12-06T04:00:00.500Z",
      severity: "high",
      metadata: {
        added: ["public.xbz_test_probe()", "public.test_subselect()"],
        removed: ["public.antiga()"],
      },
    },
    aprovadas: 117,
    inicio: INICIO,
    agora: AGORA,
  });
  assertEquals(r.added, 2);
  assertEquals(r.removed, 1);
  assertEquals(r.alert_id, "alerta-1");
  assertEquals(r.alert_severity, "high");
  assertEquals(r.added_list, ["public.xbz_test_probe()", "public.test_subselect()"]);
  assertEquals(r.removed_list, ["public.antiga()"]);
});

Deno.test("alerta anterior a execucao e ignorado", () => {
  const r = montarResultadoDrift({
    retorno: { added: 0, removed: 0 },
    alerta: {
      id: "alerta-velho",
      created_at: "2026-11-30T10:00:00.000Z",
      severity: "high",
      metadata: { added: ["public.f()"], removed: [] },
    },
    aprovadas: 117,
    inicio: INICIO,
    agora: AGORA,
  });
  assertEquals(r.alert_id, null);
  assertEquals(r.added_list, []);
});

Deno.test("alerta sem data nao e tratado como desta execucao", () => {
  const r = montarResultadoDrift({
    retorno: { added: 1, removed: 0 },
    alerta: { id: "sem-data", created_at: null, severity: "high", metadata: { added: ["public.f()"] } },
    aprovadas: null,
    inicio: INICIO,
    agora: AGORA,
  });
  assertEquals(r.added, 1);
  assertEquals(r.alert_id, null);
  assertEquals(r.added_list, []);
  assertEquals(r.approved, 0);
});

Deno.test("retorno nulo da RPC nao inventa numero", () => {
  const r = montarResultadoDrift({
    retorno: null,
    alerta: null,
    aprovadas: 117,
    inicio: INICIO,
    agora: AGORA,
  });
  assertEquals(r.added, 0);
  assertEquals(r.removed, 0);
  assertEquals(r.ran_at, AGORA);
});
