import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAuth } from '@/features/auth';
import { formatDateBR, parseLocalDate } from '@/lib/dateUtils';
import { fetchAllRows, resultadoFoiLimitado } from '@/lib/paginatedFetch';
import {
  deriveKpiSnapshot,
  type KpiSnapshot,
  type QuarterRow,
} from '@/components/compras/procurement-kpis/deriveKpiSnapshot';
import {
  aggregateEntities,
  buildComparisonTrend,
  buildCycleTrend,
  buildMonthlyTrend,
  calcularTailSpend,
  monthIndex,
  ordersPreviousMonthToDate,
  windowBases,
  type ComparisonPoint,
  type MonthlyPoint,
  type PedidoRow,
  type SolicitacaoRow,
} from './executiveDashboardDerive';

export type { ComparisonPoint, MonthlyPoint };

const QUARTER_LABELS = ['Q1', 'Q2', 'Q3', 'Q4'];

export interface ExecutiveMetrics {
  totalSpend: { value: number; target: number };
  savings: { value: number; target: number };
  savingsPercent: number;
  ordersThisMonth: { value: number; target: number };
  avgCycleTime: { value: number; target: number };
  supplierCount: { value: number; target: number };
  pendingApprovals: { value: number; urgent: number };
  overdueOrders: { value: number; critical: number };
  /** `value` = % de pedidos com fornecedor em contrato ativo; `contracted`/`total` = amostra real. */
  contractCompliance: { value: number; target: number; contracted: number; total: number };
  maverickSpend: { value: number; percentage: number };
  tailSpend: { value: number; percentage: number };
}

export interface CategorySpendItem {
  name: string;
  value: number;
  /** Gasto da categoria nos 6 meses anteriores; null quando não houve solicitação nessa janela. */
  previousValue: number | null;
  percentage: number;
  orders: number;
  supplier: string;
  risk: 'low' | 'medium' | 'high' | 'critical';
}

export interface SupplierItem {
  name: string;
  spend: number;
  previousSpend: number | null;
  orders: number;
  /** Economia (estimado - aprovado) das solicitações dos pedidos; null sem base. */
  savings: number | null;
  /** % de entregas no prazo (data_entrega <= data_previsao); null sem entrega medida. */
  compliance: number | null;
  categories: string[];
}

export interface BuyerItem {
  name: string;
  orders: number;
  previousOrders: number | null;
  savings: number | null;
  previousSavings: number | null;
  /** Dias médios entre criação e entrega; null sem pedido entregue. */
  avgCycle: number | null;
  /** % de entregas no prazo (data_entrega <= data_previsao); null sem entrega medida. */
  compliance: number | null;
  categories: string[];
  suppliers: string[];
}

export interface PendingItem {
  id: string;
  type: string;
  item: string;
  value: number;
  days: number;
  priority: string;
  category: string;
  supplier: string;
}

const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  // `toISOString()` devolve o dia em UTC: em Sao Paulo o dia 1o virava o ultimo
  // dia do mes anterior e o pedido emitido no dia 1o nao contava no mes.
  return formatDateBR(d, 'yyyy-MM-dd', '');
};

export interface ExecutiveDashboardOptions {
  periodDays?: number;
  /** Nome da categoria/fornecedor a aplicar nas séries dos gráficos (`chartMonthlyTrend`/`chartComparisonTrend`). */
  category?: string;
  supplier?: string;
}

