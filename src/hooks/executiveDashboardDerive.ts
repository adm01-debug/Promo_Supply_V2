
// Cálculos puros do painel executivo, todos a partir de pedidos/solicitações reais.
// Sem multiplicador, sem baseline inventado: quando não há base, o resultado é null
// e a tela mostra traço em vez de um número.

export const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export const WINDOW_MONTHS = 6;

export interface PedidoRow {
  id: string;
  status: string;
  valor_total: number;
  fornecedor_id: string | null;
  data_emissao: string;
  data_previsao: string | null;
  data_entrega: string | null;
  comprador_id: string | null;
  numero: string;
  created_at: string;
  solicitacao_id: string | null;
}

export interface SolicitacaoRow {
  id: string;
  status: string;
  valor_estimado: number | null;
  valor_aprovado: number | null;
  created_at: string;
  data_conclusao: string | null;
  categoria_id: string | null;
  solicitante_id: string | null;
  fornecedor_id: string | null;
}

export interface MonthlyPoint {
  month: string;
  spend: number;
  savings: number;
  orders: number;
}

export interface ComparisonPoint {
  month: string;
  currentSpend: number;
  previousSpend: number;
  currentSavings: number;
  previousSavings: number;
}

/** Índice absoluto de mês (ano*12+mês) a partir do prefixo AAAA-MM do texto ISO, sem depender do fuso. */
export function monthIndex(iso: string): number {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1) return Number.NaN;
  return year * 12 + (month - 1);
}

/** Primeiro mês da janela atual (últimos 6 meses, incluindo o corrente) e da janela anterior de mesmo tamanho. */
export function windowBases(now: Date): { current: number; previous: number } {
  const current = now.getFullYear() * 12 + now.getMonth() - (WINDOW_MONTHS - 1);
  return { current, previous: current - WINDOW_MONTHS };
}

const inWindow = (idx: number, base: number) => idx >= base && idx < base + WINDOW_MONTHS;

export function percentChange(current: number, previous: number | null): number | null {
  if (previous === null || !(previous > 0)) return null;
  return ((current - previous) / previous) * 100;
}

export const pedidoDate = (p: Pick<PedidoRow, 'data_emissao' | 'created_at'>) => p.data_emissao || p.created_at;

/** Economia da solicitação: estimado - aprovado, nunca negativa (mesma regra de metrics.savings). */
export function savingOfSolicitacao(s: Pick<SolicitacaoRow, 'valor_estimado' | 'valor_aprovado'>): number {
  const est = Number(s.valor_estimado) || 0;
  const apr = Number(s.valor_aprovado ?? s.valor_estimado) || 0;
  return est > apr ? est - apr : 0;
}

/** Só há economia medida quando a solicitação tem estimado E aprovado. */
export const hasSavingBase = (s: Pick<SolicitacaoRow, 'valor_estimado' | 'valor_aprovado'>) =>
  s.valor_estimado != null && s.valor_aprovado != null;

/**
 * Dias entre a criacao e a entrega do pedido; null sem entrega ou com data invalida.
 * `data_entrega` e DATE (sem hora) e `created_at` tem hora: a conta roda sobre o
 * dia civil da entrega para nao depender do fuso de quem abre a tela.
 */
export function cycleDays(p: Pick<PedidoRow, 'data_entrega' | 'created_at'>): number | null {
  if (!p.data_entrega || !p.created_at) return null;
  // Subtrai meio-dia dos dois lados: em Sao Paulo `new Date("AAAA-MM-DD")` e 21h
  // do dia anterior, o que deixava meia diaria na media (6,125 dias no lugar de 6),
  // sem depender da hora de `created_at` nem do fuso de quem abre a tela.
  const entrega = new Date(`${p.data_entrega.slice(0, 10)}T12:00:00Z`).getTime();
  const criacao = new Date(p.created_at).getTime();
  if (!Number.isFinite(entrega) || !Number.isFinite(criacao)) return null;
  const days = (entrega - criacao) / 86_400_000 - 0.5;
  return Number.isFinite(days) ? days : null;
}

/** true = entregue no prazo; null = sem previsão ou sem entrega (não entra na conta). */
export function entregueNoPrazo(p: Pick<PedidoRow, 'data_previsao' | 'data_entrega'>): boolean | null {
  if (!p.data_previsao || !p.data_entrega) return null;
  return p.data_entrega.slice(0, 10) <= p.data_previsao.slice(0, 10);
}

export interface EntityAgg {
  spend: number;
  orders: number;
  previousSpend: number | null;
  previousOrders: number | null;
  savings: number | null;
  previousSavings: number | null;
  avgCycle: number | null;
  compliance: number | null;
  suppliers: Set<string>;
}

