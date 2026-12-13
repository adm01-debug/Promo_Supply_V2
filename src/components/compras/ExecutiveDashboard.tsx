import { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccountFilters } from '@/hooks/useAccountFilters';
import { useClearFiltersFlow } from '@/hooks/useClearFiltersFlow';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useDashboardFilters, DashboardFilter } from '@/hooks/useDashboardFilters';
import { PurchaseClimateWidget } from './PurchaseClimateWidget';
import {
  DollarSign, TrendingUp, ShoppingCart, Target, GitCompare, Download,
  ShieldCheck, Brain, Sparkles, AlertTriangle
} from 'lucide-react';
import { useExecutiveDashboardData, type ExecutiveMetrics } from '@/hooks/useExecutiveDashboardData';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { ElitePageWrapper } from '@/components/organisms/ElitePageWrapper';
import { EliteButton } from '@/components/atoms/EliteButton';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { exportToCSV } from '@/lib/exportData';

import {
  calculateChange,
  type DrillDownData
} from './executive/executiveDashboardData';
import { ExecutiveMetricCard } from './executive/ExecutiveMetricCard';
import { ExecutiveFiltersBar } from './executive/ExecutiveFiltersBar';
import { ExecutiveChartsRow } from './executive/ExecutiveChartsRow';
import { ExecutiveTablesRow } from './executive/ExecutiveTablesRow';
import { ExecutivePendingActions } from './executive/ExecutivePendingActions';
import { ExecutiveDrillDownModal } from './executive/ExecutiveDrillDownModal';
import { PriceVarianceAnalysis } from './executive/PriceVarianceAnalysis';
import { KraljicMatrix } from './executive/KraljicMatrix';
import { ExecutiveAIInsights } from './executive/ExecutiveAIInsights';
import { BulkPlanningConsole } from './BulkPlanningConsole';

