import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA-014: trava a fiação do recorte por empresa nos seis pontos de KPI.
 *
 * O defeito original era exatamente "o parâmetro existe no banco e ninguém
 * manda": o seletor de empresa recortava as listas e os cartões continuavam
 * somando o grupo inteiro. Um teste de comportamento aqui exigiria subir o
 * AuthProvider e o PostgREST; o que precisa ficar preso é a fiação — se alguém
 * voltar a chamar a RPC sem o recorte, isto reprova.
 */

const ARQUIVOS: Array<{ caminho: string; rpc: string }> = [
  { caminho: "src/hooks/useDashboardKPIs.ts", rpc: "get_compras_dashboard_metrics" },
  { caminho: "src/hooks/useDashboardKPIs.ts", rpc: "get_compras_sla_metrics" },
  { caminho: "src/features/pedidos/hooks/usePedidos.ts", rpc: "get_pedidos_kpis" },
  { caminho: "src/features/solicitacoes/hooks/useSolicitacoes.ts", rpc: "get_solicitacoes_kpis" },
  { caminho: "src/hooks/usePagamentos.ts", rpc: "get_pagamentos_kpis" },
  { caminho: "src/hooks/useFornecedores.ts", rpc: "get_fornecedores_kpis" },
];

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");

describe("QA-014 — KPIs recortam por empresa", () => {
  for (const { caminho, rpc } of ARQUIVOS) {
    it(`${rpc} passa pelo helper de recorte por empresa`, () => {
      const fonte = ler(caminho);
      expect(fonte).toContain(`supabase.rpc('${rpc}'`);
      expect(fonte).toContain("chamarRpcComEmpresas");
      expect(fonte).toContain("empresaIds");
      // Chamada direta sem o helper reintroduz o defeito.
      expect(fonte).not.toMatch(
        new RegExp(`await supabase\\.rpc\\('${rpc}'`),
      );
    });
  }

  it("os quatro hooks de cartao leem o seletor de empresa e o poem na queryKey", () => {
    for (const rel of [
      "src/features/pedidos/hooks/usePedidos.ts",
      "src/features/solicitacoes/hooks/useSolicitacoes.ts",
      "src/hooks/usePagamentos.ts",
      "src/hooks/useFornecedores.ts",
    ]) {
      const fonte = ler(rel);
      expect(fonte, rel).toContain("const { empresaIds, queryKeyPart } = useEmpresaFilter();");
      expect(fonte, rel).toContain("'kpis', user?.id, organizationId, queryKeyPart]");
    }
  });

  it("a migration que cria p_empresa_ids esta versionada e cobre as seis funcoes", () => {
    const sql = ler("supabase/migrations/20261201220000_kpis_recortam_por_empresa.sql");
    for (const { rpc } of ARQUIVOS) {
      expect(sql, rpc).toContain(`public.${rpc}(p_organization_id uuid`);
    }
    expect(sql).toContain("p_empresa_ids uuid[] DEFAULT NULL::uuid[]");
    // DROP explicito: CREATE OR REPLACE com outro numero de parametros criaria
    // sobrecarga e o PostgREST responderia "best candidate function".
    expect(sql).toContain("DROP FUNCTION IF EXISTS public.get_pedidos_kpis(uuid);");
    // O rollback precisa existir para a mesma versao.
    const revert = ler("supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql");
    expect(revert).toContain("DROP FUNCTION IF EXISTS public.get_pedidos_kpis(uuid, uuid[]);");
  });
});
