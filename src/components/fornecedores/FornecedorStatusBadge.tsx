import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  CLASSE_STATUS_FORNECEDOR,
  ehStatusFornecedor,
  rotuloStatusFornecedor,
} from "@/pages/fornecedores/statusFornecedor";

interface FornecedorStatusBadgeProps {
  status?: string | null;
  className?: string;
}

/**
 * Badge do status real da linha (`fornecedores_status_check`). A tela nao
 * mostrava o status em lugar nenhum: o comprador procurava um fornecedor
 * bloqueado, nao achava nas cotacoes e nao via por que.
 */
export function FornecedorStatusBadge({ status, className }: FornecedorStatusBadgeProps) {
  const classe = ehStatusFornecedor(status)
    ? CLASSE_STATUS_FORNECEDOR[status]
    : CLASSE_STATUS_FORNECEDOR.pendente;
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-widest",
        classe,
        className,
      )}
    >
      {rotuloStatusFornecedor(status)}
    </Badge>
  );
}
