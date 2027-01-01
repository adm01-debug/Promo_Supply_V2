/**
 * Fluxo de sincronizacao do espelho XBZ, um tenant por vez.
 *
 * Saiu do `index.ts` para o `xbz-proxy` reaproveitar depois de gerar/cancelar um
 * pedido (a tela precisa ver o pedido novo sem esperar o cron de 30 min). O
 * `index.ts` (cron e chamada do admin) segue chamando exatamente esta funcao.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import type { EdgeLogger } from "../_shared/logger.ts";
import { loadCredentials } from "../_shared/xbz_auth.ts";
import { XbzError, xbzConsultaPedidos } from "../_shared/xbz_client.ts";
import { normalizePedidos } from "../_shared/xbz_pedido_map.ts";

export interface SyncSummary {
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
  admin: SupabaseClient,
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
  admin: SupabaseClient,
  tenantId: string,
  logger: EdgeLogger,
): Promise<void> {
  const { error } = await admin
    .from("tenants")
    .update({ xbz_last_sync_at: new Date().toISOString() })
    .eq("id", tenantId);
  if (error) logger.warn("falha ao registrar heartbeat do tenant na sync XBZ", { tenantId, message: error.message });
}

export async function syncTenant(
  admin: SupabaseClient,
  tenantId: string,
  logger: EdgeLogger,
): Promise<SyncSummary> {
  const summary: SyncSummary = { tenantId, fetched: 0, upserted: 0, pagamentosDetectados: [] };

  const creds = await loadCredentials(admin, tenantId);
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

