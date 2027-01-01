/**
 * xbz-sync-pedidos - sincroniza pedidos da XBZ e detecta pagamento.
 *
 * Executado por pg_cron (30/30 min) e tambem sob demanda por admins.
 * Detecta a transicao PENDENTE -> PAGO (`pago` boolean, fallback
 * `idLoteDebitoStatus` 0 -> 2/3) e grava historico.
 *
 * O alerta de "pago sem debito efetivado" NAO nasce do gate de transicao:
 * a regra e' de estado e vive no banco (`registrar_alerta_pagamento_xbz`,
 * exposta por `scan_pagamento_xbz_pendente`), idempotente por (tenant,
 * pedido). Assim o pedido que entra no espelho ja' pago tambem aparece no
 * painel (severidade `high`; o alert-dispatcher so' despacha HIGH/CRITICAL).
 * Mapeamento dos 80 campos: `_shared/xbz_pedido_map.ts`.
 */
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { authenticate, requireRole, serviceClient } from "../_shared/xbz_auth.ts";
import { XbzError } from "../_shared/xbz_client.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";
import { syncTenant, type SyncSummary } from "./sync.ts";

/**
 * Nome do batimento em `public.cron_heartbeats`. E o jobname do pg_cron
 * (job 112 `xbz-sync-pedidos-30min`), NAO o nome desta edge: `cron_watchdog()`
 * casa por `j.jobname = h.job_name OR j.command ILIKE ...` e o comando do job
 * (`_invoke_xbz_sync`) nao contem nenhum dos dois nomes.
 */
const JOB_CRON = "xbz-sync-pedidos-30min";

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const logger = new EdgeLogger("xbz-sync-pedidos", requestId);
  const headers = buildResponseHeaders(cors);

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Método não permitido", requestId }), {
      status: 405,
      headers: { ...headers, Allow: "POST, OPTIONS" },
    });
  }

  const admin = serviceClient();

  // Autenticação do cron: a chave vive no Vault do banco (secret `xbz_cron_key`)
  // e é validada por `verify_xbz_cron_key`, que só compara digests — nunca devolve o valor.
  const cronKey = req.headers.get("x-cron-key");
  let isCron = false;
  if (cronKey) {
    const { data, error } = await admin.rpc("verify_xbz_cron_key", { _key: cronKey });
    if (error) logger.warn("falha ao validar chave de cron", { message: error.message });
    isCron = data === true;
    if (!isCron) {
      logger.warn("tentativa de invocação de cron com chave inválida");
      return new Response(JSON.stringify({ error: "Unauthorized", requestId }), {
        status: 401,
        headers,
      });
    }
  }

  try {
    let tenantIds: string[] = [];

    if (isCron) {

      const { data } = await admin
        .from("xbz_credentials")
        .select("tenant_id")
        .eq("is_active", true)
        .is("deleted_at", null);
      tenantIds = (data ?? []).map((r) => r.tenant_id as string);
    } else {
      const caller = await authenticate(req, admin);
      requireRole(caller, ["admin", "coordinator"]);
      tenantIds = [caller.tenantId];
    }

    const results: SyncSummary[] = [];
    for (const tenantId of tenantIds) {
      try {
        results.push(await syncTenant(admin, tenantId, logger));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro desconhecido";
        logger.warn("sync XBZ falhou para tenant", { tenantId, message });
        results.push({ tenantId, fetched: 0, upserted: 0, pagamentosDetectados: [], error: message });
      }
    }

    // So a rodada do cron escreve o batimento: chamada de usuario nao pode
    // fazer o vigia achar que o job das 30 min rodou.
    if (isCron) {
      const falhas = results.filter((r) => r.error).map((r) => `${r.tenantId}: ${r.error}`);
      await recordCronHeartbeat(admin, JOB_CRON, falhas.length ? falhas.join("; ") : undefined);
    }

    return new Response(JSON.stringify({ results, requestId }), { headers });
  } catch (err) {
    const status = err instanceof XbzError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    logger.error("xbz-sync-pedidos falhou", { message });
    if (isCron) await recordCronHeartbeat(admin, JOB_CRON, message);
    return new Response(JSON.stringify({ error: message, requestId }), { status, headers });
  }
});
