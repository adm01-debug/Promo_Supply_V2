import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";

/** Status que a multa assume: `pending` e `applied` vêm do banco; `waived` e `contested` são gravados pela tela. */
export const PENALTY_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  applied: "Aplicada",
  waived: "Dispensada",
  contested: "Contestada",
};

/** Multa ainda aberta: pode ser aplicada, dispensada ou contestada. */
export const multaEmAberto = (status: string) => status === "pending" || status === "contested";

/** Só a multa lançada à mão pode ser excluída; a automática (atraso) fica como histórico e se dispensa. */
export const multaExcluivel = (p: { penalty_type: string; status: string }) =>
  p.penalty_type === "manual" && p.status !== "applied";

export interface PagamentoAberto {
  id: string;
  numero: string;
  valor: number;
  data_vencimento: string;
  status: string;
}

const STATUS_PAGAMENTO_ABERTO = ["pendente", "aprovado", "agendado", "atrasado", "parcial"];

/** Atualiza só multa em aberto; RLS que nega devolve 0 linhas, então 0 linhas vira erro explícito. */
async function atualizarMultaEmAberto(id: string, valores: TablesUpdate<"contract_penalties">) {
  const { data, error } = await supabase
    .from("contract_penalties")
    .update(valores)
    .eq("id", id)
    .in("status", ["pending", "contested"])
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Multa não encontrada, já processada ou sem permissão para alterar.");
  }
}

export async function criarMultaManual(input: {
  contractId: string;
  tenantId: string;
  description: string;
  value: number;
}) {
  const { error } = await supabase.from("contract_penalties").insert({
    contract_id: input.contractId,
    tenant_id: input.tenantId,
    penalty_type: "manual",
    description: input.description,
    penalty_value: input.value,
    status: "pending",
  });
  if (error) throw error;
}

export async function editarMulta(id: string, input: { description: string; value: number }) {
  await atualizarMultaEmAberto(id, { description: input.description, penalty_value: input.value });
}

export async function aplicarMultaAoPagamento(id: string, pagamentoId: string) {
  await atualizarMultaEmAberto(id, { status: "applied", applied_to_payment: true, pagamento_id: pagamentoId });
}

/** Dispensar/contestar: a tabela não tem coluna de motivo, então o motivo vai na descrição. */
export async function dispensarOuContestarMulta(
  id: string,
  acao: "waived" | "contested",
  descricaoAtual: string,
  motivo: string,
) {
  const rotulo = acao === "waived" ? "Dispensada" : "Contestada";
  await atualizarMultaEmAberto(id, { status: acao, description: `${descricaoAtual} | ${rotulo}: ${motivo}` });
}

export async function excluirMulta(id: string) {
  const { data, error } = await supabase
    .from("contract_penalties")
    .delete()
    .eq("id", id)
    .eq("penalty_type", "manual")
    .neq("status", "applied")
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("Multa não encontrada ou sem permissão para excluir.");
}

/** Pagamentos em aberto onde a multa pode ser lançada: os do pedido da multa ou, sem pedido, os do fornecedor do contrato. */
export async function listarPagamentosAbertos(filtro: {
  pedidoId: string | null;
  fornecedorId: string;
}): Promise<PagamentoAberto[]> {
  let query = supabase
    .from("pagamentos")
    .select("id, numero, valor, data_vencimento, status")
    .in("status", STATUS_PAGAMENTO_ABERTO)
    .order("data_vencimento", { ascending: true })
    .limit(50);
  query = filtro.pedidoId ? query.eq("pedido_id", filtro.pedidoId) : query.eq("fornecedor_id", filtro.fornecedorId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PagamentoAberto[];
}
