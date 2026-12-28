import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { eventoIdDe, gerarTarefaDeCompras } from "../_shared/tarefasDeCompras.ts";
import { createSolicitacao } from "./create-solicitacao.ts";
import { eventoDeCompras, type OsPayload } from "./mapping.ts";

/**
 * Grava a solicitacao e gera a tarefa do quadro Compras. Lanca se a tarefa falhar: quem
 * chama responde 500 sem guardar a resposta, e o reenvio tenta as duas de novo. Nenhuma
 * duplica: a solicitacao existente e devolvida, e a tarefa tem chave propria.
 */
export async function entregar(
  admin: SupabaseClient,
  payload: OsPayload,
  tenantId: string,
  solicitante: { id: string | null; nome: string | null },
  chave: string,
): Promise<{ id: string; numero: string; tarefa: string }> {
  const { id, numero } = await createSolicitacao(admin, payload, tenantId, solicitante.id, solicitante.nome);
  const evento = eventoDeCompras(payload);
  if (typeof evento === "string") return { id, numero, tarefa: evento };
  const r = await gerarTarefaDeCompras(admin, { ...evento, evento_id: await eventoIdDe(chave) });
  return { id, numero, tarefa: r.motivo ?? (r.criadas > 0 ? "criada" : "ja_existia") };
}
