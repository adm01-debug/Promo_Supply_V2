/**
 * Regras puras da serie diaria de compras devolvida pela RPC get_dashboard_kpis
 * (materialized view public.mv_dashboard_kpis, recalculada pelo cron job 19 as 04:20).
 *
 * numeric do Postgres chega como string no PostgREST quando passa da precisao do
 * double, por isso todo valor passa por valorNumero antes de qualquer soma.
 */

export interface KpiSerieDia {
  dia: string | null;
  tenant_id?: string | null;
  total_pedidos: number | string | null;
  valor_total: number | string | null;
  ticket_medio: number | string | null;
  fornecedores_unicos: number | string | null;
  pedidos_entregues: number | string | null;
  pedidos_cancelados: number | string | null;
}

export function valorNumero(valor: number | string | null | undefined): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (typeof valor === 'string') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/** Dias em ordem crescente; linha sem dia nao entra (nao da para posicionar no tempo). */
export function ordenarPorDia(linhas: KpiSerieDia[]): KpiSerieDia[] {
  return linhas
    .filter((l) => typeof l.dia === 'string' && l.dia.length > 0)
    .slice()
    .sort((a, b) => String(a.dia).localeCompare(String(b.dia)));
}

export interface ResumoSerie {
  dias: number;
  diasComMovimento: number;
  totalPedidos: number;
  valorTotal: number;
  /** Valor total / pedidos do periodo. null quando nao houve pedido. */
  ticketMedio: number | null;
  entregues: number;
  cancelados: number;
  /** Percentuais sobre o total de pedidos; null quando nao houve pedido. */
  taxaEntrega: number | null;
  taxaCancelamento: number | null;
  fornecedoresNoPico: number;
  primeiroDia: string | null;
  ultimoDia: string | null;
  /** Ultimo dia com pedido — pode ser anterior ao ultimoDia da serie. */
  ultimoDiaComMovimento: string | null;
}

export function resumoSerie(linhas: KpiSerieDia[]): ResumoSerie {
  const serie = ordenarPorDia(linhas);
  let totalPedidos = 0;
  let valorTotal = 0;
  let entregues = 0;
  let cancelados = 0;
  let fornecedoresNoPico = 0;
  let diasComMovimento = 0;
  let ultimoDiaComMovimento: string | null = null;

  for (const linha of serie) {
    const pedidos = valorNumero(linha.total_pedidos);
    totalPedidos += pedidos;
    valorTotal += valorNumero(linha.valor_total);
    entregues += valorNumero(linha.pedidos_entregues);
    cancelados += valorNumero(linha.pedidos_cancelados);
    fornecedoresNoPico = Math.max(fornecedoresNoPico, valorNumero(linha.fornecedores_unicos));
    if (pedidos > 0) {
      diasComMovimento += 1;
      ultimoDiaComMovimento = String(linha.dia);
    }
  }

  return {
    dias: serie.length,
    diasComMovimento,
    totalPedidos,
    valorTotal,
    ticketMedio: totalPedidos > 0 ? valorTotal / totalPedidos : null,
    entregues,
    cancelados,
    taxaEntrega: totalPedidos > 0 ? (entregues / totalPedidos) * 100 : null,
    taxaCancelamento: totalPedidos > 0 ? (cancelados / totalPedidos) * 100 : null,
    fornecedoresNoPico,
    primeiroDia: serie.length > 0 ? String(serie[0].dia) : null,
    ultimoDia: serie.length > 0 ? String(serie[serie.length - 1].dia) : null,
    ultimoDiaComMovimento,
  };
}

/** Janela padrao da RPC: os ultimos 90 dias, inclusive hoje. */
export const DIAS_JANELA_PADRAO = 90;

function iso(data: Date): string {
  return data.toISOString().slice(0, 10);
}

export function periodoPadrao(hoje: Date = new Date()): { de: string; ate: string } {
  const inicio = new Date(hoje.getTime());
  inicio.setUTCDate(inicio.getUTCDate() - (DIAS_JANELA_PADRAO - 1));
  return { de: iso(inicio), ate: iso(hoje) };
}

/**
 * Dias corridos desde o ultimo pedido da serie. null quando a serie nunca teve
 * pedido — nesse caso nao existe atraso a reportar, existe serie vazia.
 */
export function diasSemMovimento(linhas: KpiSerieDia[], hoje: Date = new Date()): number | null {
  const { ultimoDiaComMovimento } = resumoSerie(linhas);
  if (!ultimoDiaComMovimento) return null;
  const ultimo = Date.parse(`${ultimoDiaComMovimento}T00:00:00Z`);
  if (Number.isNaN(ultimo)) return null;
  const hojeUtc = Date.parse(`${iso(hoje)}T00:00:00Z`);
  return Math.max(0, Math.round((hojeUtc - ultimo) / 86400000));
}

/** Acima disso a serie esta parada: a tela avisa em vez de exibir numero velho como atual. */
export const DIAS_SERIE_PARADA = 7;
