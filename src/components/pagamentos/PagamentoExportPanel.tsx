import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import { usePedidoExportacao } from "@/features/exportacao/estadoPedidoExportacao";
import type { Pagamento } from "@/hooks/usePagamentos";

interface Props {
  pagamentos: Pagamento[];
  filtros?: Record<string, unknown>;
}

/**
 * Etapa E181: a lista de pagamentos nao sai do sistema por botao.
 *
 * Antes havia aqui um "Exportar CSV/JSON" que baixava numero, fornecedor, NF,
 * valores e datas de todos os pagamentos filtrados. Planilha de pagamentos e
 * dado financeiro: fora do sistema perde dono, perde trilha e vira copia sem
 * controle. O botao abre o pedido de exportacao (um so para o sistema), que
 * registra motivo e recorte na trilha de auditoria -- nada e baixado.
 */
export const PagamentoExportPanel = ({ pagamentos, filtros }: Props) => {
  const pedir = usePedidoExportacao((s) => s.pedir);

  if (pagamentos.length === 0) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2"
      onClick={() =>
        pedir({
          origem: 'pagamentos',
          entidade: 'pagamento',
          quantidade: pagamentos.length,
          filtros: filtros ?? null,
        })
      }
    >
      <FileDown className="h-4 w-4" />
      Pedir exportacao
    </Button>
  );
};