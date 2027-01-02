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
import { authenticate, loadCredentials, requireRole, serviceClient } from "../_shared/xbz_auth.ts";
import { XbzError, xbzConsultaPedidos } from "../_shared/xbz_client.ts";
import { normalizePedidos } from "../_shared/xbz_pedido_map.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";

/**
 * Nome do batimento em `public.cron_heartbeats`. E o jobname do pg_cron
 * (job 112 `xbz-sync-pedidos-30min`), NAO o nome desta edge: `cron_watchdog()`
 * casa por `j.jobname = h.job_name OR j.command ILIKE ...` e o comando do job
 * (`_invoke_xbz_sync`) nao contem nenhum dos dois nomes.
 */
const JOB_CRON = "xbz-sync-pedidos-30min";

/**
 * Orcamento de uma rodada do cron da sync XBZ.
 *
 * A consulta de pedidos leva ~53s; o teto de cada chamada XBZ e' 100s. Com
 * mais de uma chamada, ou com perda da resposta do gateway, a rodada passava
 * do tempo de execucao da edge e morria sem gravar o batimento nem os pedidos
 * ja baixados. Em 01/01/2027 a resposta 200 chegava 8s antes do teto de 100s,
 * mas o heartbeat terminava em error com "XBZ sem resposta em 100s (req
 * 214315)". Com este teto a rodada fecha dentro do tempo, com o que baixou.
 *
 * O cliente XBZ (`_shared/xbz_client.ts`) consulta `globalThis.__xbzRodadaXbz`
 * a cada volta do polling e para quando `esgotou()` e' verdadeiro. O chamador
 * precisa chamar `tick()` antes de cada passo (ou usar o laco abaixo), porque
 * a promessa em espera nao e' interrompida sozinha; tick() pode ser
 * chamado pelo chamador a qualquer passo.
 */
const XBZ_SYNC_RODADA_MS = 135_000;

function criarRodada(limiteMs = XBZ_SYNC_RODADA_MS) {
  const inicio = Date.now();
  const estado = {
    esgotou: () => Date.now() - inicio >= limiteMs,
    tick: () => estado.esgotou(),
  };
  (globalThis as Record<string, unknown>).__xbzRodadaXbz = estado;
  return estado;
}

function fecharRodada() {
  delete (globalThis as Record<string, unknown>).__xbzRodadaXbz;
}

interface SyncSummary {
  tenantId: string;
  fetched: number;
  upserted: number;
  pagamentosDetectados: string[];
  error?: string;
}

/**
 * Marca o espelho como sincronizado agora sem reescrever pedido nenhum.
 * `last_synced_at` e o heartbeat lido pelo `xbz_sync_watchdog`.
 *
 * O UPDATE em `xbz_pedidos` atinge zero linhas quando a conta nunca espelhou
 * pedido. Por isso o heartbeat tambem vai para `tenants.xbz_last_sync_at`, e o
 * watchdog le o maior dos dois.
 */
async function touchSyncedAt(
  admin: ReturnType<typeof serviceClient>,
  tenantId: string,
  logger: EdgeLogger,
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await admin
    .from("xbz_pedidos")
    .update({ last_synced_at: now })
    .eq("tenant_id", tenantId);
  if (error) logger.warn("falha ao registrar heartbeat da sync XBZ", { tenantId, message: error.message });

  const { error: tenantError } = await admin
    .from("tenants")
    .update({ xbz_last_sync_at: now })
    .eq("id", tenantId);
  if (tenantError) {
    logger.warn("falha ao registrar heartbeat do tenant na sync XBZ", {
      tenantId,
      message: tenantError.message,
    });
  }
}

/**
 * Conta que nunca espelhou pedido nenhum: o `UPDATE ... WHERE tenant_id` do
 * heartbeat acerta zero linhas e o watchdog segue acusando falha eterna mesmo
 * com a API respondendo. Grava um marcador em `tenants.xbz_last_sync_at`, que o
 * watchdog aceita como heartbeat e só e' limpo quando pedidos reais chegam.
 */
async function touchTenantHeartbeat(
  admin: ReturnType<typeof serviceClient>,
  tenantId: string,
  logger: EdgeLogger,
): Promise<void> {
  const { error } = await admin
    .from("tenants")
    .update({ xbz_last_sync_at: new Date().toISOString() })
    .eq("id", tenantId);
  if (error) logger.warn("falha ao registrar heartbeat do tenant na sync XBZ", { tenantId, message: error.message });
}

