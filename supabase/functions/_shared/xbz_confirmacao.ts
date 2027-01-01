/**
 * Confirmacao com o fornecedor: "cancelado" e "o pedido saiu" so' valem quando a
 * XBZ diz, nunca quando o Supply supoe.
 *
 * - `confirmarCancelamento`: le o pedido em `/ruiz/consultaPedidos` (numero exato)
 *   e so' aceita `idStatus = 0` (`DOCS/INTEGRACOES/XBZ.md` 4.2, "PEDIDO CANCELADO").
 *   Erro, lista vazia, demora ou status diferente devolvem "a confirmar" /
 *   "nao_cancelado" -- nunca cancelam. O espelho `xbz_pedidos` tambem e' atualizado,
 *   para a tela mostrar o mesmo estado que a XBZ informou.
 * - `sincronizarPedidoAgora`: roda o mesmo fluxo da `xbz-sync-pedidos` para o
 *   pedido recem-gerado aparecer na aba Pedidos na hora.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import type { EdgeLogger } from "./logger.ts";
import { statusDoCancelamento } from "./xbz_pedidos.ts";
import { normalizePedidos } from "./xbz_pedido_map.ts";
import { xbzConsultaPedidos, type XbzPortalCredentials } from "./xbz_client.ts";
import { syncTenant } from "../xbz-sync-pedidos/sync.ts";

export type EstadoCancelamento = "cancelado" | "nao_cancelado" | "a_confirmar";

/**
 * Le o status do pedido na XBZ e grava no espelho. Devolve o que a XBZ disse:
 * so' `cancelado` quando o status logistico e' o de cancelado.
 */
export async function confirmarCancelamento(
  admin: SupabaseClient,
  tenantId: string,
  numeroPedido: string,
  logger: EdgeLogger,
  portal: XbzPortalCredentials,
): Promise<EstadoCancelamento> {
  let estado: EstadoCancelamento = "a_confirmar";
  try {
    const consulta = await xbzConsultaPedidos(portal, { numeroPedido });
    estado = statusDoCancelamento(consulta.data ?? consulta);
    if (estado === "a_confirmar") return estado;
    const rows = normalizePedidos(tenantId, consulta.data ?? []);
    if (rows.length > 0) {
      const { error } = await admin.from("xbz_pedidos").upsert(rows, { onConflict: "tenant_id,pedido_numero" });
      if (error) logger.warn("falha ao gravar o status do cancelamento no espelho XBZ", { message: error.message });
    }
  } catch (err) {
    logger.warn("nao foi possivel confirmar o cancelamento na XBZ", { message: (err as Error)?.message });
    return "a_confirmar";
  }
  return estado;
}

/**
 * Sincroniza o espelho agora, sem derrubar a acao: chama o fluxo compartilhado de
 * `xbz-sync-pedidos` (mesmas credenciais, mapeamento e batimento do cron) para o
 * pedido recem-gerado ou o cancelamento aparecer na aba Pedidos na hora.
 */
export async function sincronizarPedidoAgora(
  admin: SupabaseClient,
  tenantId: string,
  logger: EdgeLogger,
): Promise<void> {
  try {
    await syncTenant(admin, tenantId, logger);
  } catch (err) {
    logger.warn("falha ao sincronizar o pedido recem-gerado", { message: (err as Error)?.message });
  }
}
