import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Link2, FileText, ShoppingCart, CreditCard } from "lucide-react";
import { format } from "date-fns/format";
import type { Pagamento } from "@/hooks/usePagamentos";
import { formatCurrency } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { compararThreeWayMatch, type ValorDocumento } from "@/components/pagamentos/threeWayMatch";

interface Props {
  pagamento: Pagamento;
}

export const ThreeWayMatchPanel = ({ pagamento }: Props) => {
  // Fetch linked fiscal document
  const { data: nf } = useQuery({
      queryKey: ['fiscal-match', pagamento.numero_nf, pagamento.fornecedor_id],
    queryFn: async () => {
      if (!pagamento.numero_nf) return null;
        // O numero da NF sozinho nao identifica a nota: a mesma numeracao pode existir em
        // fornecedores diferentes. Com maybeSingle o PostgREST devolvia erro (PGRST116) e o
        // painel exibia "sem nota". Buscamos as candidatas e escolhemos a do fornecedor do
        // pagamento, preservando o alerta de fornecedor divergente quando so houver outra.
        const { data, error } = await supabase
        .from('fiscal_documents')
        .select('*')
        .eq('numero_nf', pagamento.numero_nf)
          .order('data_emissao', { ascending: false })
          .limit(20);
        if (error) {
          logger.error("three_way_match.fiscal_lookup_failed", { error });
          return null;
        }
        const candidatas = data ?? [];
        if (candidatas.length === 0) return null;
        const doPagamento = pagamento.fornecedor_id
          ? candidatas.find((c) => c.fornecedor_id === pagamento.fornecedor_id)
          : undefined;
        return doPagamento ?? candidatas[0];
    },
    enabled: !!pagamento.numero_nf,
  });

  // Fetch linked pedido
  const { data: pedido } = useQuery({
    queryKey: ['pedido-match', pagamento.pedido_id],
    queryFn: async () => {
      if (!pagamento.pedido_id) return null;
      const { data } = await supabase
        .from('pedidos')
        .select('id, numero, valor_total, status, fornecedor_id')
        .eq('id', pagamento.pedido_id)
        .maybeSingle();
      return data;
    },
    enabled: !!pagamento.pedido_id,
  });

  const matchStatus = useMemo(() => {
    const items: Array<ValorDocumento & { icon: typeof ShoppingCart }> = [
      { label: 'Pedido (PO)', icon: ShoppingCart, encontrado: !!pedido, valor: pedido?.valor_total ?? null, numero: pedido?.numero ?? null },
      { label: 'Nota Fiscal', icon: FileText, encontrado: !!nf, valor: nf?.valor_total ?? null, numero: nf?.numero_nf ?? null },
      { label: 'Pagamento', icon: CreditCard, encontrado: true, valor: pagamento.valor ?? null, numero: pagamento.numero },
    ];
    const resultado = compararThreeWayMatch(items, pedido?.fornecedor_id, nf?.fornecedor_id);
    return {
      items,
      valoresDivergentes: resultado.valoresDivergentes,
      fornecedorDivergente: resultado.fornecedorDivergente,
    };
  }, [pedido, nf, pagamento]);

  return (
    <Card className="p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Link2 className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-semibold">Three-Way Match</span>
        {!matchStatus.valoresDivergentes && !matchStatus.fornecedorDivergente && (
          <Badge variant="outline" className="bg-success/10 text-success text-xs gap-1">
            <CheckCircle2 className="h-3 w-3" /> Reconciliado
          </Badge>
        )}
        {matchStatus.valoresDivergentes && (
          <Badge variant="outline" className="bg-destructive/10 text-destructive text-xs gap-1">
            <AlertTriangle className="h-3 w-3" /> Divergência
          </Badge>
        )}
      </div>

      <div className="space-y-2">
        {matchStatus.items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center justify-between p-2 rounded bg-muted/50">
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 ${item.encontrado ? 'text-success' : 'text-muted-foreground'}`} />
                <div>
                  <p className="text-xs font-medium">{item.label}</p>
                  {item.encontrado && item.numero && (
                    <p className="text-[10px] text-muted-foreground font-mono">{item.numero}</p>
                  )}
                </div>
              </div>
              <div className="text-right">
                {item.encontrado ? (
                  <span className="text-xs font-bold">{item.valor ? formatCurrency(item.valor) : '-'}</span>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground">Não vinculado</Badge>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {matchStatus.fornecedorDivergente && (
        <div className="p-2 rounded bg-destructive/5 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
          <p className="text-xs text-destructive flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Nota fiscal de fornecedor diferente do pedido. Confira o vinculo antes de pagar.
          </p>
        </div>
      )}

      {matchStatus.valoresDivergentes && (
        <div className="p-2 rounded bg-destructive/5 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
          <p className="text-xs text-destructive dark:text-destructive flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Valores divergentes entre documentos. Verifique antes de confirmar.
          </p>
        </div>
      )}
    </Card>
  );
};
