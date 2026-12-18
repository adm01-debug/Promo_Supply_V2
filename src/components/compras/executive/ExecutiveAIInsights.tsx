import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sparkles, TrendingUp, AlertTriangle, CheckCircle2, ArrowRight, Zap, type LucideIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ExecutiveMetrics, type CategorySpendItem, type SupplierItem } from "@/hooks/useExecutiveDashboardData";
import { cn } from "@/lib/utils";

interface ExecutiveAIInsightsProps {
  metrics: ExecutiveMetrics;
  spendByCategory: CategorySpendItem[];
  topSuppliers: SupplierItem[];
  loading?: boolean;
  /** Rota executada pelo botão de cada insight. Recebe o id do insight. */
  onAction?: (insightId: string) => void;
  /** Meta de economia da empresa (tenants.settings.savings_goal). */
  metaEconomiaPct?: number;
}

interface Insight {
  id: string;
  type: 'opportunity' | 'warning' | 'positive' | 'info';
  title: string;
  description: string;
  impact: string;
  icon: LucideIcon;
  action?: string;
}

const formatMoney = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(
    Number.isFinite(value) ? value : 0,
  );

/** Meta interna de economia sobre o valor estimado das solicitações (padrão quando a empresa não configurou). */
export const META_ECONOMIA_PCT_PADRAO = 15;

