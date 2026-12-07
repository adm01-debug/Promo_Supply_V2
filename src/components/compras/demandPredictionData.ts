export interface PedidoComItens {
  valor_total: number | null;
  data_emissao: string;
  pedido_itens?: { quantidade: number | null }[] | null;
}

export interface DemandaMensal {
  month: string;
  totalValue: number;
  totalQuantity: number;
}

/** Soma valor e quantidade REAL (pedido_itens.quantidade) dos pedidos de um mes. */
export function somarDemandaDoMes(pedidosDoMes: PedidoComItens[]): Pick<DemandaMensal, 'totalValue' | 'totalQuantity'> {
  return {
    totalValue: pedidosDoMes.reduce((sum, p) => sum + (Number(p.valor_total) || 0), 0),
    totalQuantity: pedidosDoMes.reduce(
      (sum, p) => sum + (p.pedido_itens ?? []).reduce((q, i) => q + (Number(i.quantidade) || 0), 0),
      0,
    ),
  };
}
