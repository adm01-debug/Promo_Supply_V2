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
 * Cancelamento com trava (E630): o mesmo pedido nao pode disparar dois
 * `CancelarPedido` na XBZ por duplo clique ou retry. A trava e' a linha da
 * reserva em `xbz_envio_reservas` (tenant, "cancelarPedido", numeroPedido).
 *
 * `confirmar` e' a funcao que le o status na XBZ e grava o espelho (em producao
 * `confirmarCancelamento`); recebe-la como parametro deixa o ensaio trocar so'
 * a consulta ao fornecedor, sem trocar o resto do codigo.
 *
 * - reserva em voo (< DEDUP_INCERTO_SEGUNDOS) ou status enviado/a_confirmar:
 *   nao chama a XBZ de novo (enviado=false).
 * - envia o cancelamento; depois confirma o status. So' "cancelado" fecha a
 *   reserva como "enviado"; "a_confirmar" vira "a_confirmar" (nao reenvia
 *   sozinho); "nao_cancelado" e erro liberam a reserva (pedido segue de pe').
 */
export interface CancelamentoComTrava {
  estado: EstadoCancelamento;
  reserva: { dona: boolean; status: string | null; motivo: string | null };
  enviado: boolean;
}

export async function cancelarComStatus(
  admin: SupabaseClient,
  tenantId: string,
  numeroPedido: string,
  logger: EdgeLogger,
  portal: XbzPortalCredentials,
  enviar: () => Promise<unknown>,
  agoraMs: number = Date.now(),
  confirmar: () => Promise<EstadoCancelamento> = () => confirmarCancelamento(admin, tenantId, numeroPedido, logger, portal),
): Promise<CancelamentoComTrava> {
  const { reservarCompra, fecharReserva } = await import("./xbz_pedidos.ts");
  const reserva = await reservarCompra(admin, { tenantId, acao: "cancelarPedido", solicitacaoId: numeroPedido, userId: "cancelamento" }, agoraMs);
  if (!reserva.dona) {
    if (reserva.motivo && /ja esta sendo enviada|sem resposta|acabou de assumir/.test(reserva.motivo)) {
      return { estado: "a_confirmar", reserva: { dona: false, status: null, motivo: reserva.motivo }, enviado: false };
    }
    const estado = await confirmar();
    return { estado, reserva: { dona: false, status: estado === "cancelado" ? "enviado" : null, motivo: reserva.motivo }, enviado: false };
  }
  try {
    await enviar();
  } catch (err) {
    await fecharReserva(admin, { tenantId, acao: "cancelarPedido", solicitacaoId: numeroPedido, status: "falhou", erro: (err as Error)?.message ?? "falha no cancelarPedido" }, agoraMs);
    throw err;
  }
  const estado = await confirmar();
  const novoStatus: "enviado" | "a_confirmar" | "liberado" = estado === "cancelado" ? "enviado" : estado === "a_confirmar" ? "a_confirmar" : "liberado";
  await fecharReserva(admin, {
    tenantId, acao: "cancelarPedido", solicitacaoId: numeroPedido, status: novoStatus,
    pedidoNumero: estado === "cancelado" ? numeroPedido : null,
    erro: estado === "nao_cancelado" ? "status nao confirmado pela XBZ" : estado === "a_confirmar" ? "cancelamento sem confirmacao da XBZ" : null,
  }, agoraMs);
  return { estado, reserva: { dona: true, status: novoStatus, motivo: null }, enviado: true };
}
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
