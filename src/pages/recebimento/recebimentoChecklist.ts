import { supabase } from "@/integrations/supabase/client";

/**
 * Conferencia de qualidade do recebimento (`receiving_checklists`).
 *
 * A nota geral (`overall_score`) NAO e calculada aqui: o gatilho
 * `trg_calc_checklist_score` grava a media das quatro notas no INSERT/UPDATE, e a
 * tela mostra o valor que o banco devolveu.
 */

export type CriterioChecklist =
  | "quantity_score"
  | "packaging_score"
  | "conformity_score"
  | "documentation_score";

export const CRITERIOS_CHECKLIST: ReadonlyArray<{ key: CriterioChecklist; label: string }> = [
  { key: "quantity_score", label: "Quantidade" },
  { key: "packaging_score", label: "Embalagem" },
  { key: "conformity_score", label: "Conformidade com o pedido" },
  { key: "documentation_score", label: "Documentação" },
];

export const NOTA_MINIMA = 1;
export const NOTA_MAXIMA = 5;

export interface ChecklistDraft {
  /** Conferencia de qualidade e opcional: so grava quando o conferente marca. */
  enabled: boolean;
  quantity_score: number;
  packaging_score: number;
  conformity_score: number;
  documentation_score: number;
  defects_found: string;
  rejected: boolean;
  rejection_reason: string;
}

export const CHECKLIST_VAZIO: ChecklistDraft = {
  enabled: false,
  quantity_score: NOTA_MAXIMA,
  packaging_score: NOTA_MAXIMA,
  conformity_score: NOTA_MAXIMA,
  documentation_score: NOTA_MAXIMA,
  defects_found: "",
  rejected: false,
  rejection_reason: "",
};

export interface ChecklistRegistrado {
  id: string;
  inspection_date: string;
  overall_score: number;
  status: string;
  defects_found: string | null;
  rejection_reason: string | null;
}

/** Mensagem de erro de preenchimento, ou null quando pode gravar. */
export function validarChecklist(draft: ChecklistDraft): string | null {
  if (!draft.enabled) return null;
  for (const { key, label } of CRITERIOS_CHECKLIST) {
    const nota = draft[key];
    if (!Number.isInteger(nota) || nota < NOTA_MINIMA || nota > NOTA_MAXIMA) {
      return `Nota de ${label} deve ser de ${NOTA_MINIMA} a ${NOTA_MAXIMA}`;
    }
  }
  if (draft.rejected && !draft.rejection_reason.trim()) {
    return "Informe o motivo da rejeição da conferência de qualidade";
  }
  return null;
}

export function formatarNota(nota: number): string {
  return nota.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export type ResultadoChecklist =
  | { ok: true; overall: number; rejected: boolean }
  | { ok: false; error: string };

/**
 * Grava a conferencia do pedido e devolve a nota que o gatilho calculou.
 * `tenant_id` e `fornecedor_id` vem do proprio pedido (NOT NULL na tabela; a RLS
 * restritiva exige tenant do grupo do usuario).
 */
export async function registrarChecklist(
  pedidoId: string,
  draft: ChecklistDraft,
  inspectorId: string | null,
): Promise<ResultadoChecklist> {
  try {
    const { data: pedido, error: pedidoError } = await supabase
      .from("pedidos")
      .select("fornecedor_id, tenant_id")
      .eq("id", pedidoId)
      .maybeSingle();
    if (pedidoError || !pedido) {
      return { ok: false, error: pedidoError?.message ?? "pedido nao encontrado" };
    }
    if (!pedido.tenant_id || !pedido.fornecedor_id) {
      return { ok: false, error: "pedido sem empresa ou fornecedor definido" };
    }

    const { data, error } = await supabase
      .from("receiving_checklists")
      .insert({
        pedido_id: pedidoId,
        fornecedor_id: pedido.fornecedor_id,
        tenant_id: pedido.tenant_id,
        inspector_id: inspectorId,
        quantity_score: draft.quantity_score,
        packaging_score: draft.packaging_score,
        conformity_score: draft.conformity_score,
        documentation_score: draft.documentation_score,
        defects_found: draft.defects_found.trim() || null,
        status: draft.rejected ? "rejected" : "approved",
        rejection_reason: draft.rejected ? draft.rejection_reason.trim() : null,
      })
      .select("overall_score")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "sem retorno do banco" };

    return { ok: true, overall: Number(data.overall_score), rejected: draft.rejected };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "erro desconhecido" };
  }
}

/** Historico de conferencias do pedido, da mais recente para a mais antiga. */
export async function listarChecklists(
  pedidoId: string,
): Promise<{ data: ChecklistRegistrado[]; error: string | null }> {
  const { data, error } = await supabase
    .from("receiving_checklists")
    .select("id, inspection_date, overall_score, status, defects_found, rejection_reason")
    .eq("pedido_id", pedidoId)
    .order("inspection_date", { ascending: false })
    .limit(20);
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => ({ ...r, overall_score: Number(r.overall_score) })),
    error: null,
  };
}
