/**
 * Strongly-typed wrappers for Supabase RPC calls (F-034).
 *
 * Each function is typed with the exact parameter and return shapes,
 * eliminating the `unknown` cast that raw `.rpc()` calls produce.
 * Call sites can migrate incrementally by importing from here instead of
 * calling supabase.rpc() directly.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Shared return types
// ---------------------------------------------------------------------------

export interface BudgetAvailability {
  available: boolean;
  budget_id: string | null;
  allocated: number;
  used: number;
  remaining: number;
  currency: string;
}

export interface KpiMetrics {
  total: number;
  total_valor: number;
  pendentes: number;
  aprovados: number;
  reprovados: number;
  em_andamento?: number;
  concluidos?: number;
  cancelados?: number;
  [key: string]: number | string | undefined;
}

export interface ApprovalRule {
  id: string;
  nivel: number;
  approver_id: string;
  tipo: string;
  [key: string]: unknown;
}

export interface EffectiveApprover {
  approver_id: string;
  email: string;
  nome: string | null;
  [key: string]: unknown;
}

export interface AccountLockStatus {
  locked: boolean;
  remaining_attempts: number;
  locked_until: string | null;
}

export interface LoginAttemptResult {
  locked: boolean;
  attempts: number;
  [key: string]: unknown;
}

export interface SlaStatusRow {
  status: string;
  count: number;
  avg_duration_ms: number;
  [key: string]: unknown;
}

export interface CostCenterPerformance {
  cost_center_id: string;
  nome: string;
  total_pedidos: number;
  valor_total: number;
  economia_total: number;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Typed RPC wrappers
// ---------------------------------------------------------------------------

type RpcResult<T> = Promise<{ data: T | null; error: import("@supabase/supabase-js").PostgrestError | null }>;

export function rpcCurrentTenantId(supabase: SupabaseClient): RpcResult<string> {
  return supabase.rpc("current_tenant_id") as unknown as RpcResult<string>;
}

export function rpcGenerateSequentialNumber(
  supabase: SupabaseClient,
  params: { prefix: string; table_name: string },
): RpcResult<string> {
  return supabase.rpc("generate_sequential_number", params) as unknown as RpcResult<string>;
}

/**
 * ATENCAO (corrigido nesta rodada): os seis wrappers abaixo declaravam
 * `p_tenant_id`/`p_period`/`p_start_date`/`p_end_date`, parametros que NENHUMA
 * dessas funcoes tem no banco. Como o `.rpc()` e tipado por cast, o TypeScript
 * nao reclamava: quem aceitasse o convite do cabecalho deste arquivo ("call
 * sites can migrate incrementally") trocaria uma chamada que funciona por uma
 * que o PostgREST recusa em runtime (`PGRST202`, sem candidato para a
 * assinatura). Conferido contra o corpo em producao (snapshot `origin/contexto`,
 * `docs/contexto/supabase/functions/public/`):
 *
 *   check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)
 *   get_solicitacoes_kpis(p_organization_id uuid, p_empresa_ids uuid[])
 *   get_pedidos_kpis(p_organization_id uuid, p_empresa_ids uuid[])
 *   get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[])
 *   get_fornecedores_kpis(p_organization_id uuid, p_empresa_ids uuid[])
 *   get_compras_dashboard_metrics(p_organization_id uuid, p_period text,
 *                                 p_category_id uuid, p_supplier_id uuid,
 *                                 p_empresa_ids uuid[])
 *
 * `p_empresa_ids` chega com a migration `20261201220000` e tem DEFAULT NULL:
 * omitir o campo mantem o comportamento de antes dela.
 */

export function rpcCheckBudgetAvailability(
  supabase: SupabaseClient,
  params: {
    p_cost_center_id: string;
    p_valor: number;
    /** `YYYY-MM-DD`; omitido usa CURRENT_DATE no banco. */
    p_data?: string;
  },
): RpcResult<BudgetAvailability> {
  return supabase.rpc("check_budget_availability", params) as unknown as RpcResult<BudgetAvailability>;
}

export function rpcGetSolicitacoesKpis(
  supabase: SupabaseClient,
  params: { p_organization_id: string; p_empresa_ids?: string[] },
): RpcResult<KpiMetrics> {
  return supabase.rpc("get_solicitacoes_kpis", params) as unknown as RpcResult<KpiMetrics>;
}

export function rpcGetPedidosKpis(
  supabase: SupabaseClient,
  params: { p_organization_id: string; p_empresa_ids?: string[] },
): RpcResult<KpiMetrics> {
  return supabase.rpc("get_pedidos_kpis", params) as unknown as RpcResult<KpiMetrics>;
}

