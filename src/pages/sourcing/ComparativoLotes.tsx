import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSourcingResponseItems } from '@/hooks/useSourcingWorkflow';

type Lote = { id: string; nome: string; quantidade: number; unidade?: string | null };
type Resposta = { id: string; fornecedor?: { razao_social: string } | null };

type Props = {
  lotes: Lote[];
  respostas: Resposta[];
  currency: string;
};

/** Preco e prazo de cada proposta, lote a lote. */
export function ComparativoLotes(props: Props) {
  if (props.lotes.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        Este evento não tem lotes: a comparação é só pelo valor total.
      </p>
    );
  }
  return <TabelaPorLote {...props} />;
}

function TabelaPorLote({ lotes, respostas, currency }: Props) {
  const { data: itens = [], isLoading, error, refetch } = useSourcingResponseItems(
    respostas.map((r) => r.id),
  );
  const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency });

  if (isLoading) return <Skeleton className="mt-4 h-32 w-full" />;

  if (error) {
    return (
      <Card className="mt-4 p-4 space-y-2 border-destructive/40">
        <p className="text-sm text-destructive">
          Não foi possível carregar os preços por lote: {error.message}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Tentar de novo
        </Button>
      </Card>
    );
  }

  if (itens.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        As propostas deste evento não têm preço por lote registrado.
      </p>
    );
  }

  return (
    <Card className="mt-4 p-0 overflow-x-auto">
      <h3 className="px-4 py-3 font-semibold">Preço e prazo por lote</h3>
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            <th className="px-4 py-3 font-semibold">Lote</th>
            {respostas.map((r) => (
              <th key={r.id} className="px-4 py-3 font-semibold text-right">
                {r.fornecedor?.razao_social || '-'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lotes.map((lote) => {
            const doLote = itens.filter((i) => i.lot_id === lote.id);
            const prazos = doLote.flatMap((i) => (i.prazo_dias == null ? [] : [i.prazo_dias]));
            const menorPreco = Math.min(...doLote.map((i) => i.preco_unitario));
            const menorPrazo = Math.min(...prazos);
            return (
              <tr key={lote.id} className="border-t align-top">
                <th scope="row" className="px-4 py-3 text-left font-medium">
                  {lote.nome}
                  <span className="block text-xs font-normal text-muted-foreground">
                    Quantidade: {lote.quantidade.toLocaleString('pt-BR')} {lote.unidade}
                  </span>
                </th>
                {respostas.map((r) => {
                  const item = doLote.find((i) => i.response_id === r.id);
                  if (!item) {
                    return (
                      <td key={r.id} className="px-4 py-3 text-right text-muted-foreground">
                        Sem preço neste lote
                      </td>
                    );
                  }
                  // Destaque so faz sentido quando ha com quem comparar.
                  const melhorPreco = doLote.length > 1 && item.preco_unitario === menorPreco;
                  const melhorPrazo = prazos.length > 1 && item.prazo_dias === menorPrazo;
                  return (
                    <td key={r.id} className="px-4 py-3 text-right">
                      <span className="block font-mono font-semibold">{moeda(item.preco_unitario)}</span>
                      <span className="block text-xs text-muted-foreground">
                        Total do lote: {moeda(item.preco_total)}
                      </span>
                      <span className="block text-xs">
                        {item.prazo_dias == null
                          ? 'Prazo não informado'
                          : `Prazo: ${item.prazo_dias} dias`}
                      </span>
                      {item.validade_dias != null && (
                        <span className="block text-xs">Validade: {item.validade_dias} dias</span>
                      )}
                      {melhorPreco && (
                        <span className="block text-xs font-semibold text-success">Menor preço</span>
                      )}
                      {melhorPrazo && (
                        <span className="block text-xs font-semibold text-success">Menor prazo</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
