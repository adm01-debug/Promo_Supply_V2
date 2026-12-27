import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { EdgeLogger } from "../_shared/logger.ts";
import { validateBody, errorResponse } from "../_shared/validation.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { ERPSyncContract } from "../_shared/contracts.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { getIdempotentResponse, recordIdempotentResponse, deriveIdempotencyKey } from "../_shared/idempotency.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger("erp-sync", requestId);

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // M-02: resolve tenant a partir do JWT.
    const { getAuthUser, getTenantId } = await import("../_shared/security.ts");
    const { user, client: authClient } = await getAuthUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // M-05: rate-limit 30 req/min por usuário (sync é operação pesada).
    const rl = await checkRateLimit({
      identifier: user.id,
      endpoint: "erp-sync",
      maxRequests: 30,
      windowSeconds: 60,
    });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

    // M-06: idempotência (webhooks ERP podem reentregar em falha parcial).
    // INT-08: o `source` leva o id do usuario para que a mesma chave de dois
    // chamadores diferentes nunca compartilhe entrada em `webhook_events`.
    const bodyText = await req.text();
    const idempotencyKey = await deriveIdempotencyKey(req, bodyText);
    const idempotencySource = `erp-sync:${user.id}`;
    const cached = await getIdempotentResponse(idempotencySource, idempotencyKey);
    if (cached) {
      logger.info("Idempotent replay", { key: idempotencyKey });
      return cached.response(cors);
    }

    // Reconstrói request para validateBody (que consome req.json()).
    const reqForValidation = new Request(req.url, { method: req.method, headers: req.headers, body: bodyText });
    const data = await validateBody(reqForValidation, ERPSyncContract, logger);
    const { action, connectionId, entity } = data;
    const tenantId = await getTenantId(authClient, user, (data as any).tenantId);

    logger.info(`Iniciando sincronização ERP`, { action, entity, connectionId, tenantId });

    const { data: connection, error: connError } = await supabaseClient
      .from("erp_connections")
      .select("*")
      .eq("id", connectionId)
      .eq("tenant_id", tenantId)
      .single();

    if (connError || !connection) {
      logger.error("Conexão ERP não encontrada ou inválida", { connectionId, tenantId });
      throw new Error("Validation error: Invalid or unauthorized ERP connection");
    }

    const startTime = Date.now();
    // Integracao real via conector REST/JSON generico (_shared/erp_connector.ts).
    // A conexao declara, em `settings`, o endpoint de cada entidade e o
    // mapeamento de campos; sem isso a sync falha de forma explicita em vez de
    // reportar sucesso falso.
    const { fetchEntity, ErpConfigError } = await import("../_shared/erp_connector.ts");

    let syncStatus: "success" | "failed" = "success";
    let errorMsg: string | null = null;
    let imported = 0;
    let rows: Array<Record<string, unknown>> = [];

    try {
      const result = await fetchEntity(
        connection as unknown as Parameters<typeof fetchEntity>[0],
        entity,
        action as "pull" | "push",
        AbortSignal.timeout(25_000),
      );
      rows = result.rows;
      imported = result.total;
    } catch (err) {
      syncStatus = "failed";
      errorMsg = err instanceof ErpConfigError
        ? `configuracao incompleta: ${(err as Error).message}`
        : (err as Error).message;
    }

    const { error: logError } = await supabaseClient.from("erp_sync_log").insert({
      tenant_id: tenantId,
      connection_id: connectionId,
      entity: entity,
      direction: action === "pull" ? "inbound" : "outbound",
      status: syncStatus,
      error_message: errorMsg,
      response_payload: syncStatus === "success" ? { imported, sample: rows.slice(0, 20) } : null,
      duration_ms: Date.now() - startTime,
    });

    if (logError) {
      logger.error("Erro ao gravar log de sincronizacao", { logError });
    }

    if (syncStatus === "success" && imported > 0) {
      await supabaseClient
        .from("erp_connections")
        .update({ last_sync_at: new Date().toISOString() })
        .eq("id", connectionId)
        .eq("tenant_id", tenantId);
    }

    const httpStatus = syncStatus === "success" ? 200 : 422;
    const responsePayload = {
      status: syncStatus,
      message: syncStatus === "success"
        ? `${imported} registro(s) de ${entity} lidos do ERP, não importados`
        : errorMsg,
      imported,
      entity,
      requestId,
      timestamp: new Date().toISOString(),
    };
    await recordIdempotentResponse(idempotencySource, idempotencyKey, responsePayload);

    logger[syncStatus === "success" ? "info" : "warn"]("ERP sync concluida", {
      entity,
      imported,
      duration: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify(responsePayload),
      { status: httpStatus, headers: { ...cors, "Content-Type": "application/json", "x-request-id": requestId } }
    );

  } catch (error) {
    return errorResponse(error, logger, cors);
  }
});