interface Acc {
  spend: number;
  orders: number;
  prevSpend: number;
  prevOrders: number;
  cycles: number[];
  onTime: number;
  onTimeTotal: number;
  saving: number;
  hasSaving: boolean;
  prevSaving: number;
  hasPrevSaving: boolean;
  seenSol: Set<string>;
  seenPrevSol: Set<string>;
  suppliers: Set<string>;
}

/**
 * Agrupa pedidos por entidade (fornecedor ou comprador) nas duas janelas de 6 meses.
 * O "atual" e o "anterior" saem da mesma tabela, com a mesma regra; sem pedido na
 * janela anterior o anterior é null (a tela esconde a variação).
 */
export function aggregateEntities(
  pedidos: PedidoRow[],
  keyOf: (p: PedidoRow) => string | null,
  solicitacoes: SolicitacaoRow[],
  now: Date,
  supplierNameOf: (p: PedidoRow) => string | null = () => null,
): Map<string, EntityAgg> {
  const { current, previous } = windowBases(now);
  const solById = new Map(solicitacoes.map((s) => [s.id, s]));
  const acc = new Map<string, Acc>();

  for (const p of pedidos) {
    const key = keyOf(p);
    if (!key) continue;
    const idx = monthIndex(pedidoDate(p));
    const isCurrent = inWindow(idx, current);
    const isPrevious = !isCurrent && inWindow(idx, previous);
    if (!isCurrent && !isPrevious) continue;

    const a: Acc = acc.get(key) ?? {
      spend: 0, orders: 0, prevSpend: 0, prevOrders: 0, cycles: [], onTime: 0, onTimeTotal: 0,
      saving: 0, hasSaving: false, prevSaving: 0, hasPrevSaving: false,
      seenSol: new Set<string>(), seenPrevSol: new Set<string>(), suppliers: new Set<string>(),
    };
    const value = Number(p.valor_total) || 0;
    const sol = p.solicitacao_id ? solById.get(p.solicitacao_id) : undefined;

    if (isCurrent) {
      a.spend += value;
      a.orders += 1;
      const days = cycleDays(p);
      if (days !== null) a.cycles.push(days);
      const flag = entregueNoPrazo(p);
      if (flag !== null) {
        a.onTimeTotal += 1;
        if (flag) a.onTime += 1;
      }
      const supplier = supplierNameOf(p);
      if (supplier) a.suppliers.add(supplier);
      if (sol && hasSavingBase(sol) && !a.seenSol.has(sol.id)) {
        a.seenSol.add(sol.id);
        a.saving += savingOfSolicitacao(sol);
        a.hasSaving = true;
      }
    } else {
      a.prevSpend += value;
      a.prevOrders += 1;
      if (sol && hasSavingBase(sol) && !a.seenPrevSol.has(sol.id)) {
        a.seenPrevSol.add(sol.id);
        a.prevSaving += savingOfSolicitacao(sol);
        a.hasPrevSaving = true;
      }
    }
    acc.set(key, a);
  }

  const out = new Map<string, EntityAgg>();
  acc.forEach((a, key) => {
    if (a.orders === 0) return;
    out.set(key, {
      spend: a.spend,
      orders: a.orders,
      previousSpend: a.prevOrders > 0 ? a.prevSpend : null,
      previousOrders: a.prevOrders > 0 ? a.prevOrders : null,
      savings: a.hasSaving ? a.saving : null,
      previousSavings: a.hasPrevSaving ? a.prevSaving : null,
      avgCycle: a.cycles.length > 0 ? Math.round((a.cycles.reduce((s, d) => s + d, 0) / a.cycles.length) * 10) / 10 : null,
      compliance: a.onTimeTotal > 0 ? Math.round((a.onTime / a.onTimeTotal) * 100) : null,
      suppliers: a.suppliers,
    });
  });
  return out;
}

export function buildMonthlyTrend(pedidos: PedidoRow[], solicitacoes: SolicitacaoRow[], now: Date): MonthlyPoint[] {
  const { current } = windowBases(now);
  const buckets: MonthlyPoint[] = [];
  for (let i = 0; i < WINDOW_MONTHS; i++) {
    buckets.push({ month: MONTH_LABELS[(current + i) % 12], spend: 0, savings: 0, orders: 0 });
  }
  pedidos.forEach((p) => {
    const idx = monthIndex(pedidoDate(p)) - current;
    if (idx >= 0 && idx < WINDOW_MONTHS) {
      buckets[idx].spend += Number(p.valor_total) || 0;
      buckets[idx].orders += 1;
    }
  });
  solicitacoes.forEach((s) => {
    const idx = monthIndex(s.created_at) - current;
    if (idx >= 0 && idx < WINDOW_MONTHS) buckets[idx].savings += savingOfSolicitacao(s);
  });
  return buckets.map((b) => ({ ...b, spend: Math.round(b.spend), savings: Math.round(b.savings) }));
}

