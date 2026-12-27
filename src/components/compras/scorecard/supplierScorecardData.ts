import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { parseLocalDate } from "@/lib/dateUtils";

export interface SupplierScore {
  id: string;
  name: string;
  category: string;
  /** null = sem dado nenhum para avaliar (o fornecedor nao entra na media nem no ranking). */
  overallScore: number | null;
  /** Cada metrica e null quando nao ha dado real; nunca um valor-padrao inventado. */
  metrics: {
    slaCompliance: number | null;
    deliveryTime: number | null;
    quality: number | null;
  };
  riskLevel: 'low' | 'medium' | 'high' | 'critical' | 'unrated';
  riskFactors: string[];
  ordersCompleted: number;
  avgDeliveryDays: number | null;
  defectRate: number;
  lastOrderDate: string;
  certifications: string[];
}

const PESOS = { slaCompliance: 0.25, deliveryTime: 0.2, quality: 0.25 } as const;

/** Media ponderada so das metricas que existem (pesos renormalizados); null se nenhuma existir. */
export function calcularNotaGeral(metrics: SupplierScore['metrics']): number | null {
  let soma = 0;
  let pesos = 0;
  for (const chave of Object.keys(PESOS) as (keyof typeof PESOS)[]) {
    const valor = metrics[chave];
    if (valor === null) continue;
    soma += valor * PESOS[chave];
    pesos += PESOS[chave];
  }
  return pesos > 0 ? Math.round(soma / pesos) : null;
}

export function classificarRisco(overallScore: number | null): SupplierScore['riskLevel'] {
  if (overallScore === null) return 'unrated';
  if (overallScore < 50) return 'critical';
  if (overallScore < 65) return 'high';
  if (overallScore < 80) return 'medium';
  return 'low';
}

export function useSupplierScorecardData(periodDays: number) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['supplier-scorecard', periodDays],
    queryFn: async (): Promise<SupplierScore[]> => {
      const cutoff = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString();

      const [fornRes, pedRes, qualRes, devRes] = await Promise.all([
        supabase.from('fornecedores').select('id, razao_social, segmento, avaliacao, prazo_medio_entrega, status'),
        supabase.from('pedidos').select('id, fornecedor_id, status, valor_total, data_entrega, data_previsao, created_at').gte('created_at', cutoff),
        supabase.from('supplier_qualification_scores').select('fornecedor_id, overall_score, qualification_status'),
        supabase.from('devolucoes').select('id, fornecedor_id, status').gte('created_at', cutoff),
      ]);

      const fornecedores = fornRes.data || [];
      const pedidos = pedRes.data || [];
      const qualScores = qualRes.data || [];
      const devolucoes = devRes.data || [];

      return fornecedores
        .filter(f => f.status === 'ativo')
        .map(f => {
          const fPedidos = pedidos.filter(p => p.fornecedor_id === f.id);
          const fQual = qualScores.find(q => q.fornecedor_id === f.id);
          const fDevs = devolucoes.filter(d => d.fornecedor_id === f.id);

          const ordersCompleted = fPedidos.filter(p => p.status === 'entregue').length;
          const totalOrders = fPedidos.length;

          const deliveredOrders = fPedidos.filter(p => p.data_entrega && p.data_previsao);
          // `data_entrega`/`data_previsao` sao colunas DATE: `new Date()` ancorava
          // as duas em UTC, mas a conta com `created_at` (timestamptz) misturava
          // as meia-noites. `parseLocalDate` mantem o dia gravado.
          const onTime = deliveredOrders.filter(p => {
            const real = parseLocalDate(p.data_entrega);
            const prev = parseLocalDate(p.data_previsao);
            return real !== null && prev !== null && real <= prev;
          }).length;

          const slaCompliance = deliveredOrders.length > 0 ? Math.round((onTime / deliveredOrders.length) * 100) : null;

          const avgDays = deliveredOrders.length > 0
            ? deliveredOrders.reduce((sum, p) => {
                const entrega = parseLocalDate(p.data_entrega);
                const diff = entrega === null ? 0 : (entrega.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24);
                return sum + Math.max(0, diff);
              }, 0) / deliveredOrders.length
            : f.prazo_medio_entrega || null;

          const quality = fQual ? Math.round(fQual.overall_score) : f.avaliacao ? Math.round(f.avaliacao * 20) : null;
          const defectRate = totalOrders > 0 ? Math.round((fDevs.length / totalOrders) * 100 * 10) / 10 : 0;
          const deliveryTime = avgDays === null ? null : Math.max(0, Math.min(100, Math.round(100 - (avgDays - 3) * 3)));

          const metrics = { slaCompliance, deliveryTime, quality };
          const overallScore = calcularNotaGeral(metrics);
          const riskLevel = classificarRisco(overallScore);

          const riskFactors: string[] = [];
          if (slaCompliance !== null && slaCompliance < 70) riskFactors.push('SLA abaixo do esperado');
          if (avgDays !== null && avgDays > 15) riskFactors.push('Lead time elevado');
          if (defectRate > 3) riskFactors.push('Taxa de defeito alta');
          if (totalOrders === 0) riskFactors.push('Sem pedidos recentes');
          if (fQual?.qualification_status === 'blocked') riskFactors.push('Fornecedor bloqueado');

          const lastOrder = [...fPedidos].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

          return {
            id: f.id,
            name: f.razao_social,
            category: f.segmento || 'Geral',
            overallScore,
            metrics,
            riskLevel,
            riskFactors,
            ordersCompleted,
            avgDeliveryDays: avgDays === null ? null : Math.round(avgDays * 10) / 10,
            defectRate,
            lastOrderDate: lastOrder?.created_at || '',
            certifications: [],
          };
        })
        .filter(s => s.lastOrderDate !== '' || s.overallScore !== null)
        .sort((a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1));
    },
    enabled: !!user,
    staleTime: 60_000,
  });
}

export const getScoreColor = (score: number) => {
  if (score >= 85) return "text-success";
  if (score >= 70) return "text-warning";
  if (score >= 50) return "text-warning";
  return "text-destructive";
};

export const getScoreBg = (score: number) => {
  if (score >= 85) return "bg-success";
  if (score >= 70) return "bg-warning";
  if (score >= 50) return "bg-warning";
  return "bg-destructive";
};

export const getRiskBadge = (risk: SupplierScore['riskLevel']) => {
  const config = {
    low: { label: "Baixo", className: "bg-success/10 text-success border-emerald-500/20" },
    medium: { label: "Médio", className: "bg-warning/10 text-warning border-amber-500/20" },
    high: { label: "Alto", className: "bg-warning/10 text-warning border-orange-500/20" },
    critical: { label: "Crítico", className: "bg-destructive/10 text-destructive border-red-500/20" },
    unrated: { label: "Sem avaliação", className: "bg-muted text-muted-foreground border-border" },
  };
  return config[risk];
};
