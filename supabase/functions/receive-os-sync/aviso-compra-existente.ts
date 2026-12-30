import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { insertNotificationsBatch } from "../_shared/notifications.ts";
import type { OsPayload } from "./mapping.ts";

/**
 * A O.S. do Design e de um item que ja tem solicitacao: nada novo foi aberto, e quem compra
 * fica sabendo. A referencia da O.S. vai para as observacoes da solicitacao; e ela que
 * impede o segundo aviso quando a origem reenvia.
 *
 * Nao lanca: a compra ja existe, e a entrega nao pode voltar por causa do aviso. A falha
 * fica no log.
 */
export async function avisarCompraExistente(
  admin: SupabaseClient,
  payload: OsPayload,
  tenantId: string,
  compra: { id: string; numero: string },
): Promise<void> {
  const osId = String(payload.os_id);
  const os = String(payload.os_number);
  try {
    const { data: atual, error } = await admin
      .from("solicitacoes")
      .select("observacoes")
      .eq("id", compra.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const observacoes = String(atual?.observacoes ?? "");
    if (observacoes.includes(osId)) return;

    const { data: pessoas, error: erroPessoas } = await admin
      .from("user_tenants")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .in("role", ["buyer", "coordinator", "admin"]);
    if (erroPessoas) throw new Error(erroPessoas.message);

    const externa = payload.execucao === "externa";
    const { inserted } = await insertNotificationsBatch(
      admin,
      (pessoas ?? []).map((p) => ({
        user_id: p.user_id as string,
        tenant_id: tenantId,
        type: "solicitacao",
        priority: "normal",
        title: `O.S. ${os} já tem compra: ${compra.numero}`,
        message: `A O.S. ${os} do Design é do mesmo item da solicitação ${compra.numero}. Nenhuma compra nova foi aberta.` +
          (externa ? " Se o produto vem liso e a gravação é feita fora, abra a solicitação da gravação." : ""),
        action_url: "/solicitacoes",
        action_label: "Ver solicitações",
      })),
    );
    if (!inserted) throw new Error("ninguem de compras para avisar");

    const { error: erroNota } = await admin
      .from("solicitacoes")
      .update({ observacoes: [observacoes, `O.S. ${os} do Promo Design (os_id: ${osId})`].filter(Boolean).join(" | ") })
      .eq("id", compra.id);
    if (erroNota) throw new Error(erroNota.message);
  } catch (erro) {
    console.error(JSON.stringify({
      evento: "solicitacao.aviso_de_compra_existente_falhou",
      solicitacao: compra.numero,
      os_id: osId,
      detalhe: String((erro as Error)?.message ?? erro),
    }));
  }
}
