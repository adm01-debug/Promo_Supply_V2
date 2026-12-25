import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { LucideIcon } from 'lucide-react';
import { 
  Sparkles, 
  Lightbulb, 
  TrendingUp, 
  TrendingDown, 
  ArrowRight,
  Zap,
  ShieldCheck,
  Target
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import { cn, formatCurrency } from '@/lib/utils';
import { useDashboardKPIs, type DashboardKPIsExtended } from '@/hooks/useDashboardKPIs';

interface Insight {
  id: string;
  type: 'opportunity' | 'warning' | 'info' | 'success';
  title: string;
  description: string;
  impact: string;
  action: string;
  /** Rota executada pelo botão do card. */
  href: string;
  icon: LucideIcon;
  color: string;
}

/** Meta interna de economia sobre o valor estimado (não é benchmark de mercado). */
const META_ECONOMIA_PCT = 15;

export const DashboardInsights = () => {
  const { kpis, loading } = useDashboardKPIs() as { kpis: DashboardKPIsExtended; loading: boolean };
  const [activeTab, setActiveTab] = useState<'all' | 'opportunity' | 'warning'>('all');
  const navigate = useNavigate();
  const { organizationId } = useAuth();

  // O card de compliance exibia "98% dos fornecedores com documentação em dia"
  // fixo. O número real está em `supplier_documents`: um fornecedor ativo conta
  // como em dia quando não tem documento pendente, rejeitado ou vencido.
  const { data: compliance } = useQuery({
    queryKey: ['insights-compliance-fornecedores', organizationId],
    enabled: !!organizationId,
    staleTime: 120_000,
    queryFn: async () => {
      const [fornRes, docRes] = await Promise.all([
        supabase.from('fornecedores').select('id').eq('status', 'ativo'),
        supabase.from('supplier_documents').select('fornecedor_id, status'),
      ]);
      const ativos = new Set((fornRes.data || []).map((f) => f.id));
      const comPendencia = new Set(
        (docRes.data || [])
          .filter((d) => ['pending', 'rejected', 'expired'].includes(d.status))
          .map((d) => d.fornecedor_id)
          .filter((id): id is string => !!id && ativos.has(id)),
      );
      if (ativos.size === 0) return null;
      return {
        total: ativos.size,
        emDia: ativos.size - comPendencia.size,
        percentual: Math.round(((ativos.size - comPendencia.size) / ativos.size) * 100),
      };
    },
  });

  const insights = useMemo<Insight[]>(() => {
    if (loading) return [];

    const result: Insight[] = [];

    // Opportunity: Economia abaixo da meta interna
    if (kpis.economiaPercentual < META_ECONOMIA_PCT && kpis.volumeMes > 0) {
      const potencialExtraSaving = Math.round(kpis.volumeMes * ((META_ECONOMIA_PCT - kpis.economiaPercentual) / 100));
      result.push({
        id: '1',
        type: 'opportunity',
        title: 'Otimização de Negociação',
        description: `Seu saving atual de ${kpis.economiaPercentual.toFixed(1)}% está abaixo da meta interna de ${META_ECONOMIA_PCT}% sobre o valor estimado.`,
        impact: `Potencial de +${formatCurrency(potencialExtraSaving)} em economia mensal`,
        action: 'Revisar cotações em aberto',
        href: '/cotacao',
        icon: Target,
        color: 'blue'
      });
    }

    // Info: Volume
    const volumeTrend = Math.round(kpis.comparisons.volume.trend);
    if (volumeTrend > 5) {
      result.push({
        id: '3',
        type: 'info',
        title: 'Aumento de Demanda',
        description: `O volume de compras deste mês é ${volumeTrend}% superior ao período anterior.`,
        impact: 'O aumento de volume permite negociar melhores condições com fornecedores estratégicos.',
        action: 'Ver pedidos volumosos',
        href: '/pedidos',
        icon: TrendingUp,
        color: 'purple'
      });
    } else if (volumeTrend < -5) {
      result.push({
        id: '3',
        type: 'info',
        title: 'Queda na Demanda',
        description: `O volume de compras deste mês é ${Math.abs(volumeTrend)}% inferior ao período anterior.`,
        impact: 'Atenção aos estoques mínimos e contratos de fornecimento fixo.',
        action: 'Analisar tendência de volume',
        href: '/historico-compras',
        icon: TrendingDown,
        color: 'blue'
      });
    }

    // Success: Compliance de fornecedores — só aparece com a conta calculada.
    if (compliance) {
      result.push({
        id: '4',
        type: compliance.percentual >= 90 ? 'success' : 'warning',
        title: 'Compliance de Fornecedores',
        description: `${compliance.percentual}% dos fornecedores ativos estão com documentação em dia (${compliance.emDia} de ${compliance.total}).`,
        impact: compliance.percentual >= 90
          ? 'Risco jurídico e operacional controlado.'
          : 'Documentos pendentes, rejeitados ou vencidos travam a liberação de pedidos.',
        action: 'Ver relatório de compliance',
        href: '/fornecedores',
        icon: ShieldCheck,
        color: 'emerald'
      });
    }

    return result;
  }, [kpis, loading, compliance]);

  const filteredInsights = insights.filter(i => activeTab === 'all' || i.type === activeTab);

  if (loading) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary animate-pulse" />
          <h2 className="text-lg font-bold text-foreground">Insights Inteligentes</h2>
        </div>
        <div className="flex bg-muted p-1 rounded-lg">
          {(['all', 'opportunity', 'warning'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all",
                activeTab === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab === 'all' ? 'Todos' : tab === 'opportunity' ? 'Oportunidades' : 'Riscos'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatePresence mode="popLayout">
          {filteredInsights.map((insight, idx) => (
            <motion.div
              key={insight.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2, delay: idx * 0.05 }}
            >
              <Card className={cn(
                "p-4 border-l-4 h-full flex flex-col justify-between group cursor-pointer hover:shadow-md transition-all",
                insight.color === 'blue' && "border-l-blue-500 bg-blue-500/5",
                insight.color === 'orange' && "border-l-orange-500 bg-orange-500/5",
                insight.color === 'purple' && "border-l-purple-500 bg-purple-500/5",
                insight.color === 'emerald' && "border-l-emerald-500 bg-emerald-500/5"
              )}>
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div className={cn(
                      "p-2 rounded-lg",
                      insight.color === 'blue' && "bg-blue-500/10 text-blue-600",
                      insight.color === 'orange' && "bg-orange-500/10 text-orange-600",
                      insight.color === 'purple' && "bg-purple-500/10 text-purple-600",
                      insight.color === 'emerald' && "bg-emerald-500/10 text-emerald-600"
                    )}>
                      <insight.icon className="w-4 h-4" />
                    </div>
                    <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider">
                      Impacto {insight.type === 'opportunity' ? 'Alto' : 'Informativo'}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-sm mb-1">{insight.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                    {insight.description}
                  </p>
                </div>
                
                <div className="mt-auto space-y-3">
                  <div className="p-2 rounded bg-background/50 border border-border/50">
                    <p className="text-[10px] font-semibold flex items-center gap-1">
                      <Zap className="w-3 h-3 text-warning fill-warning" />
                      {insight.impact}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(insight.href)}
                    className="w-full justify-between h-8 text-xs font-semibold group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                  >
                    {insight.action}
                    <ArrowRight className="w-3 h-3" />
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
