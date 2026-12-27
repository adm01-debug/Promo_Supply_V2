import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
<<<<<<< HEAD
import { anotarFalha, eventoIdDe, fecharErro, gerarTarefaDeCompras } from "../_shared/tarefasDeCompras.ts";
=======
import { eventoIdDe, gerarTarefaDeCompras } from "../_shared/tarefasDeCompras.ts";
>>>>>>> origin/main
import { createSolicitacao } from "./create-solicitacao.ts";
import { eventoDeCompras, type OsPayload } from "./mapping.ts";

/**
 * Grava a solicitacao e gera a tarefa do quadro Compras. Lanca se a tarefa falhar: quem
<<<<<<< HEAD
 * chama responde 500 sem guardar a resposta, e o reenvio tenta as duas de novo. Ate la a
 * falha fica em `evento_inbox_erros`. Nenhuma
=======
 * chama responde 500 sem guardar a resposta, e o reenvio tenta as duas de novo. Nenhuma
>>>>>>> origin/main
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
<<<<<<< HEAD
  const comId = { ...evento, evento_id: await eventoIdDe(chave) };
  let r;
  try {
    r = await gerarTarefaDeCompras(admin, comId);
  } catch (erro) {
    await anotarFalha(admin, comId, String((erro as Error)?.message ?? erro));
    throw erro;
  }
  await fecharErro(admin, comId.evento_id);
=======
  const r = await gerarTarefaDeCompras(admin, { ...evento, evento_id: await eventoIdDe(chave) });
>>>>>>> origin/main
  return { id, numero, tarefa: r.motivo ?? (r.criadas > 0 ? "criada" : "ja_existia") };
}
