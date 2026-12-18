import { supabase } from '@/integrations/supabase/client';
import { mensagemDeErroDaEdge } from '@/lib/invokeEdge';

export type RlsSeverity = "CRITICAL" | "INFO" | "OK";

export interface RlsPolicyEntry {
  table: string;
  policy: string;
  command: string;
  roles: string[];
  using: string | null;
  check: string | null;
  severity: RlsSeverity;
  access_level: string;
  tenant_filtering: boolean;
}

export interface RlsAuditReport {
  timestamp: string;
  overall_status: "COMPLIANT" | "NON_COMPLIANT";
  total_policies: number;
  critical_findings: number;
  compliance_report: RlsPolicyEntry[];
  remediation_required: string[];
}

export async function fetchRlsAuditReport(): Promise<RlsAuditReport> {
  const { data, error } = await supabase.functions.invoke("run-audit");
  if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao executar a auditoria de RLS."));
  return data as RlsAuditReport;
}

/**
 * Varredura do inventario SECURITY DEFINER. A RPC scan_security_definer_drift()
 * nao tem EXECUTE para authenticated, entao quem a executa e' a edge run-audit
 * com service_role; o corpo explicito evita que a varredura (que GRAVA em
 * health_scan_runs e system_alerts) rode junto com o relatorio de RLS.
 */
export interface SecurityDefinerScanResult {
  scan: "security_definer";
  ran_at: string;
  approved: number;
  added: number;
  removed: number;
  added_list: string[];
  removed_list: string[];
  alert_id: string | null;
  alert_severity: string | null;
}

export async function runSecurityDefinerDriftScan(): Promise<SecurityDefinerScanResult> {
  const { data, error } = await supabase.functions.invoke("run-audit", {
    body: { scan: "security_definer" },
  });
  if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao rodar a varredura de SECURITY DEFINER."));
  return data as SecurityDefinerScanResult;
}
