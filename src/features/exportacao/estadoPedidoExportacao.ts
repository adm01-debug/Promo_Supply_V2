import { create } from 'zustand';

/**
 * Estado do dialogo de "Pedir exportacao" (etapa E181).
 *
 * Fica fora das telas porque telas diferentes pedem o mesmo: pedidos,
 * solicitacoes, pagamentos, trilha. Um lugar so garante que o pedido sai
 * sempre igual -- com recorte, quantidade e motivo -- e que ninguem
 * reimplementa o formulario com regra propria.
 */
export interface PedidoPendente {
  origem: string;
  entidade: 'pedido' | 'solicitacao' | 'pagamento' | 'relatorio';
  quantidade: number;
  filtros?: Record<string, unknown> | null;
}

interface EstadoExportacao {
  pedido: PedidoPendente | null;
  pedir: (pedido: PedidoPendente) => void;
  fechar: () => void;
}

export const usePedidoExportacao = create<EstadoExportacao>((set) => ({
  pedido: null,
  pedir: (pedido) => set({ pedido }),
  fechar: () => set({ pedido: null }),
}));

export const ROTULOS_ORIGEM: Record<string, string> = {
  pedidos: 'pedidos',
  solicitacoes: 'solicitações',
  pagamentos: 'pagamentos',
  auditoria: 'trilha de auditoria',
  historico: 'histórico de compras',
  relatorios: 'relatório de pedidos',
};