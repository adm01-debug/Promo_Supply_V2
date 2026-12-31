// Run: deno test --allow-env --allow-read supabase/functions/check-sla-alerts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregarLimitesSla, faixaDoPrazo, LIMITES_PADRAO, limitesPorEmpresa } from "./limitesSla.ts";

const AGORA = new Date("2026-12-15T12:00:00.000Z");
const COM = "33333333-3333-4333-8333-333333333333";
const SEM = "44444444-4444-4444-8444-444444444444";

const limites = limitesPorEmpresa([{ tenant_id: COM, warning_days: 7, critical_days: 3 }]);

Deno.test("limites: empresa configurada usa o proprio valor e as demais o padrao de 2 dias", () => {
  assertEquals(limites.de(COM), { atencao: 7, critico: 3 });
  assertEquals(limites.de(SEM), LIMITES_PADRAO);
  assertEquals(limites.de(null), LIMITES_PADRAO);
  assertEquals([limites.maiorAtencao, limites.maiorCritico], [7, 3]);
  assertEquals([limitesPorEmpresa([]).maiorAtencao, limitesPorEmpresa([]).maiorCritico], [2, 0]);
});

Deno.test("faixaDoPrazo: padrao mantem o comportamento anterior", () => {
  assertEquals(faixaDoPrazo("2026-12-14", AGORA, LIMITES_PADRAO), "critico");
  assertEquals(faixaDoPrazo("2026-12-15", AGORA, LIMITES_PADRAO), "critico");
  assertEquals(faixaDoPrazo("2026-12-16", AGORA, LIMITES_PADRAO), "atencao");
  assertEquals(faixaDoPrazo("2026-12-17", AGORA, LIMITES_PADRAO), "atencao");
  assertEquals(faixaDoPrazo("2026-12-18", AGORA, LIMITES_PADRAO), null);
});

Deno.test("faixaDoPrazo: valores configurados movem as duas janelas", () => {
  assertEquals(faixaDoPrazo("2026-12-18", AGORA, limites.de(COM)), "critico");
  assertEquals(faixaDoPrazo("2026-12-19", AGORA, limites.de(COM)), "atencao");
  assertEquals(faixaDoPrazo("2026-12-22", AGORA, limites.de(COM)), "atencao");
  assertEquals(faixaDoPrazo("2026-12-23", AGORA, limites.de(COM)), null);
});

Deno.test("carregarLimitesSla: erro de leitura cai no padrao e e registrado", async () => {
  const erros: string[] = [];
  const db = {
    from: () => ({ select: () => Promise.resolve({ data: null, error: { message: "relation does not exist" } }) }),
  };
  const lidos = await carregarLimitesSla(db, { error: (m) => erros.push(m) });
  assertEquals(lidos.de(COM), LIMITES_PADRAO);
  assertEquals(erros.length, 1);
});