export const ExecutiveDashboard = () => {
  const navigate = useNavigate();
  const [drillDown, setDrillDown] = useState<DrillDownData | null>(null);
  const kraljicRef = useRef<HTMLDivElement>(null);
  const [selectedPeriod, setSelectedPeriod] = useState('6m');
  const [showComparison, setShowComparison] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all');

  const { 
    metrics: realMetrics, 
    spendByCategory: realSpendByCategory, 
    topSuppliers: realTopSuppliers,
    buyerPerformance: realBuyerPerformance,
    pendingItems: realPendingItems,
    chartMonthlyTrend: realChartMonthlyTrend,
    chartComparisonTrend: realChartComparisonTrend,
    comparisonTrend: realComparisonTrend,
    ordersLastMonthToDate,
    allCategories: realAllCategories,
    allSuppliers: realAllSuppliers,
    loading: realDataLoading,
    recorteAtingido
  } = useExecutiveDashboardData({ category: selectedCategory, supplier: selectedSupplier });

  // Meta de economia da empresa (tenants.settings.savings_goal). Sem configuração,
  // cai no padrão de 15% usado pelo card de insights.
  const { tenantId } = useAuth();
  const { data: metaEconomiaPct } = useQuery({
    queryKey: ['savings-goal-config', tenantId],
    enabled: Boolean(tenantId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select('settings')
        .eq('id', tenantId as string)
        .maybeSingle();
      if (error) throw error;
      const goal = (data?.settings as { savings_goal?: { alerta_percentual?: number } } | null)?.savings_goal;
      return goal?.alerta_percentual ?? undefined;
    },
  });

  const handleExportReport = () => {
    const rm = realMetrics;
    const linhas = [
      { indicador: 'Gasto total', valor: rm.totalSpend.value },
      { indicador: 'Economia', valor: rm.savings.value },
      { indicador: 'Economia (%)', valor: rm.savingsPercent },
      { indicador: 'Pedidos no mês', valor: rm.ordersThisMonth.value },
      { indicador: 'Aprovações pendentes', valor: rm.pendingApprovals.value },
      { indicador: 'Aprovações urgentes', valor: rm.pendingApprovals.urgent },
      { indicador: 'Pedidos atrasados', valor: rm.overdueOrders.value },
      { indicador: 'Pedidos atrasados críticos', valor: rm.overdueOrders.critical },
      { indicador: 'Conformidade de contratos (%)', valor: rm.contractCompliance.value },
    ];
    exportToCSV(linhas, [{ key: 'indicador', label: 'Indicador' }, { key: 'valor', label: 'Valor' }], 'relatorio-executivo');
  };

  const activeMetrics = useMemo(() => {
    const rm = realMetrics;
    const trend = realComparisonTrend || [];
    const current = trend.reduce((s, m) => s + (m.currentSpend || 0), 0);
    const previous = trend.reduce((s, m) => s + (m.previousSpend || 0), 0);
    const curSav = trend.reduce((s, m) => s + (m.currentSavings || 0), 0);
    const prevSav = trend.reduce((s, m) => s + (m.previousSavings || 0), 0);
    return {
      totalSpend: {
        value: rm.totalSpend.value,
        // Sem gasto na janela anterior não há base: o cartão esconde baseline e variação.
        previousValue: previous || undefined,
        change: previous ? calculateChange(current, previous) : undefined,
        target: rm.totalSpend.target
      },
      savings: {
        value: rm.savings.value,
        previousValue: prevSav || undefined,
        change: prevSav ? calculateChange(curSav, prevSav) : undefined,
        target: rm.savings.target
      },
      savingsPercent: rm.savingsPercent,
      ordersThisMonth: {
        value: rm.ordersThisMonth.value,
        // Mês anterior até o mesmo dia (pedidos.data_emissao); sem pedido no mês anterior, sem baseline.
        previousValue: ordersLastMonthToDate ?? undefined,
        change: ordersLastMonthToDate ? calculateChange(rm.ordersThisMonth.value, ordersLastMonthToDate) : undefined,
        target: rm.ordersThisMonth.target
      },
      contractCompliance: {
        // Contrato só tem o status de hoje (sem histórico): não há período anterior honesto.
        value: rm.contractCompliance.value,
        target: rm.contractCompliance.target,
        contracted: rm.contractCompliance.contracted,
        total: rm.contractCompliance.total,
      },
      avgCycleTime: { value: rm.avgCycleTime.value, target: rm.avgCycleTime.target },
      supplierCount: { value: rm.supplierCount.value, target: rm.supplierCount.target },
      pendingApprovals: {
        value: rm.pendingApprovals.value,
        urgent: rm.pendingApprovals.urgent
      },
      overdueOrders: {
        value: rm.overdueOrders.value,
        critical: rm.overdueOrders.critical
      },
    // Maverick/tail spend (pdv sem contrato ativo, derivado do banco)
      maverickSpend: { value: rm.maverickSpend.value, percentage: rm.maverickSpend.percentage },
      tailSpend: { value: rm.tailSpend.value, percentage: rm.tailSpend.percentage },
    };
  }, [realMetrics, realComparisonTrend, ordersLastMonthToDate]);

  useRealtimeSubscription({ tables: ['pedidos', 'solicitacoes', 'cotacoes', 'pagamentos'] });

  const { favorites, loading: favoritesLoading, saveFavorite, deleteFavorite, setAsDefault, getDefaultFilter } = useDashboardFilters();

  const applyFilter = (filter: DashboardFilter) => {
    setSelectedCategory(filter.category_filter ?? 'all');
    setSelectedSupplier(filter.supplier_filter ?? 'all');
    setSelectedPeriod(filter.period_filter ?? '6m');
    setShowComparison(filter.show_comparison ?? true);
  };

  const currentFilters = { category: selectedCategory, supplier: selectedSupplier, period: selectedPeriod, showComparison };
  const hasActiveFilters = selectedCategory !== 'all' || selectedSupplier !== 'all';

  const { requestClear, ConfirmDialog } = useClearFiltersFlow({
    scope: 'executive-dashboard',
    screenLabel: 'Dashboard Executivo',
    describeActiveFilters: () => [
      { key: 'category', label: 'Categoria', value: selectedCategory },
      { key: 'supplier', label: 'Fornecedor', value: selectedSupplier },
    ],
    takeSnapshot: () => ({ selectedCategory, selectedSupplier, selectedPeriod, showComparison }),
    applySnapshot: (s) => {
      setSelectedCategory(s.selectedCategory); setSelectedSupplier(s.selectedSupplier);
    },
    performClear: () => {
      setSelectedCategory('all'); setSelectedSupplier('all');
      return [];
    },
  });

  const filteredCategorySpend = useMemo(() => {
    let data = realSpendByCategory || [];
    if (selectedCategory !== 'all') data = data.filter(c => c.name === selectedCategory);
    if (selectedSupplier !== 'all') data = data.filter(c => c.supplier === selectedSupplier);
    return data;
  }, [selectedCategory, selectedSupplier, realSpendByCategory]);

  const filteredSuppliers = useMemo(() => {
    let data = realTopSuppliers || [];
    if (selectedSupplier !== 'all') data = data.filter(s => s.name === selectedSupplier);
    if (selectedCategory !== 'all') data = data.filter(s => s.categories.includes(selectedCategory));
    return data;
  }, [selectedCategory, selectedSupplier, realTopSuppliers]);

  const filteredBuyers = useMemo(() => {
    let data = realBuyerPerformance || [];
    if (selectedCategory !== 'all') data = data.filter(b => b.categories.includes(selectedCategory));
    if (selectedSupplier !== 'all') data = data.filter(b => b.suppliers.includes(selectedSupplier));
    return data;
  }, [selectedCategory, selectedSupplier, realBuyerPerformance]);

  const filteredPendingItems = useMemo(() => {
    let data = realPendingItems || [];
    if (selectedCategory !== 'all') data = data.filter(p => p.category === selectedCategory);
    if (selectedSupplier !== 'all') data = data.filter(p => p.supplier === selectedSupplier);
    return data;
  }, [selectedCategory, selectedSupplier, realPendingItems]);

  const handleCategoryDrillDown = (category: { name: string }) => {
    setSelectedCategory(category.name);
  };

  return (
    <ElitePageWrapper>
      <div className="space-y-8 pb-10">
        {recorteAtingido && (
          <div
            role="alert"
            data-testid="executivo-recorte"
            className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              O volume de dados do per?odo passou do teto de leitura: os n?meros abaixo s?o um
              recorte, n?o o total. Reduza o per?odo para ver o valor completo.
            </span>
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-violet-500/10 rounded-2xl flex items-center justify-center text-violet-400 shadow-inner">
              <TrendingUp className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Executive Dashboard</h1>
              <div className="flex items-center gap-2 mt-2">
                 <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-widest border-violet-500/30 text-violet-300">Real-time Intelligence</Badge>
                 <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest opacity-50">• Global Procurement Control</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/5 bg-white/[0.02] backdrop-blur-xl">
              <GitCompare className="h-4 w-4 text-violet-400" />
              <Label htmlFor="comparison-mode" className="text-[10px] font-black uppercase tracking-widest cursor-pointer text-zinc-300">Comparing</Label>
              <Switch id="comparison-mode" checked={showComparison} onCheckedChange={setShowComparison} />
            </div>
            <div className="bg-white/[0.03] p-1 rounded-xl flex border border-white/5">
               {['1m', '3m', '6m', '1y'].map(p => (
                 <Button 
                   key={p} 
                   variant={selectedPeriod === p ? 'secondary' : 'ghost'} 
                   size="sm" 
                   onClick={() => setSelectedPeriod(p)}
                   className={cn(
                     "rounded-lg px-3 font-bold text-[9px] uppercase tracking-widest h-8",
                     selectedPeriod === p ? "bg-violet-500 text-white" : "text-zinc-400 hover:text-white"
                   )}
                 >
                   {p === '1y' ? '1A' : p.toUpperCase()}
                 </Button>
               ))}
            </div>
            <EliteButton variant="default" size="sm" onClick={handleExportReport} disabled={realDataLoading} className="h-11 px-6 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none shadow-lg shadow-violet-500/20">
              <Download className="w-4 h-4 mr-2" /> EXPORT REPORT
            </EliteButton>
          </div>
        </div>

        <ExecutiveFiltersBar
          selectedCategory={selectedCategory}
          selectedSupplier={selectedSupplier}
          onCategoryChange={setSelectedCategory}
          onSupplierChange={setSelectedSupplier}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={requestClear}
          favorites={favorites}
          currentFilters={currentFilters}
          onSave={saveFavorite}
          onDelete={deleteFavorite}
          onSetDefault={setAsDefault}
          onApply={applyFilter}
          favoritesLoading={favoritesLoading}
          allCategories={realAllCategories || []}
          allSuppliers={realAllSuppliers || []}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-tour="kpi-cards">
          <ExecutiveMetricCard
            title="Total Spend"
            value={activeMetrics.totalSpend.value}
            previousValue={activeMetrics.totalSpend.previousValue}
            change={activeMetrics.totalSpend.change}
            target={activeMetrics.totalSpend.target}
            icon={DollarSign}
            format="currency"
            showComparison={showComparison}
            delay={0}
          />
          <ExecutiveMetricCard
            title="Total Savings"
            value={activeMetrics.savings.value}
            previousValue={activeMetrics.savings.previousValue}
            change={activeMetrics.savings.change}
            target={activeMetrics.savings.target}
            icon={TrendingUp}
            format="currency"
            subtitle={`${activeMetrics.savingsPercent.toFixed(1)}% optimization`}
            showComparison={showComparison}
            delay={1}
          />
          <ExecutiveMetricCard
            title="Orders Volume"
            value={activeMetrics.ordersThisMonth.value}
            previousValue={activeMetrics.ordersThisMonth.previousValue}
            change={activeMetrics.ordersThisMonth.change}
            icon={ShoppingCart}
            showComparison={showComparison}
            delay={2}
          />
          <ExecutiveMetricCard
            title="Contract Compliance"
            value={activeMetrics.contractCompliance.value}
            target={activeMetrics.contractCompliance.target}
            icon={ShieldCheck}
            format="percent"
            showComparison={showComparison}
            delay={3}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
           <div className="lg:col-span-2 space-y-8">
              <ExecutiveAIInsights 
                metrics={activeMetrics as ExecutiveMetrics}
                spendByCategory={realSpendByCategory || []} 
                topSuppliers={realTopSuppliers || []} 
                metaEconomiaPct={metaEconomiaPct}
                onAction={(destino) => {
                  if (destino === 'cotacoes') navigate('/cotacao');
                  else if (destino === 'pedidos') navigate('/pedidos');
                  else if (destino === 'aprovacoes') navigate('/aprovacoes');
                  else navigate('/historico-compras');
                }}
              />
              <BulkPlanningConsole />
              <ExecutiveChartsRow 
                showComparison={showComparison} 
                filteredCategorySpend={filteredCategorySpend} 
                onCategoryDrillDown={handleCategoryDrillDown} 
                monthlyTrend={realChartMonthlyTrend || []} 
                comparisonTrend={realChartComparisonTrend || []} 
              />
              <PriceVarianceAnalysis />
           </div>
           <div className="space-y-8">
              <ExecutivePendingActions items={filteredPendingItems} />
              <PurchaseClimateWidget />
              <Card className="p-8 rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-2xl shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5 rotate-12">
                   <Brain className="w-24 h-24 text-violet-500" />
                </div>
                <div className="flex items-center gap-3 mb-6">
                   <Sparkles className="w-5 h-5 text-violet-400" />
                   <h3 className="font-black uppercase tracking-tight text-white">Strategic Intelligence</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed font-medium mb-6">
                  Sua matriz de risco Kraljic foi atualizada com base nos dados de mercado deste mês. Recomendamos revisar os fornecedores críticos.
                </p>
                <EliteButton variant="outline" onClick={() => kraljicRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="w-full rounded-2xl h-12 text-[10px] font-black uppercase tracking-[0.2em] border-white/10 hover:bg-white/5 text-zinc-300">VER MATRIZ KRALJIC</EliteButton>
              </Card>
           </div>
        </div>

        <ExecutiveTablesRow 
          filteredSuppliers={filteredSuppliers} 
          filteredBuyers={filteredBuyers} 
          showComparison={showComparison}
          onSupplierDrillDown={(s) => setDrillDown({ type: 'supplier', data: s })}
          onBuyerDrillDown={(b) => setDrillDown({ type: 'buyer', data: b })}
        />
        
        <div ref={kraljicRef} className="pt-8">
           <KraljicMatrix />
        </div>
      </div>

      <ExecutiveDrillDownModal
        drillDown={drillDown}
        onClose={() => setDrillDown(null)}
        pendingItems={filteredPendingItems}
      />
      {ConfirmDialog}
    </ElitePageWrapper>
  );
};