export function useExecutiveDashboardData(options?: ExecutiveDashboardOptions) {
  const { organizationId } = useAuth();
  const periodDays = options?.periodDays && options.periodDays > 0 ? options.periodDays : null;
  const categoryFilter = options?.category && options.category !== 'all' ? options.category : null;
  const supplierFilter = options?.supplier && options.supplier !== 'all' ? options.supplier : null;
  const cutoffDate = useMemo(
    () => (periodDays ? new Date(Date.now() - periodDays * 86_400_000).toISOString().slice(0, 10) : null),
    [periodDays],
  );
  const scopeByDate = useMemo(() => {
    return <T,>(rows: T[], pick: (row: T) => string | null | undefined): T[] => {
      if (!cutoffDate) return rows;
      return rows.filter((row) => {
        const value = pick(row);
        return Boolean(value) && (value as string).slice(0, 10) >= cutoffDate;
      });
    };
  }, [cutoffDate]);

  const { data: pedidos, isLoading: l1 } = useQuery({
    queryKey: ['exec-pedidos', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<PedidoRow>('pedidos', 'id, status, valor_total, fornecedor_id, data_emissao, data_previsao, data_entrega, comprador_id, numero, created_at, solicitacao_id', {
        filters: [{ column: 'organization_id', operator: 'eq', value: organizationId }]
      });
    },
    select: (rows) => scopeByDate(rows, (r) => r.data_emissao || r.created_at),
    staleTime: 30_000,
  });

  const { data: solicitacoes, isLoading: l2 } = useQuery({
    queryKey: ['exec-solicitacoes', organizationId, cutoffDate],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<SolicitacaoRow>('solicitacoes', 'id, status, valor_estimado, valor_aprovado, created_at, data_conclusao, categoria_id, solicitante_id, fornecedor_id', {
        filters: [
          { column: 'organization_id', operator: 'eq', value: organizationId },
          ...(cutoffDate ? [{ column: 'created_at', operator: 'gte', value: cutoffDate }] : []),
        ]
      });
    },
    select: (rows) => scopeByDate(rows, (r) => r.created_at),
    staleTime: 30_000,
  });

  const { data: fornecedores, isLoading: l3 } = useQuery({
    queryKey: ['exec-fornecedores', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; razao_social: string; status: string; avaliacao: number | null }>('fornecedores', 'id, razao_social, status, avaliacao', {
        filters: [{ column: 'organization_id', operator: 'eq', value: organizationId }]
      });
    },
    staleTime: 60_000,
  });

  const { data: contracts, isLoading: l4 } = useQuery({
    queryKey: ['exec-contracts', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; status: string; supplier_id: string | null; total_value: number; start_date: string | null; end_date: string | null }>('contracts', 'id, status, supplier_id, total_value, start_date, end_date', {
        filters: [{ column: 'organization_id', operator: 'eq', value: organizationId }]
      });
    },
    staleTime: 60_000,
  });

  const { data: workflows, isLoading: l5 } = useQuery({
    queryKey: ['exec-workflows', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; status: string; prazo_limite: string | null; solicitacao_id: string | null; valor: number; categoria_id: string | null; created_at: string }>('approval_workflows', 'id, status, prazo_limite, solicitacao_id, valor, categoria_id, created_at', {
        filters: [{ column: 'organization_id', operator: 'eq', value: organizationId }]
      });
    },
    staleTime: 30_000,
  });

  const { data: categorias, isLoading: l6 } = useQuery({
    queryKey: ['exec-categorias', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; nome: string; cor: string | null }>('categorias', 'id, nome, cor', {
        filters: [{ column: 'organization_id', operator: 'eq', value: organizationId }]
      });
    },
    staleTime: 120_000,
  });

  const { data: profiles, isLoading: l7 } = useQuery({
    queryKey: ['exec-profiles', organizationId],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; user_id: string; full_name: string | null; email: string | null }>('profiles', 'id, user_id, full_name, email', {
        filters: [{ column: 'current_organization_id', operator: 'eq', value: organizationId }]
      });
    },
    staleTime: 120_000,
  });

  const { data: fiscalDocs, isLoading: l8 } = useQuery({
    queryKey: ['exec-fiscal-documents', organizationId, cutoffDate],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; status: string; reconciliation_status: string | null; valor_total: number | null; data_emissao: string | null }>('fiscal_documents', 'id, status, reconciliation_status, valor_total, data_emissao', {
        filters: [
          { column: 'organization_id', operator: 'eq', value: organizationId },
          ...(cutoffDate ? [{ column: 'data_emissao', operator: 'gte', value: cutoffDate }] : []),
        ]
      });
    },
    select: (rows) => scopeByDate(rows, (r) => r.data_emissao),
    staleTime: 60_000,
  });

  const { data: savingsRows, isLoading: l9 } = useQuery({
    queryKey: ['exec-savings-tracker', organizationId, cutoffDate],
    queryFn: () => {
      if (!organizationId) return [];
      return fetchAllRows<{ id: string; type: string; baseline_value: number | null; negotiated_value: number | null; actual_saving: number | null; realized_date: string | null }>('savings_tracker', 'id, type, baseline_value, negotiated_value, actual_saving, realized_date', {
        filters: [
          { column: 'tenant_id', operator: 'eq', value: organizationId },
          ...(cutoffDate ? [{ column: 'realized_date', operator: 'gte', value: cutoffDate }] : []),
        ]
      });
    },
    select: (rows) => scopeByDate(rows, (r) => r.realized_date),
    staleTime: 60_000,
  });

  const nameByUser = useMemo(() => {
    const map = new Map<string, string>();
    (profiles || []).forEach(p => {
      if (p.user_id) map.set(p.user_id, p.full_name || p.email || 'Usuário');
    });
    return map;
  }, [profiles]);

  const metrics = useMemo<ExecutiveMetrics>(() => {
    const ped = pedidos || [];
    const sol = solicitacoes || [];
    const forn = fornecedores || [];
    const cont = contracts || [];
    const wf = workflows || [];
    const monthStart = startOfMonth();
    const now = new Date().toISOString();

    const totalSpend = ped.reduce((sum, p) => sum + (Number(p.valor_total) || 0), 0);
    const totalEstimado = sol.reduce((sum, s) => sum + (Number(s.valor_estimado) || 0), 0);
    const totalAprovado = sol.reduce((sum, s) => sum + (Number(s.valor_aprovado) || 0), 0);
    const savings = totalEstimado > totalAprovado ? totalEstimado - totalAprovado : 0;
    const savingsPercent = totalEstimado > 0 ? (savings / totalEstimado) * 100 : 0;

    const ordersThisMonth = ped.filter(p => p.data_emissao >= monthStart).length;

    // Avg cycle time (days from creation to delivery)
    const delivered = ped.filter(p => p.data_entrega && p.created_at);
    const avgCycleTime = delivered.length > 0
      ? delivered.reduce((sum, p) => {
          // `data_entrega` e DATE e `created_at` e timestamptz: sem o dia local a
          // entrega no mesmo dia da criacao media quase um dia.
          const entrega = parseLocalDate(p.data_entrega);
          const diff = entrega === null ? 0 : (entrega.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24);
          return sum + diff;
        }, 0) / delivered.length
      : 0;

    const activeSuppliers = forn.filter(f => f.status === 'ativo').length;

    const pendingWf = wf.filter(w => w.status === 'pending');
    const urgentWf = pendingWf.filter(w => w.prazo_limite && w.prazo_limite < now);

    // `data_previsao` e coluna DATE: comparar com o dia de `toISOString()` (UTC)
    // fazia o pedido com previsao para hoje entrar como atrasado de madrugada.
    const nowDate = formatDateBR(new Date(), 'yyyy-MM-dd', '');
    const overdue = ped.filter(p => 
      p.data_previsao && p.data_previsao < nowDate && 
      !['entregue', 'cancelado'].includes(p.status)
    );
    const criticalOverdue = overdue.filter(p => {
      if (!p.data_previsao) return false;
      const previsao = parseLocalDate(p.data_previsao);
      const diff = previsao === null ? 0 : (new Date().getTime() - previsao.getTime()) / (1000 * 60 * 60 * 24);
      return diff > 7;
    });

    // Aderência a contrato medida nos PEDIDOS (quantos foram feitos em fornecedor
    // com contrato ativo), não na quantidade de contratos — antes era
    // "contratos ativos / contratos totais", que nada diz sobre aderência.
    const activeContractSupplierIdsForCompliance = new Set(
      cont.filter(c => c.status === 'active').map(c => c.supplier_id)
    );
    const totalOrdersForCompliance = ped.length;
    const contractedOrders = ped.filter(
      (p) => p.fornecedor_id && activeContractSupplierIdsForCompliance.has(p.fornecedor_id)
    ).length;
    const contractCompliance = totalOrdersForCompliance > 0
      ? Math.round((contractedOrders / totalOrdersForCompliance) * 100)
      : 0;

    // Maverick/tail spend: pedidos cujo fornecedor não tem contrato ativo.
    // No banco, contracts.supplier_id é TEXT linkado a fornecedores.id (UUID) — a
    // comparação textual é válida porque ambos usam a mesma representação UUID.
    const activeContractSupplierIds = new Set(
      cont.filter(c => c.status === 'active').map(c => c.supplier_id)
    );
    const offContractOrders = ped.filter(
      (p) => p.fornecedor_id && p.fornecedor_id !== null && !activeContractSupplierIds.has(p.fornecedor_id)
    );
    const maverickSpend = offContractOrders.reduce((sum, p) => sum + (Number(p.valor_total) || 0), 0);
    const maverickPercentage = totalSpend > 0 ? (maverickSpend / totalSpend) * 100 : 0;
    const tailSpendCalculado = calcularTailSpend(ped as PedidoRow[]);

    return {
      totalSpend: { value: totalSpend, target: totalSpend * 1.02 },
      savings: { value: savings, target: savings * 0.8 },
      savingsPercent: Math.round(savingsPercent * 10) / 10,
      ordersThisMonth: { value: ordersThisMonth, target: Math.max(ordersThisMonth, 10) },
      avgCycleTime: { value: Math.round(avgCycleTime * 10) / 10, target: 5.0 },
      supplierCount: { value: activeSuppliers, target: 50 },
      pendingApprovals: { value: pendingWf.length, urgent: urgentWf.length },
      overdueOrders: { value: overdue.length, critical: criticalOverdue.length },
      contractCompliance: {
        value: contractCompliance,
        target: 90,
        contracted: contractedOrders,
        total: totalOrdersForCompliance,
      },
      maverickSpend: { value: Math.round(maverickSpend), percentage: Math.round(maverickPercentage * 10) / 10 },
      // Tail spend e a cauda longa (pedidos pequenos avulsos), nao o valor fora
      // de contrato - que ja e maverickSpend. Antes eram o mesmo numero.
      tailSpend: { value: tailSpendCalculado.valor, percentage: tailSpendCalculado.percentual },
    };
  }, [pedidos, solicitacoes, fornecedores, contracts, workflows]);

  // Resumo derivado do banco, fora do ExecutiveMetrics (shape estável dos testes)
  const summary = useMemo(() => {
    const ped = pedidos || [];
    const cont = contracts || [];
    const forn = fornecedores || [];
    const totalSpend = ped.reduce((sum, p) => sum + (Number(p.valor_total) || 0), 0);

    const spendBySupplier = new Map<string, number>();
    ped.forEach((p) => {
      if (!p.fornecedor_id) return;
      spendBySupplier.set(p.fornecedor_id, (spendBySupplier.get(p.fornecedor_id) || 0) + (Number(p.valor_total) || 0));
    });
    const orderedSuppliers = [...spendBySupplier.entries()].sort((a, b) => b[1] - a[1]);
    const supplierNameById = new Map(forn.map(f => [f.id, f.razao_social]));
    const topSuppliersBySpend = orderedSuppliers.slice(0, 5).map(([id, value]) => ({
      name: supplierNameById.get(id) || 'Fornecedor',
      value,
    }));
    const top5Value = topSuppliersBySpend.reduce((sum, s) => sum + s.value, 0);
    const top5Concentration = totalSpend > 0 ? Math.round((top5Value / totalSpend) * 1000) / 10 : 0;

    // Pedidos sem contrato ativo, agrupados por categoria da solicitação de origem.
    const activeContractSupplierIds = new Set(
      cont.filter(c => c.status === 'active' && c.supplier_id).map(c => c.supplier_id as string)
    );
    const solById = new Map((solicitacoes || []).map(s => [s.id, s]));
    const catNameById = new Map((categorias || []).map(c => [c.id, c.nome]));
    const offContractByCategoryMap = new Map<string, number>();
    let maverickValue = 0;
    ped.forEach((p) => {
      if (!p.fornecedor_id || activeContractSupplierIds.has(p.fornecedor_id)) return;
      const value = Number(p.valor_total) || 0;
      maverickValue += value;
      const sol = p.solicitacao_id ? solById.get(p.solicitacao_id) : undefined;
      const catName = (sol?.categoria_id && catNameById.get(sol.categoria_id)) || 'Sem Categoria';
      offContractByCategoryMap.set(catName, (offContractByCategoryMap.get(catName) || 0) + value);
    });
    const offContractByCategory = [...offContractByCategoryMap.entries()].map(([name, value]) => ({ name, value }));

    const today = formatDateBR(new Date(), 'yyyy-MM-dd', '');
    const in30Days = formatDateBR(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd', '');

    return {
      totalSpend,
      activeContractCount: cont.filter(c => c.status === 'active').length,
      totalContractCount: cont.length,
      topSuppliersBySpend,
      top5Concentration,
      top5ConcentrationValue: top5Value,
      maverickSpend: Math.round(maverickValue),
      maverickPercentage: totalSpend > 0 ? Math.round((maverickValue / totalSpend) * 1000) / 10 : 0,
      offContractByCategory,
      expiringContractCount: cont.filter(c => c.status === 'active' && c.end_date && c.end_date >= today && c.end_date <= in30Days).length,
      expiredContractCount: cont.filter(c => c.end_date && c.end_date < today).length,
    };
  }, [pedidos, solicitacoes, fornecedores, contracts, categorias]);

  // Gasto por categoria: solicitações dos últimos 6 meses contra os 6 meses anteriores
  // (mesma janela do comparisonTrend). Sem solicitação na janela anterior, previousValue é null.
  const spendByCategory = useMemo<CategorySpendItem[]>(() => {
    const sol = solicitacoes || [];
    const cats = categorias || [];
    const ped = pedidos || [];
    const forn = fornecedores || [];
    const catMap = new Map(cats.map(c => [c.id, { nome: c.nome, cor: c.cor }]));
    const supplierNameById = new Map(forn.map(f => [f.id, f.razao_social]));
    const { current, previous } = windowBases(new Date());

    const byCategory: Record<string, { value: number; orders: number; prev: number; prevOrders: number }> = {};
    sol.forEach(s => {
      const idx = monthIndex(s.created_at);
      const isCurrent = idx >= current && idx < current + 6;
      const isPrevious = idx >= previous && idx < current;
      if (!isCurrent && !isPrevious) return;
      const catName = s.categoria_id && catMap.has(s.categoria_id)
        ? catMap.get(s.categoria_id)!.nome
        : 'Sem Categoria';
      const amount = (Number(s.valor_aprovado ?? s.valor_estimado) || 0);
      const acc = byCategory[catName] || { value: 0, orders: 0, prev: 0, prevOrders: 0 };
      if (isCurrent) {
        acc.value += amount;
        acc.orders += 1;
      } else {
        acc.prev += amount;
        acc.prevOrders += 1;
      }
      byCategory[catName] = acc;
    });

    const current6m = Object.entries(byCategory).filter(([, c]) => c.orders > 0);
    const total = current6m.reduce((sum, [, c]) => sum + c.value, 0) || 1;

    return current6m
      .map(([name, c]) => {
        const supplier = ped.find(p => p.fornecedor_id) ? (supplierNameById.get(ped.find(p => p.fornecedor_id)!.fornecedor_id!) || 'Fornecedor') : 'Fornecedor';
        return {
          name,
          value: Math.round(c.value),
          previousValue: c.prevOrders > 0 ? Math.round(c.prev) : null,
          percentage: Math.round((c.value / total) * 1000) / 10,
          orders: c.orders,
          supplier,
          risk: c.value / total > 0.3 ? ('critical' as const) : c.value / total > 0.15 ? ('high' as const) : c.value / total > 0.08 ? ('medium' as const) : ('low' as const),
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [solicitacoes, categorias, pedidos, fornecedores]);

  // Top suppliers by volume (últimos 6 meses; anterior = 6 meses antes). Economia, ciclo e
  // pontualidade saem dos pedidos/solicitações do próprio fornecedor; sem base, null.
  const topSuppliers = useMemo<SupplierItem[]>(() => {
    const ped = pedidos || [];
    const sol = solicitacoes || [];
    const forn = fornecedores || [];
    const catMap = new Map((categorias || []).map(c => [c.id, c.nome]));
    const supplierNameById = new Map(forn.map(f => [f.id, f.razao_social]));

    // Categorias atendidas por fornecedor (via solicitacoes, que ligam fornecedor_id + categoria_id)
    const catsBySupplier: Record<string, Set<string>> = {};
    sol.forEach(s => {
      if (!s.fornecedor_id || !s.categoria_id) return;
      if (!catsBySupplier[s.fornecedor_id]) catsBySupplier[s.fornecedor_id] = new Set<string>();
      catsBySupplier[s.fornecedor_id].add(catMap.get(s.categoria_id) || 'Sem Categoria');
    });

    const bySupplier = aggregateEntities(ped, p => p.fornecedor_id, sol, new Date());
    const roundOrNull = (v: number | null) => (v === null ? null : Math.round(v));

    return [...bySupplier.entries()]
      .map(([fid, v]) => ({
        name: supplierNameById.get(fid) || 'Fornecedor',
        spend: Math.round(v.spend),
        previousSpend: roundOrNull(v.previousSpend),
        orders: v.orders,
        savings: roundOrNull(v.savings),
        compliance: v.compliance,
        categories: Array.from(catsBySupplier[fid] || new Set<string>()).slice(0, 4),
      }))
      .sort((a, b) => b.spend - a.spend)
      .slice(0, 5);
  }, [pedidos, solicitacoes, fornecedores, categorias]);

  // Séries mensais (6 meses): gasto por data_emissao, economia = estimado - aprovado por mês da solicitação.
  const monthlyTrend = useMemo<MonthlyPoint[]>(
    () => buildMonthlyTrend(pedidos || [], solicitacoes || [], new Date()),
    [pedidos, solicitacoes],
  );

  // Comparison trend: current vs previous 6-month window
  const comparisonTrend = useMemo<ComparisonPoint[]>(
    () => buildComparisonTrend(pedidos || [], solicitacoes || [], new Date()),
    [pedidos, solicitacoes],
  );

  // Séries dos gráficos com o filtro de categoria/fornecedor aplicado sobre os pedidos e
  // solicitações reais (antes era um multiplicador fixo de 40%/30% do total).
  const { chartMonthlyTrend, chartComparisonTrend } = useMemo(() => {
    if (!categoryFilter && !supplierFilter) {
      return { chartMonthlyTrend: monthlyTrend, chartComparisonTrend: comparisonTrend };
    }
    const ped = pedidos || [];
    const sol = solicitacoes || [];
    const solById = new Map(sol.map(s => [s.id, s]));
    const catNameById = new Map((categorias || []).map(c => [c.id, c.nome]));
    const supplierNameById = new Map((fornecedores || []).map(f => [f.id, f.razao_social]));
    const categoryOf = (s: SolicitacaoRow | undefined) => (s?.categoria_id && catNameById.get(s.categoria_id)) || 'Sem Categoria';
    const supplierOf = (id: string | null) => (id ? supplierNameById.get(id) || 'Fornecedor' : null);

    const pedFiltered = ped.filter(p =>
      (!supplierFilter || supplierOf(p.fornecedor_id) === supplierFilter) &&
      (!categoryFilter || categoryOf(p.solicitacao_id ? solById.get(p.solicitacao_id) : undefined) === categoryFilter),
    );
    const solFiltered = sol.filter(s =>
      (!supplierFilter || supplierOf(s.fornecedor_id) === supplierFilter) &&
      (!categoryFilter || categoryOf(s) === categoryFilter),
    );
    const now = new Date();
    return {
      chartMonthlyTrend: buildMonthlyTrend(pedFiltered, solFiltered, now),
      chartComparisonTrend: buildComparisonTrend(pedFiltered, solFiltered, now),
    };
  }, [categoryFilter, supplierFilter, monthlyTrend, comparisonTrend, pedidos, solicitacoes, categorias, fornecedores]);

  // Dias médios de ciclo por mês de entrega (alimenta o KPI de ciclo de compra).
  const cycleTrend = useMemo(() => buildCycleTrend(pedidos || [], new Date()), [pedidos]);

  // Base real do card "Pedidos no mês": pedidos do mês anterior até o mesmo dia.
  const ordersLastMonthToDate = useMemo(
    () => ordersPreviousMonthToDate(pedidos || [], new Date()),
    [pedidos],
  );

  // Buyer performance (últimos 6 meses; anterior = 6 meses antes)
  const buyerPerformance = useMemo<BuyerItem[]>(() => {
    const ped = pedidos || [];
    const catMap = new Map((categorias || []).map(c => [c.id, c.nome]));
    const fornMap = new Map((fornecedores || []).map(f => [f.id, f.razao_social]));
    const byBuyer = aggregateEntities(
      ped,
      p => p.comprador_id,
      solicitacoes || [],
      new Date(),
      p => (p.fornecedor_id ? fornMap.get(p.fornecedor_id) || 'Fornecedor' : null),
    );
    const solCatByUser: Record<string, Set<string>> = {};
    (solicitacoes || []).forEach(s => {
      if (s.solicitante_id && s.categoria_id) {
        if (!solCatByUser[s.solicitante_id]) solCatByUser[s.solicitante_id] = new Set();
        solCatByUser[s.solicitante_id].add(catMap.get(s.categoria_id) || 'Sem Categoria');
      }
    });
    const roundOrNull = (v: number | null) => (v === null ? null : Math.round(v));

    return [...byBuyer.entries()]
      .map(([uid, v]) => ({
        name: nameByUser.get(uid) || 'Usuário',
        orders: v.orders,
        previousOrders: v.previousOrders,
        savings: roundOrNull(v.savings),
        previousSavings: roundOrNull(v.previousSavings),
        avgCycle: v.avgCycle,
        compliance: v.compliance,
        categories: Array.from(solCatByUser[uid] || new Set<string>()).slice(0, 4),
        suppliers: Array.from(v.suppliers).slice(0, 4),
      }))
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 5);
  }, [pedidos, solicitacoes, categorias, fornecedores, nameByUser]);

  // Pending items: workflows pending/urgent + pedidos atrasados
  const pendingItems = useMemo<PendingItem[]>(() => {
    const wf = workflows || [];
    const ped = pedidos || [];
    const fornMap = new Map((fornecedores || []).map(f => [f.id, f.razao_social]));
    const catMap = new Map((categorias || []).map(c => [c.id, c.nome]));
    // `data_previsao` e coluna DATE: comparar com o dia de `toISOString()` (UTC)
    // fazia o pedido com previsao para hoje entrar como atrasado de madrugada.
    const nowDate = formatDateBR(new Date(), 'yyyy-MM-dd', '');
    const items: PendingItem[] = [];

    wf.filter(w => w.status === 'pending').forEach(w => {
      const days = Math.max(0, Math.round((new Date().getTime() - new Date(w.created_at || Date.now()).getTime()) / (1000 * 60 * 60 * 24)));
      items.push({
        id: w.id.slice(0, 8),
        type: 'Aprovação',
        item: `Workflow ${w.id.slice(0, 6)}`,
        value: Number(w.valor) || 0,
        days,
        priority: w.prazo_limite && w.prazo_limite < new Date().toISOString() ? 'critical' : days > 2 ? 'high' : 'medium',
        category: (w.categoria_id && catMap.get(w.categoria_id)) || 'Sem Categoria',
        supplier: '—',
      });
    });

    ped.filter(p => p.data_previsao && p.data_previsao < nowDate && !['entregue', 'cancelado'].includes(p.status)).forEach(p => {
      const previsao = parseLocalDate(p.data_previsao);
      const diff = previsao === null ? 0 : (new Date().getTime() - previsao.getTime()) / (1000 * 60 * 60 * 24);
      items.push({
        id: p.numero || p.id.slice(0, 8),
        type: 'Pedido Atrasado',
        item: `PO ${p.numero || ''} `.trim(),
        value: Number(p.valor_total) || 0,
        days: Math.max(0, Math.round(diff)),
        priority: diff > 7 ? 'critical' : 'high',
        category: '—',
        supplier: (p.fornecedor_id && fornMap.get(p.fornecedor_id)) || '—',
      });
    });

    return items.sort((a, b) => {
      const prio = { critical: 0, high: 1, medium: 2, low: 3 };
      return (prio[a.priority as keyof typeof prio] ?? 9) - (prio[b.priority as keyof typeof prio] ?? 9);
    });
  }, [workflows, pedidos, fornecedores, categorias]);

  const allCategories = spendByCategory.map(c => c.name);
  const allSuppliers = Array.from(new Set(topSuppliers.map(s => s.name)));

  // Snapshot dos KPIs avançados, 100% derivado do banco (sem baseline fictício).
  const kpiSnapshot = useMemo<KpiSnapshot>(() => {
    const docs = fiscalDocs || [];
    const savingsList = savingsRows || [];
    const totalInvoices = docs.length;
    const reconciledInvoices = docs.filter(d => d.reconciliation_status === 'reconciled').length;

    // Realizado por trimestre a partir de savings_tracker (usa realized_date; sem data cai no trimestre corrente).
    const now = new Date();
    const quarterOf = (iso: string | null) => {
      const d = iso ? new Date(iso) : now;
      if (Number.isNaN(d.getTime())) return now.getFullYear() * 4 + Math.floor(now.getMonth() / 3);
      return d.getFullYear() * 4 + Math.floor(d.getMonth() / 3);
    };
    const currentQuarter = quarterOf(null);
    const quarterKeys = [3, 2, 1, 0].map(offset => currentQuarter - offset);
    const realizedByQuarter = new Map<number, number>();
    let savingsActual = 0;
    savingsList.forEach(row => {
      const amount = Number(row.actual_saving) || 0;
      savingsActual += amount;
      const key = quarterOf(row.realized_date);
      realizedByQuarter.set(key, (realizedByQuarter.get(key) || 0) + amount);
    });
    const projectedPerQuarter = Math.round((metrics.savings.value + savingsActual) / 4);
    const savingsByQuarter: QuarterRow[] = quarterKeys.map((key, index) => ({
      quarter: QUARTER_LABELS[index],
      projected: projectedPerQuarter,
      realized: Math.round(realizedByQuarter.get(key) || 0),
    }));

    return deriveKpiSnapshot({
      totalSpend: summary.totalSpend,
      maverickSpend: summary.maverickSpend,
      maverickPercentage: summary.maverickPercentage,
      offContractByCategory: summary.offContractByCategory,
      contractCompliancePct: metrics.contractCompliance.value,
      activeContractCount: summary.activeContractCount,
      totalContractCount: summary.totalContractCount,
      expiringContractCount: summary.expiringContractCount,
      expiredContractCount: summary.expiredContractCount,
      avgCycleDays: metrics.avgCycleTime.value,
      cycleTrend,
      savings: metrics.savings.value,
      savingsPercent: metrics.savingsPercent,
      top5Concentration: summary.top5Concentration,
      topSuppliersBySpend: summary.topSuppliersBySpend,
      invoicesTotal: totalInvoices,
      invoicesReconciled: reconciledInvoices,
      savingsBaseline: metrics.savings.value,
      savingsActual,
      savingsByQuarter,
    });
  }, [fiscalDocs, savingsRows, summary, metrics, cycleTrend]);

  const loading = l1 || l2 || l3 || l4 || l5 || l6 || l7 || l8 || l9;

  // fetchAllRows para no teto de linhas; sem isto o painel exibia o recorte
  // como se fosse o total do periodo.
  const recorteAtingido = useMemo(
    () =>
      resultadoFoiLimitado(
        pedidos, solicitacoes, fornecedores, contracts, workflows, categorias, profiles, fiscalDocs, savingsRows,
      ),
    [pedidos, solicitacoes, fornecedores, contracts, workflows, categorias, profiles, fiscalDocs, savingsRows],
  );

  return {
    metrics,
    kpiSnapshot,
    spendByCategory,
    topSuppliers,
    monthlyTrend,
    comparisonTrend,
    chartMonthlyTrend,
    chartComparisonTrend,
    ordersLastMonthToDate,
    buyerPerformance,
    pendingItems,
    allCategories,
    allSuppliers,
    topSuppliersBySpend: summary.topSuppliersBySpend,
    top5Concentration: summary.top5Concentration,
    activeContractCount: summary.activeContractCount,
    totalContractCount: summary.totalContractCount,
    loading,
    recorteAtingido,
  };
}
