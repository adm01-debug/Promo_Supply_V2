import { type LucideIcon, TrendingDown, Timer, Target, CheckCircle2, XCircle, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  trendValue?: string;
  trendIcon?: LucideIcon;
  variant?: 'default' | 'info' | 'success' | 'destructive';
}

interface ApprovalMetrics {
  taxaAprovacao: number;
  tempoMedioGeral: number;
  totalAprovadas: number;
  totalRejeitadas: number;
  /** Diferenca em pontos percentuais contra o periodo anterior; null sem amostra anterior. */
  variacaoTaxaPontos: number | null;
  /** Diferenca em horas contra o periodo anterior; null sem amostra anterior. */
  variacaoTempoHoras: number | null;
}

/**
 * Rodape de variacao do cartao. Antes era texto fixo ("+2.3% vs periodo anterior"),
 * exibido ao lado de valores medidos como se tambem fosse medicao. Agora vem da
 * comparacao com o periodo anterior e desaparece quando nao ha amostra anterior.
 *
 * `melhorQuandoSobe` separa a cor (bom/ruim) do icone (subiu/caiu): no tempo medio
 * de decisao, cair e bom.
 */
const rodapeVariacao = (
  valor: number | null,
  sufixo: string,
  melhorQuandoSobe: boolean,
): Pick<StatCardProps, 'trend' | 'trendValue' | 'trendIcon'> => {
  if (valor === null) return {};
  // `|| 0` mata o -0 de uma queda que arredonda para zero: sem isso o texto sairia
  // "-0.0" com seta para cima, numero negativo e icone de alta no mesmo rodape.
  const arredondado = Number(valor.toFixed(1)) || 0;
  // Sem mudanca nao e alta nem queda: estado neutro, em vez de verde com seta para cima.
  if (arredondado === 0) {
    return { trend: 'flat', trendValue: 'sem variação vs período anterior', trendIcon: Minus };
  }
  const subiu = arredondado > 0;
  return {
    trend: subiu === melhorQuandoSobe ? 'up' : 'down',
    trendValue: `${subiu ? '+' : ''}${arredondado.toFixed(1)}${sufixo} vs período anterior`,
    trendIcon: subiu ? ArrowUpRight : TrendingDown,
  };
};

const StatCard = ({ title, value, icon: Icon, trend, trendValue, trendIcon: TrendIcon, variant = 'default' }: StatCardProps) => {
  const variantColors = {
    default: 'bg-primary/10 text-primary',
    info: 'bg-info/10 text-info',
    success: 'bg-success/10 text-success',
    destructive: 'bg-destructive/10 text-destructive',
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${variantColors[variant]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{title}</p>
        </div>
      </div>
      {trend && (
        <div
          className={`mt-2 flex items-center gap-1 text-xs ${
            trend === 'flat'
              ? 'text-muted-foreground'
              : trend === 'up'
                ? 'text-success'
                : 'text-destructive'
          }`}
        >
          {TrendIcon && <TrendIcon className="w-3 h-3" />}
          {trendValue}
        </div>
      )}
    </Card>
  );
};

export const ApprovalKPIs = ({ metrics }: { metrics: ApprovalMetrics }) => (
  <div className="grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-4">
    <StatCard 
      title="Taxa de Aprovação"
      value={`${metrics.taxaAprovacao.toFixed(1)}%`}
      icon={Target}
      {...rodapeVariacao(metrics.variacaoTaxaPontos, 'pp', true)}
    />
    <StatCard 
      title="Tempo Médio"
      value={`${metrics.tempoMedioGeral.toFixed(1)}h`}
      icon={Timer}
      variant="info"
      {...rodapeVariacao(metrics.variacaoTempoHoras, 'h', false)}
    />
    <StatCard 
      title="Total Aprovadas"
      value={metrics.totalAprovadas}
      icon={CheckCircle2}
      variant="success"
    />
    <StatCard 
      title="Total Rejeitadas"
      value={metrics.totalRejeitadas}
      icon={XCircle}
      variant="destructive"
    />
  </div>
);
