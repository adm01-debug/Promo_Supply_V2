import { verifyCronSecret, buildCorsHeaders } from "../_shared/security.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { EdgeLogger } from "../_shared/logger.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";
import { insertNotification } from "../_shared/notifications.ts";

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }
  const cronDenied = verifyCronSecret(req);
  if (cronDenied) return cronDenied;

  // MED-C10: declare logger BEFORE the try so the catch can use it without
  // hitting a TDZ ReferenceError that would mask the real failure.
  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  let logger: EdgeLogger | undefined;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    logger = new EdgeLogger('weekly-report', requestId);

    logger.info("Generating weekly procurement report...");

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const weekAgoDate = weekAgo.split("T")[0];

    // Gather weekly stats
    const [solRes, pedRes, pagRes, cotRes] = await Promise.all([
      supabase.from("solicitacoes").select("id, status, valor_estimado").gte("created_at", weekAgo),
      supabase.from("pedidos").select("id, status, valor_total").gte("created_at", weekAgo),
      supabase.from("pagamentos").select("id, status, valor, valor_pago").gte("created_at", weekAgo),
      supabase.from("cotacoes").select("id, status, valor_total").gte("created_at", weekAgo),
    ]);

    const solicitacoes = solRes.data || [];
    const pedidos = pedRes.data || [];
    const pagamentos = pagRes.data || [];
    const cotacoes = cotRes.data || [];

    const totalSolicitacoes = solicitacoes.length;
    const totalPedidos = pedidos.length;
    const totalCotacoes = cotacoes.length;
    const volumeCompras = pedidos.reduce((sum, p) => sum + (Number(p.valor_total) || 0), 0);
    const pagamentosRealizados = pagamentos.filter((p) => p.status === "pago").length;
    const pagamentosAtrasados = pagamentos.filter((p) => p.status === "atrasado").length;
    const pedidosEntregues = pedidos.filter((p) => p.status === "entregue").length;
    const cotacoesAprovadas = cotacoes.filter((c) => c.status === "aprovada").length;

    const formatCurrency = (v: number) =>
      `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

    const reportMessage = [
      `📊 *Relatório Semanal de Compras* (${weekAgoDate} a ${now.toISOString().split("T")[0]})`,
      "",
      `📝 Solicitações criadas: ${totalSolicitacoes}`,
      `📋 Cotações recebidas: ${totalCotacoes} (${cotacoesAprovadas} aprovadas)`,
      `📦 Pedidos emitidos: ${totalPedidos} (${pedidosEntregues} entregues)`,
      `💰 Volume de compras: ${formatCurrency(volumeCompras)}`,
      `💳 Pagamentos: ${pagamentosRealizados} realizados, ${pagamentosAtrasados} atrasados`,
    ].join("\n");

    // Send to all admin/coordinator users
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("role", ["admin", "coordinator"]);

    let notificationsSent = 0;

    for (const { user_id } of adminRoles || []) {
      const { ok } = await insertNotification(supabase, {
        user_id,
        title: "Relatório Semanal de Compras",
        message: reportMessage,
        type: "weekly_report",
        priority: "normal",
      });
      if (ok) notificationsSent++;
    }

    logger.info(`Weekly report sent to users`, { notificationsSent });

    await recordCronHeartbeat(supabase as any, "weekly-report");
    return new Response(
      JSON.stringify({
        report: {
          totalSolicitacoes,
          totalPedidos,
          totalCotacoes,
          volumeCompras,
          pagamentosRealizados,
          pagamentosAtrasados,
          pedidosEntregues,
          cotacoesAprovadas,
        },
        notificationsSent,
      }),
      { headers: { ...cors, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    if (typeof logger !== 'undefined') {
      logger.error("Error in weekly-report", { error: msg });
    } else {
      console.error("Error in weekly-report:", error);
    }
    const supabaseForHb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await recordCronHeartbeat(supabaseForHb as any, "weekly-report", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
