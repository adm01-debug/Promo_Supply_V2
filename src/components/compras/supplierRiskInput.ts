// Entrada da analise de risco de fornecedor (edge `ai-supplier-risk`): so dado real do
// pedido e do cadastro. Onde nao ha base, vai `null`/ausente, nunca um valor otimista.

export interface PedidoParaRisco {
  data_emissao: string | null;
  valor_total: number | string | null;
  data_previsao: string | null;
  data_entrega: string | null;
  status: string | null;
}

/** `fornecedores.avaliacao` tem DEFAULT 0: zero significa "nunca avaliado", nao nota zero. */
export function notaCadastrada(avaliacao: number | string | null | undefined): number | null {
  const nota = Number(avaliacao);
  return avaliacao != null && Number.isFinite(nota) && nota > 0 ? nota : null;
}

/** Pontualidade so existe para pedido entregue com as duas datas; senao `null` (sem dado). */
export function montarHistoricoRisco(pedidos: PedidoParaRisco[]) {
  return pedidos.map((p) => ({
    date: p.data_emissao,
    value: Number(p.valor_total),
    status: p.status,
    onTime:
      p.status === 'entregue' && p.data_entrega && p.data_previsao
        ? p.data_entrega <= p.data_previsao
        : null,
  }));
}

/** Avisos de falta de base, mostrados ao comprador junto com o resultado da IA. */
export function avisosDeBase(pedidos: PedidoParaRisco[], avaliacao: number | string | null | undefined): string[] {
  const avisos: string[] = [];
  if (pedidos.length === 0) avisos.push('Este fornecedor não tem pedidos registrados.');
  else if (!pedidos.some((p) => p.status === 'entregue')) {
    avisos.push('Nenhum pedido deste fornecedor foi entregue: não há histórico de pontualidade.');
  }
  if (notaCadastrada(avaliacao) === null) avisos.push('Este fornecedor não tem nota de avaliação cadastrada.');
  return avisos;
}