export const ExecutiveAIInsights = ({ metrics, spendByCategory, topSuppliers, loading, onAction, metaEconomiaPct: metaConfigurada }: ExecutiveAIInsightsProps) => {
  // Meta de economia efetiva: a da empresa, quando configurada.
  const metaEconomiaPct = Number.isFinite(metaConfigurada) && (metaConfigurada as number) > 0
    ? (metaConfigurada as number)
    : META_ECONOMIA_PCT_PADRAO;

  const insights = useMemo(() => {
    if (loading) return [];

    const META_ECONOMIA_PCT = metaEconomiaPct;
    const items: Insight[] = [];

    // 1. Oportunidade de negociação — potencial calculado sobre o gasto real
    // da maior categoria (não há benchmark externo cadastrado no sistema).
    const maiorCategoria = spendByCategory[0];
    if (metrics.savingsPercent < META_ECONOMIA_PCT && maiorCategoria && maiorCategoria.value > 0) {
      const potencial = maiorCategoria.value * ((META_ECONOMIA_PCT - metrics.savingsPercent) / 100);
      items.push({
        id: 'savings',
        type: 'opportunity',
        title: 'Oportunidade de Negociação',
        description: `Sua economia atual é de ${metrics.savingsPercent}% sobre o valor estimado, abaixo da meta interna de ${META_ECONOMIA_PCT}%. Reequilibrar a categoria ${maiorCategoria.name} (${formatMoney(maiorCategoria.value)} no gasto) fecharia essa diferença.`,
        impact: `Até ${formatMoney(potencial)}`,
        icon: TrendingUp,
        action: 'Abrir cotações'
      });
    }

    // 2. Risk Warning
    if (metrics.overdueOrders.critical > 0) {
      items.push({
        id: 'risk',
        type: 'warning',
        title: 'Risco Crítico na Cadeia',
        description: `Existem ${metrics.overdueOrders.critical} pedidos com atraso superior a 7 dias. Isso pode impactar a produção do próximo trimestre.`,
        impact: 'Risco de Parada',
        icon: AlertTriangle,
        action: 'Ver pedidos atrasados'
      });
    } else if (metrics.pendingApprovals.urgent > 0) {
      items.push({
        id: 'bottleneck',
        type: 'warning',
        title: 'Gargalo de Aprovação',
        description: `${metrics.pendingApprovals.urgent} aprovação(ões) estão com prazo vencido. No total são ${metrics.pendingApprovals.value} pendentes esperando decisão.`,
        impact: `${metrics.pendingApprovals.urgent} vencida(s)`,
        icon: Zap,
        action: 'Ver aprovações pendentes'
      });
    }

    // 3. Positive Performance
    // Exige amostra mínima para não proclamar "excelente" com dois pedidos.
    if (metrics.contractCompliance.total >= 5 && metrics.contractCompliance.value > 85) {
      items.push({
        id: 'compliance',
        type: 'positive',
        title: 'Excelente Compliance',
        description: `A aderência a contratos está em ${metrics.contractCompliance.value}% (${metrics.contractCompliance.contracted} de ${metrics.contractCompliance.total} pedidos). Isso reduz o gasto fora de contrato e garante as melhores condições comerciais.`,
        impact: `${metrics.contractCompliance.contracted}/${metrics.contractCompliance.total} em contrato`,
        icon: CheckCircle2
      });
    }

    // 4. Tail Spend Strategy
    if (metrics.tailSpend.percentage > 10) {
      items.push({
        id: 'tail-spend',
        type: 'info',
        title: 'Estratégia de Tail Spend',
        description: `Seu "Tail Spend" representa ${formatMoney(metrics.tailSpend.value)} — ${metrics.tailSpend.percentage}% do volume total — em compras sem contrato ativo. Consolidar esses fornecedores reduz esforço administrativo por pedido.`,
        impact: `${metrics.tailSpend.percentage}% sem contrato`,
        icon: Sparkles,
        action: 'Analisar histórico'
      });
    }

    return items;
  }, [metrics, spendByCategory, loading, metaEconomiaPct]);

  const acaoDoInsight: Record<string, () => void> = {
    savings: () => onAction?.('cotacoes'),
    risk: () => onAction?.('pedidos'),
    bottleneck: () => onAction?.('aprovacoes'),
    'tail-spend': () => onAction?.('historico'),
  };

  if (loading) {
    return (
      <Card className="border-violet-500/20 bg-white/[0.03] backdrop-blur-2xl rounded-[2.5rem]">
        <CardContent className="p-8 flex flex-col items-center justify-center space-y-4">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          >
            <Sparkles className="h-8 w-8 text-violet-400 opacity-50" />
          </motion.div>
          <p className="text-sm text-zinc-400 animate-pulse">Calculando indicadores...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-white/5 bg-white/[0.03] backdrop-blur-2xl overflow-hidden relative rounded-[2.5rem]">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Sparkles className="h-24 w-24 text-violet-500" />
      </div>
      
      <CardHeader className="flex flex-row items-center space-y-0 pb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-violet-500/10">
            <Sparkles className="h-5 w-5 text-violet-400" />
          </div>
          <CardTitle className="text-lg font-black text-white uppercase tracking-tight">AI Strategic Insights</CardTitle>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <AnimatePresence mode="popLayout">
          {insights.map((insight, index) => (
            <motion.div
              key={insight.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: index * 0.1 }}
              className={cn(
                "group relative p-4 rounded-xl border border-white/5 transition-all duration-300",
                "hover:shadow-lg hover:shadow-violet-500/5 hover:translate-x-1",
                insight.type === 'opportunity' && "bg-blue-500/5 hover:bg-blue-500/10",
                insight.type === 'warning' && "bg-amber-500/5 hover:bg-amber-500/10",
                insight.type === 'positive' && "bg-emerald-500/5 hover:bg-emerald-500/10",
                insight.type === 'info' && "bg-violet-500/5 hover:bg-violet-500/10"
              )}
            >
              <div className="flex gap-4">
                <div className={cn(
                  "mt-1 p-2 rounded-lg h-fit",
                  insight.type === 'opportunity' && "bg-blue-500/20 text-blue-500",
                  insight.type === 'warning' && "bg-amber-500/20 text-amber-500",
                  insight.type === 'positive' && "bg-emerald-500/20 text-emerald-500",
                  insight.type === 'info' && "bg-violet-500/20 text-violet-400"
                )}>
                  <insight.icon className="h-4 w-4" />
                </div>
                
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm leading-none text-zinc-100">{insight.title}</h4>
                    <span className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider",
                      insight.type === 'opportunity' && "bg-blue-500/20 text-blue-500",
                      insight.type === 'warning' && "bg-amber-500/20 text-amber-500",
                      insight.type === 'positive' && "bg-emerald-500/20 text-emerald-500",
                      insight.type === 'info' && "bg-violet-500/20 text-violet-400"
                    )}>
                      {insight.impact}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed pr-8">
                    {insight.description}
                  </p>
                  
                  {insight.action && (
                    <button
                      type="button"
                      onClick={acaoDoInsight[insight.id]}
                      className="flex items-center gap-1 text-[11px] font-bold text-violet-400 hover:gap-2 transition-all mt-2"
                    >
                      {insight.action} <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
};
