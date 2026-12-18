import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Pagamento } from "@/hooks/usePagamentos";
import { compararThreeWayMatch } from "@/components/pagamentos/threeWayMatch";
import { formatCurrency } from "@/lib/utils";

/**
 * QA J7-30: a divergencia entre pedido, nota e pagamento so aparecia na aba
 * "Detalhes" -- quem aprova um pagamento le a aba "Status". Este aviso leva a
 * mesma regra do Three-Way Match para a aba onde a decisao acontece.
 *
 * Nada e bloqueado: compra com frete ou desconto tem valor de nota diferente do
 * pedido e o Financeiro precisa poder pagar. O que nao pode e pagar sem saber.
 */
export const AvisoConferenciaDocumentos = ({ pagamento }: { pagamento: Pagamento }) => {
  const temDocumentos = !!pagamento.pedido_id || !!pagamento.numero_nf;

  const { data: pedido } = useQuery({
    queryKey: ["aviso-match-pedido", pagamento.pedido_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedidos")
        .select("id, numero, valor_total, fornecedor_id")
        .eq("id", pagamento.pedido_id as string)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: temDocumentos && !!pagamento.pedido_id,
    staleTime: 60_000,
  });

  const { data: nf } = useQuery({
    queryKey: ["aviso-match-nf", pagamento.numero_nf, pagamento.fornecedor_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fiscal_documents")
        .select("numero_nf, valor_total, fornecedor_id")
        .eq("numero_nf", pagamento.numero_nf as string)
        .order("data_emissao", { ascending: false })
        .limit(20);
      if (error) throw error;
      const candidatas = data ?? [];
      return (
        (pagamento.fornecedor_id
          ? candidatas.find((c) => c.fornecedor_id === pagamento.fornecedor_id)
          : undefined) ?? candidatas[0] ?? null
      );
    },
    enabled: temDocumentos && !!pagamento.numero_nf,
    staleTime: 60_000,
  });

  if (!temDocumentos) {
    return (
      <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
        Pagamento sem pedido nem nota vinculados: não há o que conferir.
      </p>
    );
  }

  const resultado = compararThreeWayMatch(
    [
      { label: "Pedido (PO)", encontrado: !!pedido, valor: pedido?.valor_total ?? null, numero: pedido?.numero ?? null },
      { label: "Nota Fiscal", encontrado: !!nf, valor: nf?.valor_total ?? null, numero: nf?.numero_nf ?? null },
      { label: "Pagamento", encontrado: true, valor: pagamento.valor ?? null, numero: pagamento.numero },
    ],
    pedido?.fornecedor_id,
    nf?.fornecedor_id,
  );

  const divergencias: string[] = [];
  if (resultado.fornecedorDivergente) {
    divergencias.push("a nota é de um fornecedor diferente do pedido");
  }
  if (resultado.valoresDivergentes) {
    divergencias.push(`os valores divergem em ${formatCurrency(resultado.diferencaMaxima)}`);
  }

  if (divergencias.length === 0) {
    return (
      <p
        data-testid="aviso-conferencia-ok"
        className="flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success"
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Pedido, nota e pagamento conferem.
          {resultado.documentosVinculados < 3 && " Documentos faltando aparecem na aba Detalhes."}
        </span>
      </p>
    );
  }

  return (
    <div
      role="alert"
      data-testid="aviso-conferencia-divergente"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm"
    >
      <p className="flex items-center gap-2 font-medium text-destructive">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        Documentos divergentes: antes de aprovar, confira.
      </p>
      <ul className="mt-1 list-disc pl-6 text-destructive">
        {divergencias.map((d) => <li key={d}>{d}</li>)}
      </ul>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Link2 className="h-3 w-3" aria-hidden="true" />
        Detalhamento na aba Detalhes (Three-Way Match).
      </p>
    </div>
  );
};