export function buildComparisonTrend(pedidos: PedidoRow[], solicitacoes: SolicitacaoRow[], now: Date): ComparisonPoint[] {
  const { current, previous } = windowBases(now);
  const buckets: ComparisonPoint[] = [];
  for (let i = 0; i < WINDOW_MONTHS; i++) {
    buckets.push({ month: MONTH_LABELS[(current + i) % 12], currentSpend: 0, previousSpend: 0, currentSavings: 0, previousSavings: 0 });
  }
  pedidos.forEach((p) => {
    const idx = monthIndex(pedidoDate(p));
    const value = Number(p.valor_total) || 0;
    if (idx - current >= 0 && idx - current < WINDOW_MONTHS) buckets[idx - current].currentSpend += value;
    if (idx - previous >= 0 && idx - previous < WINDOW_MONTHS) buckets[idx - previous].previousSpend += value;
  });
  solicitacoes.forEach((s) => {
    const idx = monthIndex(s.created_at);
    const saving = savingOfSolicitacao(s);
    if (idx - current >= 0 && idx - current < WINDOW_MONTHS) buckets[idx - current].currentSavings += saving;
    if (idx - previous >= 0 && idx - previous < WINDOW_MONTHS) buckets[idx - previous].previousSavings += saving;
  });
  return buckets.map((b) => ({
    ...b,
    currentSpend: Math.round(b.currentSpend),
    previousSpend: Math.round(b.previousSpend),
    currentSavings: Math.round(b.currentSavings),
    previousSavings: Math.round(b.previousSavings),
  }));
}

/** Dias médios de ciclo por mês de ENTREGA nos últimos 6 meses; mês sem entrega fica de fora (não vira 0). */
export function buildCycleTrend(pedidos: PedidoRow[], now: Date): Array<{ month: string; days: number }> {
  const { current } = windowBases(now);
  const sums = Array.from({ length: WINDOW_MONTHS }, () => ({ total: 0, count: 0 }));
  pedidos.forEach((p) => {
    const days = cycleDays(p);
    if (days === null || !p.data_entrega) return;
    const idx = monthIndex(p.data_entrega) - current;
    if (idx >= 0 && idx < WINDOW_MONTHS) {
      sums[idx].total += days;
      sums[idx].count += 1;
    }
  });
  const rows: Array<{ month: string; days: number }> = [];
  sums.forEach((s, i) => {
    if (s.count > 0) rows.push({ month: MONTH_LABELS[(current + i) % 12], days: Math.round((s.total / s.count) * 10) / 10 });
  });
  return rows;
}

/** Pedidos emitidos no mês anterior até o mesmo dia do mês corrente; null se o mês anterior não tem pedido. */
export function ordersPreviousMonthToDate(pedidos: PedidoRow[], now: Date): number | null {
  const previousMonth = now.getFullYear() * 12 + now.getMonth() - 1;
  const day = now.getDate();
  let inMonth = 0;
  let upToDay = 0;
  pedidos.forEach((p) => {
    if (!p.data_emissao || monthIndex(p.data_emissao) !== previousMonth) return;
    inMonth += 1;
    if (Number(p.data_emissao.slice(8, 10)) <= day) upToDay += 1;
  });
  return inMonth > 0 ? upToDay : null;
}

/**
 * Limite (R$) por pedido abaixo do qual a compra conta como cauda longa.
 * Tail spend e compra pequena e avulsa: nao passa por contrato nem por cotacao
 * relevante, entao custa caro em processo proporcionalmente ao valor.
 * Nao confundir com maverick spend (valor fora de contrato, de qualquer tamanho).
 */
export const TAIL_SPEND_LIMITE = 5000;

/** Valor e participacao das compras pequenas avulsas (pedidos abaixo de TAIL_SPEND_LIMITE). */
export function calcularTailSpend(pedidos: PedidoRow[]): { valor: number; percentual: number } {
  const total = pedidos.reduce((s, p) => s + (Number(p.valor_total) || 0), 0);
  const valor = pedidos.reduce((s, p) => {
    const v = Number(p.valor_total) || 0;
    return v > 0 && v < TAIL_SPEND_LIMITE ? s + v : s;
  }, 0);
  return {
    valor: Math.round(valor),
    percentual: total > 0 ? Math.round((valor / total) * 1000) / 10 : 0,
  };
}