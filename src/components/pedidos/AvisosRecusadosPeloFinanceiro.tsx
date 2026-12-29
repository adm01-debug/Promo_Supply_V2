import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useAvisosRecusados } from "@/hooks/useAvisosRecusados";

const O_QUE_FOI: Record<string, string> = {
  "pagamento.solicitado": "Pedido de pagamento",
  "compra.encerrada": "Encerramento da ordem",
  "ocorrencia.resolvida": "Solução da ocorrência",
};

/** Só aparece quando o Financeiro recusou algo desta ordem; some quando a recusa se resolve. */
export function AvisosRecusadosPeloFinanceiro({ pedidoId }: { pedidoId: string }) {
  const { data, isError } = useAvisosRecusados(pedidoId);

  if (isError) {
    return <p role="alert" className="text-sm text-destructive">Não foi possível conferir se o Financeiro recusou algo desta ordem.</p>;
  }
  if (!data?.length) return null;

  return (
    <Card role="alert" className="p-6 rounded-3xl border-destructive/40 bg-destructive/10 space-y-3" data-testid="avisos-recusados">
      <h3 className="text-sm font-bold text-destructive flex items-center gap-2">
        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        O Financeiro não aceitou
      </h3>
      <ul className="space-y-3">
        {data.map((aviso) => (
          <li key={aviso.aviso_id} className="text-sm">
            <p className="font-semibold">
              {O_QUE_FOI[aviso.aviso_tipo] ?? "Aviso de Compras"}, em {format(parseISO(aviso.recusado_em), "dd/MM/yyyy HH:mm")}
            </p>
            <p className="text-muted-foreground">{aviso.texto}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
