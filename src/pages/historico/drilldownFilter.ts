import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';

// Drill-down dos graficos do historico de compras: o mes clicado no ponto da evolucao de preco
// (produto) ou na barra do volume mensal (fornecedor) abre o detalhamento so com as compras
// daquele mes e daquele item. Antes o modal recebia sempre a lista inteira.
export function filterDrilldownByMonth(
  records: PurchaseRecord[],
  mesArquivo: string,
  campo: 'productId' | 'supplierId',
  id: string,
): PurchaseRecord[] {
  return records.filter((r) => r.purchaseDate.substring(0, 7) === mesArquivo && r[campo] === id);
}

/** Forma do `state` que o Recharts entrega no `onClick` do grafico. */
type CliqueNoGrafico = {
  activeLabel?: unknown;
  activePayload?: Array<{ payload?: { monthKey?: unknown; date?: unknown } }>;
};

const CHAVE_DE_MES = /^\d{4}-\d{2}$/;

/**
 * A chave AAAA-MM do ponto clicado, ou null quando o clique nao caiu em nenhum.
 *
 * O `activeLabel` e o rotulo do eixo: no grafico do fornecedor ele e "mar.",
 * que nunca casa com `purchaseDate.substring(0, 7)` -- por isso o detalhamento
 * do fornecedor abria vazio em todo mes. A chave vem do proprio ponto
 * (`monthKey`, ou `date` no grafico do produto, que ja e AAAA-MM).
 */
export function mesDoCliqueNoGrafico(state: unknown): string | null {
  const s = state as CliqueNoGrafico | null | undefined;
  const ponto = s?.activePayload?.[0]?.payload;
  for (const candidato of [ponto?.monthKey, ponto?.date, s?.activeLabel]) {
    if (typeof candidato === 'string' && CHAVE_DE_MES.test(candidato)) return candidato;
  }
  return null;
}
