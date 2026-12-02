/**
 * Regressão: tenant_isolation_<tabela> precisa ser RESTRICTIVE nas tabelas com regra por papel/dono.
 *
 * Como PERMISSIVE, o Postgres junta a policy de tenant com as de papel por OR, e qualquer logado do
 * tenant (mesmo sem papel em user_roles) lia e escrevia fornecedores, contratos, cotações etc.
 * Migration: supabase/migrations/20261112170347_rls_tenant_isolation_restrictive.sql.
 *
 * O teste lê as migrations e exige que a ÚLTIMA definição de cada policy listada seja AS RESTRICTIVE,
 * para que uma migration futura não volte a recriá-la como permissiva sem alguém perceber.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const MIGRATIONS_DIR = resolve(process.cwd(), "supabase/migrations");

// As 12 tabelas de ARQUIVO de auditoria/telemetria (audit_logs_2026xx,
// telemetry_logs_2026xx e as *_legacy_20260712) sairam desta lista em 02/12/2026: a
// migration 20261128231000_remove_tabelas_orfas_de_particionamento APAGOU todas elas
// (eram orfas, de 0 a 560 linhas), e medido em producao na mesma data nenhuma existe.
// Exigir policy RESTRICTIVE para tabela que nao existe e cobrar codigo morto -- e era
// justamente a lista fixa de nomes de mes que travava o replay do historico
// (ver o cabecalho de 20261128180000_rls_logs_arquivo_tenant.sql).
// `telemetry_logs` CONTINUA na lista: e tabela permanente, existe, e a policy dela segue
// declarada LITERALMENTE naquela migration para este guard poder ler.
const TABELAS_RESTRICTIVE = [
  "active_sessions",
  "approval_delegations",
  "approval_hierarchy",
  "approval_history",
  "approval_rules",
  "approval_workflows",
  "auction_bids",
  "audit_logs",
  "budget_transactions",
  "categorias",
  "category_strategies",
  "contact_notes",
  "contract_documents",
  "contract_history",
  "contract_items",
  "contract_penalties",
  "contracts",
  "cotacoes",
  "creditos_fornecedor",
  "department_budgets",
  "devolucao_itens",
  "devolucoes",
  "erp_sync_log",
  "fiscal_documents",
  "fiscal_events",
  "fornecedor_categorias",
  "fornecedores",
  "licitacao_lances",
  "licitacao_propostas",
  "licitacoes",
  "notifications",
  "order_contracts",
  "pagamentos",
  "payment_history",
  "pedido_itens",
  "pedidos",
  "penalty_escalation_config",
  "punchout_sessions",
  "receiving_checklists",
  "savings_tracker",
  "scim_provisioning_log",
  "sourcing_awards",
  "sourcing_event_criteria",
  "sourcing_event_lots",
  "sourcing_event_questions",
  "sourcing_events",
  "sourcing_invitations",
  "sourcing_pipeline",
  "sourcing_projects",
  "sourcing_response_answers",
  "sourcing_response_items",
  "sourcing_responses",
  "spend_forecasts",
  "sso_configurations",
  "supplier_bonifications",
  "supplier_documents",
  "supplier_qualification_scores",
    "telemetry_logs",
  "workflow_approvals",
  "workflow_audit_log",
  "workflow_edges",
  "workflow_instances",
  "workflow_logs",
  "workflow_nodes",
  "workflow_sod_rules",
  "workflow_tasks",
  "workflow_templates",
] as const;

const migrations = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => ({ nome: f, sql: readFileSync(join(MIGRATIONS_DIR, f), "utf8") }));

function ultimaDefinicao(tabela: string): { arquivo: string; stmt: string } | null {
  const re = new RegExp(
    `create\\s+policy\\s+"?tenant_isolation_${tabela}"?\\s+on\\s+(?:public\\.)?"?${tabela}"?\\b[^;]*;`,
    "gi",
  );
  let ultima: { arquivo: string; stmt: string } | null = null;
  for (const m of migrations) {
    for (const achado of m.sql.matchAll(re)) ultima = { arquivo: m.nome, stmt: achado[0] };
  }
  return ultima;
}

describe("RLS · tenant_isolation_* é RESTRICTIVE (papel não pode ser furado por OR)", () => {
  it.each(TABELAS_RESTRICTIVE)("tenant_isolation_%s: última definição é AS RESTRICTIVE", (tabela) => {
    const def = ultimaDefinicao(tabela);
    expect(def, `nenhuma migration cria tenant_isolation_${tabela}`).not.toBeNull();
    expect(def!.stmt, `${def!.arquivo} recria tenant_isolation_${tabela} sem AS RESTRICTIVE`).toMatch(
      /\bas\s+restrictive\b/i,
    );
    expect(def!.stmt).toMatch(/tenant_in_my_group\(tenant_id\)[\s\S]*with\s+check\s*\(\s*public\.tenant_in_my_group\(tenant_id\)/i);
  });
});