async function syncTenant(
  admin: ReturnType<typeof serviceClient>,
  tenantId: string,
  logger: EdgeLogger,
): Promise<SyncSummary> {
  const summary: SyncSummary = { tenantId, fetched: 0, upserted: 0, pagamentosDetectados: [] };

  const creds = await loadCredentials(admin, tenantId);
  // O login da XBZ (se houver) tambem gasta o orcamento da rodada: se ele
  // estourar aqui, a consulta nem e' enfileirada (pedido enfileirado depois do
  // teto nunca teria a resposta lida).
  const rodada = (globalThis as Record<string, unknown>).__xbzRodadaXbz as
    | { esgotou?: () => boolean }
    | undefined;
  if (rodada?.esgotou?.() === true) {
    throw new XbzError(504, "Orcamento da rodada XBZ esgotado antes da consulta de pedidos");
  }
  const { data: pedidos } = await xbzConsultaPedidos(creds.portal, {
    idPeriodoSelecionado: 1,
    idStatusFinanceiroSelecionado: 0,
    idMostraEntregues: 1,
  });

  const rows = normalizePedidos(tenantId, pedidos);
  summary.fetched = Array.isArray(pedidos) ? pedidos.length : 0;
  if (rows.length === 0) {
    // Sincronizou e nao veio pedido novo: o dado espelhado continua novo.
    // Sem isso o `xbz_sync_watchdog` (max(last_synced_at) > 2h) acusa sync parada
    // numa conta sem movimento, e o alerta nunca sara sozinho.
    await touchSyncedAt(admin, tenantId, logger);
    if (summary.fetched === 0) await touchTenantHeartbeat(admin, tenantId, logger);
    // A API devolveu pedido e nenhum foi aproveitado: e' defeito do espelho, nao
    // falta de movimento — o alerta precisa continuar aberto.
    return summary;
  }
  // Estado anterior para detectar transições.
  const { data: previous } = await admin
    .from("xbz_pedidos")
    .select("pedido_numero, id_lote_debito_status, status_logistico, pago")
    .eq("tenant_id", tenantId);

  const prevMap = new Map<string, { id_lote_debito_status: number | null; status_logistico: string | null; pago: boolean }>();
  for (const p of previous ?? []) {
    prevMap.set(p.pedido_numero as string, {
      id_lote_debito_status: p.id_lote_debito_status as number | null,
      status_logistico: p.status_logistico as string | null,
      pago: p.pago === true,
    });
  }

  const history: Array<Record<string, unknown>> = [];

  for (const row of rows) {
    const prev = prevMap.get(row.pedido_numero);
    if (!prev) continue;

    if (prev.id_lote_debito_status !== row.id_lote_debito_status) {
      history.push({
        tenant_id: tenantId,
        pedido_numero: row.pedido_numero,
        campo: "idLoteDebitoStatus",
        valor_anterior: prev.id_lote_debito_status === null ? null : String(prev.id_lote_debito_status),
        valor_novo: row.id_lote_debito_status === null ? null : String(row.id_lote_debito_status),
      });
    }

    // PENDENTE -> PAGO (`pago` boolean da XBZ; fallback idLoteDebitoStatus 2/3
    // no mapeamento). So' alimenta a metrica do resumo: o ALERTA deixou de
    // nascer daqui. A regra passou a ser de ESTADO (`pago` sem debito
    // efetivado), no banco, porque este gate de transicao deixava invisivel o
    // pedido que entra no espelho ja' pago.
    if (!prev.pago && row.pago) {
      summary.pagamentosDetectados.push(row.pedido_numero);
    }

    if (prev.status_logistico !== row.status_logistico) {
      history.push({
        tenant_id: tenantId,
        pedido_numero: row.pedido_numero,
        campo: "statusLogistico",
        valor_anterior: prev.status_logistico,
        valor_novo: row.status_logistico,
      });
    }
  }

  const { error: upsertError } = await admin
    .from("xbz_pedidos")
    .upsert(rows, { onConflict: "tenant_id,pedido_numero" });
  if (upsertError) throw new XbzError(500, `Falha ao gravar pedidos XBZ: ${upsertError.message}`);
  summary.upserted = rows.length;

  if (history.length > 0) await admin.from("xbz_pedido_status_history").insert(history);
  // Pagamento confirmado sem debito efetivado: a regra e' de estado e vive no
  // banco (`registrar_alerta_pagamento_xbz` via scanner), idempotente por
  // (tenant, pedido). Cobre tambem o pedido que ja' entrou pago no espelho.
  const { error: scanError } = await admin.rpc("scan_pagamento_xbz_pendente");
  if (scanError) logger.warn("scan_pagamento_xbz_pendente falhou", { message: scanError.message });

  // Heartbeat tambem no caminho com pedidos: conta que ja espelhou antes mas cuja
  // consulta agora volta cheia nao pode depender so' de `last_synced_at` gravado
  // por outro fluxo.
  await touchSyncedAt(admin, tenantId, logger);

  logger.info("sync XBZ concluído", {
    tenantId,
    fetched: summary.fetched,
    pagamentos: summary.pagamentosDetectados.length,
  });

  return summary;
}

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
    const rodada = criarRodada();
    try {
      for (const tenantId of tenantIds) {
        if (rodada.esgotou()) {
          results.push({
            tenantId,
            fetched: 0,
            upserted: 0,
            pagamentosDetectados: [],
            error: `Orcamento da rodada XBZ esgotado (${Math.round(XBZ_SYNC_RODADA_MS / 1000)}s)`,
          });
          continue;
        }
        try {
          results.push(await syncTenant(admin, tenantId, logger));
        } catch (err) {
          const message = err instanceof Error ? err.message : "Erro desconhecido";
          logger.warn("sync XBZ falhou para tenant", { tenantId, message });
          results.push({ tenantId, fetched: 0, upserted: 0, pagamentosDetectados: [], error: message });
        }
      }
    } finally {
      fecharRodada();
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
