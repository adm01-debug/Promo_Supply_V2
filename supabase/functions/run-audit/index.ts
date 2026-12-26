import { requireAdmin, buildCorsHeaders } from "../_shared/security.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { RunAuditContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "run-audit", version: "v1" };
import { buildResponseHeaders } from "../_shared/http.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { montarResultadoDrift } from "./securityDefinerDrift.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  // A-02: guarda dupla (JWT + role admin)
  const guard = await requireAdmin(req);
  if (guard.response) return guard.response;

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Acao opcional: varredura do inventario SECURITY DEFINER. Fica atras de um
    // corpo explicito porque ela ESCREVE (health_scan_runs e, havendo
    // divergencia, system_alerts) -- o relatorio de RLS abaixo roda a cada
    // abertura da tela e nao pode gravar nada. Invoke sem corpo cai no
    // relatorio de sempre, que e' o contrato que o painel de RLS ja consome.
    let acao: { scan?: string } = {};
    let bruto: unknown = null;
    let temCorpo = false;
    try {
      bruto = await req.json();
      temCorpo = true;
    } catch {
      // Corpo ausente ou nao-JSON segue caindo no relatorio de leitura: e o que
      // o painel de RLS consome com `invoke` sem corpo.
      temCorpo = false;
    }
    if (temCorpo) {
      // So valida quando ha corpo: `scan` com valor desconhecido era ignorado em
      // silencio e o chamador recebia o relatorio de RLS como se a varredura
      // tivesse rodado.
      acao = analisarContrato(RunAuditContract, bruto, CONTRATO) as { scan?: string };
    }

    if (acao?.scan === "security_definer") {
      const inicio = new Date().toISOString();
      const { data: retorno, error: driftError } = await supabaseAdmin.rpc(
        "scan_security_definer_drift",
      );
      if (driftError) throw driftError;

      const { data: alerta } = await supabaseAdmin
        .from("system_alerts")
        .select("id, created_at, severity, metadata")
        .eq("alert_type", "security_definer_drift")
        .gte("created_at", inicio)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { count: aprovadas } = await supabaseAdmin
        .from("security_definer_baseline")
        .select("id", { count: "exact", head: true });

      const resultado = montarResultadoDrift({
        retorno: retorno as { added?: number; removed?: number } | null,
        alerta,
        aprovadas: aprovadas ?? null,
        inicio,
        agora: new Date().toISOString(),
      });

      return new Response(JSON.stringify(resultado, null, 2), {
        headers: buildResponseHeaders(cors),
        status: 200,
      });
    }

    // 1. Audit RLS Policies for insecure patterns
    // Etapa 150: exec_sql(text) foi removida (SQL arbitrario em SECURITY DEFINER).
    // audit_rls_policies() devolve as mesmas colunas com conjunto fixo, sem aceitar SQL.
    const { data: pgPolicies, error: pgError } = await supabaseAdmin.rpc('audit_rls_policies');

    if (pgError) throw pgError;

    const allowedMasterTables = [
      'currencies', 
      'exchange_rates', 
      'unspsc_codes', 
      'dependency_health', 
      'dependency_health_history',
      'countries',
      'states',
      'cities'
    ];

    const reportEntries = pgPolicies.map((p: any) => {
      const isVulnerable = 
        (p.using_expression === 'true') || 
        (p.check_expression === 'true') ||
        (p.using_expression?.includes('true') && !p.using_expression?.includes('tenant_id')) ||
        (p.check_expression?.includes('true') && !p.check_expression?.includes('tenant_id'));
      
      const isExempt = allowedMasterTables.includes(p.tablename);
      const severity = (isVulnerable && !isExempt) ? "CRITICAL" : (isVulnerable ? "INFO" : "OK");
      
      let accessLevel = "Strict Isolation";
      if (isVulnerable) accessLevel = "Public/Global Access";
      if (p.using_expression?.includes('auth.uid()')) accessLevel = "User Isolation";
      if (p.using_expression?.includes('tenant_id')) accessLevel = "Tenant Isolation";

      return {
        table: p.tablename,
        policy: p.policyname,
        command: p.cmd,
        roles: p.roles,
        using: p.using_expression,
        check: p.check_expression,
        severity,
        access_level: accessLevel,
        tenant_filtering: p.using_expression?.includes('tenant_id') || p.check_expression?.includes('tenant_id')
      };
    });

    const criticalIssues = reportEntries.filter((e: { severity: string }) => e.severity === "CRITICAL");

    const complianceSummary = {
      timestamp: new Date().toISOString(),
      overall_status: criticalIssues.length === 0 ? "COMPLIANT" : "NON_COMPLIANT",
      total_policies: pgPolicies.length,
      critical_findings: criticalIssues.length,
      compliance_report: reportEntries,
      remediation_required: criticalIssues.map((i: { table: string; policy: string }) => `${i.table}: ${i.policy}`)
    };

    return new Response(JSON.stringify(complianceSummary, null, 2), {
      headers: buildResponseHeaders(cors),
      // Always 200: the front-end consumes the JSON body as the report.
      // overall_status inside the payload carries the compliance verdict.
      status: 200,
    });
  } catch (error) {
    // `error.message` cru pode trazer SQL, nome de tabela e host interno: o detalhe
    // fica no log do servidor e o cliente recebe so o que consegue agir (CodeQL #29).
    console.error("[run-audit] falha:", error instanceof Error ? error.message : String(error));
    return new Response(JSON.stringify({ error: "Auditoria falhou; detalhe no log do servidor." }), {
      headers: buildResponseHeaders(cors),
      status: 500,
    });
  }
});

