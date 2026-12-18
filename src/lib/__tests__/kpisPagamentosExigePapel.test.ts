import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROLES_FINANCEIRO } from "@/routes/papeisPorRota";

/**
 * get_pagamentos_kpis e SECURITY DEFINER (ignora a RLS de `pagamentos`). A guarda
 * de papel dentro da funcao tem de bater com quem a rota /pagamentos deixa entrar
 * (ROLES_FINANCEIRO) e com as policies de SELECT da tabela. O comportamento foi
 * provado em Postgres 16 (viewer/sem papel -> 42501; os quatro papeis -> numeros);
 * aqui fica preso o texto, para a lista do SQL e a da rota nao divergirem em silencio.
 */
const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207310000_kpis_pagamentos_exige_papel.sql"),
  "utf-8",
);

describe("get_pagamentos_kpis exige papel de leitura de pagamentos", () => {
  it("a guarda de papel cobre exatamente os papeis de ROLES_FINANCEIRO", () => {
    const noSql = [...sql.matchAll(/public\.has_role\(auth\.uid\(\), '(\w+)'::app_role\)/g)]
      .map((m) => m[1])
      .sort();
    expect(noSql).toEqual([...ROLES_FINANCEIRO].sort());
  });

  it("barra com 42501 e nao vira SECURITY INVOKER nem sobrecarga", () => {
    expect(sql).toContain("RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[]");
    expect(sql).not.toContain("DROP FUNCTION");
  });

  it("mantem o GRANT para authenticated e service_role e tem o rollback", () => {
    expect(sql).toContain("TO authenticated, service_role;");
    const revert = readFileSync(
      resolve(process.cwd(), "supabase/rollbacks/20261207310000_revert_kpis_pagamentos_exige_papel.sql"),
      "utf-8",
    );
    expect(revert).toContain("CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(");
    expect(revert).not.toContain("has_role");
  });
});