export function rpcGetComprasDashboardMetrics(
  supabase: SupabaseClient,
  params: {
    p_organization_id: string;
    /** '1m' | '3m' | '6m' | '1y'; omitido usa '6m'. */
    p_period?: string;
    p_category_id?: string;
    p_supplier_id?: string;
    p_empresa_ids?: string[];
  },
): RpcResult<KpiMetrics> {
  return supabase.rpc("get_compras_dashboard_metrics", params) as unknown as RpcResult<KpiMetrics>;
}

export function rpcGetFornecedoresKpis(
  supabase: SupabaseClient,
  params: { p_organization_id: string; p_empresa_ids?: string[] },
): RpcResult<KpiMetrics> {
  return supabase.rpc("get_fornecedores_kpis", params) as unknown as RpcResult<KpiMetrics>;
}

export function rpcGetPagamentosKpis(
  supabase: SupabaseClient,
  params: { p_organization_id: string; p_empresa_ids?: string[] },
): RpcResult<KpiMetrics> {
  return supabase.rpc("get_pagamentos_kpis", params) as unknown as RpcResult<KpiMetrics>;
}

export function rpcFindApprovalRule(
  supabase: SupabaseClient,
  params: { p_valor: number; p_categoria_id?: string },
): RpcResult<ApprovalRule> {
  return supabase.rpc("find_approval_rule", params) as unknown as RpcResult<ApprovalRule>;
}

export function rpcGetEffectiveApprover(
  supabase: SupabaseClient,
  params: { p_approver_id: string; p_categoria_id?: string; p_valor?: number },
): RpcResult<EffectiveApprover> {
  return supabase.rpc("get_effective_approver", params) as unknown as RpcResult<EffectiveApprover>;
}

/** Resposta de `check_login_access`: decisao de acesso por IP e por pais. */
export interface LoginAccess {
  allowed: boolean;
  reason: 'ip' | 'pais' | null;
  /** false quando o header de IP nao chegou -- a decisao nao pode barrar nada. */
  ip_conhecido: boolean;
}

export function rpcCheckLoginAccess(
  supabase: SupabaseClient,
  params: { _country_code?: string } = {},
): RpcResult<LoginAccess> {
  return supabase.rpc("check_login_access", params) as unknown as RpcResult<LoginAccess>;
}

export function rpcIsAccountLocked(
  supabase: SupabaseClient,
  params: { _email: string },
): RpcResult<AccountLockStatus> {
  return supabase.rpc("is_account_locked", params) as unknown as RpcResult<AccountLockStatus>;
}

export function rpcRecordFailedLogin(
  supabase: SupabaseClient,
  params: { _email: string; _ip?: string },
): RpcResult<LoginAttemptResult> {
  return supabase.rpc("record_failed_login", params) as unknown as RpcResult<LoginAttemptResult>;
}

export function rpcClearLoginLockout(
  supabase: SupabaseClient,
  params: { _email: string },
): RpcResult<void> {
  return supabase.rpc("clear_login_lockout", params) as unknown as RpcResult<void>;
}

export function rpcLogLoginAttempt(
  supabase: SupabaseClient,
  params: { p_email: string; p_success: boolean; p_ip?: string; p_user_agent?: string },
): RpcResult<void> {
  return supabase.rpc("log_login_attempt", params) as unknown as RpcResult<void>;
}

export function rpcResolveAlert(
  supabase: SupabaseClient,
  params: { alert_id: string; resolved_by?: string },
): RpcResult<void> {
  return supabase.rpc("resolve_alert", params) as unknown as RpcResult<void>;
}

export function rpcCountLegacyStorageUrls(supabase: SupabaseClient): RpcResult<number> {
  return supabase.rpc("count_legacy_storage_urls") as unknown as RpcResult<number>;
}

export function rpcAdminScanRunsSlaStatus(supabase: SupabaseClient): RpcResult<SlaStatusRow[]> {
  return supabase.rpc("admin_scan_runs_sla_status") as unknown as RpcResult<SlaStatusRow[]>;
}

export function rpcGetCostCenterPerformanceReport(
  supabase: SupabaseClient,
  organizationId: string,
): RpcResult<CostCenterPerformance[]> {
  return supabase.rpc("get_cost_center_performance_report", {
    p_organization_id: organizationId,
  }) as unknown as RpcResult<CostCenterPerformance[]>;
}

export function rpcHasRole(
  supabase: SupabaseClient,
  params: { _user_id: string; _role: string },
): RpcResult<boolean> {
  return supabase.rpc("has_role", params) as unknown as RpcResult<boolean>;
}
