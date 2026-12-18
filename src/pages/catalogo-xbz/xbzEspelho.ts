/**
 * Regras puras da aba "Espelho": a leitura da tabela `xbz_pedidos`, alimentada
 * pelo cron `xbz-sync-pedidos-30min`. Medido em producao em 06/12/2026: 217
 * linhas espelhadas, ultima sincronizacao 04/12 15:57 UTC -- e nenhuma tela do
 * sistema lia essa tabela. A aba "Pedidos" consulta a API da XBZ ao vivo, logo
 * nao mostra nada quando o fornecedor esta fora e nao expoe nota fiscal,
 * transportadora nem status de retirada, que so existem no espelho.
 */

export interface XbzPedidoEspelho {
  pedido_numero: string | null;
  ordem_de_compra: string | null;
  data_emissao: string | null;
  id_status: number | null;
  status_logistico: string | null;
  lote_debito_status_cliente: string | null;
  pago: boolean | null;
  valor_total: number | string | null;
  nota_fiscal: string | null;
  entrega_tipo_nome: string | null;
  transportadora_nome: string | null;
  pronto_para_retirada: boolean | null;
  last_synced_at: string | null;
}

export type FiltroPagamentoEspelho = 'todos' | 'pago' | 'pendente';

/** `valor_total` chega como string quando o PostgREST serializa numeric. */
export function valorEspelho(valor: number | string | null | undefined): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== 'string' || !valor.trim()) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

/** A XBZ manda o status em varias linhas ("RETIRADO...\nDATA: ..."); a tabela mostra uma. */
export function statusEspelhoLinha(status: string | null | undefined): string {
  if (typeof status !== 'string') return '';
  return status.split('\n').map((p) => p.trim()).filter(Boolean).join(' · ');
}

export function filtrarEspelho(
  pedidos: XbzPedidoEspelho[],
  { busca, pagamento }: { busca: string; pagamento: FiltroPagamentoEspelho },
): XbzPedidoEspelho[] {
  const termo = busca.trim().toLowerCase();
  return pedidos.filter((p) => {
    if (pagamento === 'pago' && p.pago !== true) return false;
    if (pagamento === 'pendente' && p.pago === true) return false;
    if (!termo) return true;
    return `${p.pedido_numero ?? ''} ${p.ordem_de_compra ?? ''} ${p.nota_fiscal ?? ''}`
      .toLowerCase()
      .includes(termo);
  });
}

export interface ResumoEspelho {
  total: number;
  pagos: number;
  pendentes: number;
  prontosParaRetirada: number;
  comNotaFiscal: number;
  valorTotal: number;
  /** Sincronizacao mais recente entre as linhas, ou null quando o espelho esta vazio. */
  ultimaSincronizacao: string | null;
}

export function resumoEspelho(pedidos: XbzPedidoEspelho[]): ResumoEspelho {
  let valorTotal = 0;
  let ultima: number | null = null;
  for (const p of pedidos) {
    valorTotal += valorEspelho(p.valor_total) ?? 0;
    const ts = p.last_synced_at ? Date.parse(p.last_synced_at) : NaN;
    if (!Number.isNaN(ts) && (ultima === null || ts > ultima)) ultima = ts;
  }
  return {
    total: pedidos.length,
    pagos: pedidos.filter((p) => p.pago === true).length,
    pendentes: pedidos.filter((p) => p.pago !== true).length,
    prontosParaRetirada: pedidos.filter((p) => p.pronto_para_retirada === true).length,
    comNotaFiscal: pedidos.filter((p) => Boolean(p.nota_fiscal?.trim())).length,
    valorTotal,
    ultimaSincronizacao: ultima === null ? null : new Date(ultima).toISOString(),
  };
}

/** Horas desde a ultima sincronizacao; null quando nao ha espelho. */
export function horasDesdeSincronizacao(iso: string | null, agora: number = Date.now()): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  return (agora - ts) / 3_600_000;
}

/**
 * O cron roda a cada 30 min. Acima de 2h sem sincronizar, o espelho esta velho
 * e a tela precisa dizer isso em vez de apresentar o dado como atual.
 */
export const ESPELHO_HORAS_LIMITE = 2;

export function espelhoDesatualizado(iso: string | null, agora: number = Date.now()): boolean {
  const horas = horasDesdeSincronizacao(iso, agora);
  return horas !== null && horas > ESPELHO_HORAS_LIMITE;
}
