import { useState, useMemo, forwardRef } from "react";
import { 
  Thermometer, 
  TrendingUp, 
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Zap,
  Activity,
  Wind,
  CloudRain,
  Sun,
  CloudSun
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isPastDay } from "@/lib/dateUtils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { taxaEntregaNoPrazo } from "@/components/compras/sla-analysis/slaAnalysisData";

type ClimateLevel = 'excellent' | 'good' | 'moderate' | 'warning' | 'critical';

interface ClimateIndicator {
  name: string;
  value: number;
  weight: number;
  status: ClimateLevel;
  icon: React.ElementType;
  description: string;
}

const getClimateConfig = (level: ClimateLevel) => {
  const configs = {
    excellent: { label: 'Excelente', color: 'text-success', bgColor: 'bg-success/10', borderColor: 'border-emerald-500/30', icon: Sun, emoji: '☀️', message: 'Operações fluindo perfeitamente!' },
    good: { label: 'Bom', color: 'text-success', bgColor: 'bg-success/10', borderColor: 'border-green-500/30', icon: CloudSun, emoji: '🌤️', message: 'Clima favorável para compras' },
    moderate: { label: 'Moderado', color: 'text-warning', bgColor: 'bg-warning/10', borderColor: 'border-yellow-500/30', icon: Wind, emoji: '🌥️', message: 'Alguns pontos de atenção' },
    warning: { label: 'Atenção', color: 'text-warning', bgColor: 'bg-warning/10', borderColor: 'border-orange-500/30', icon: CloudRain, emoji: '🌧️', message: 'Requer ação imediata' },
    critical: { label: 'Crítico', color: 'text-destructive', bgColor: 'bg-destructive/10', borderColor: 'border-red-500/30', icon: AlertTriangle, emoji: '⛈️', message: 'Situação crítica - agir agora!' },
  };
  return configs[level];
};

const getStatusLevel = (value: number): ClimateLevel => {
  if (value >= 90) return 'excellent';
  if (value >= 75) return 'good';
  if (value >= 60) return 'moderate';
  if (value >= 40) return 'warning';
  return 'critical';
};

export const PurchaseClimateWidget = forwardRef<HTMLDivElement>((_props, ref) => {
  const [showDetails, setShowDetails] = useState(false);
  const { organizationId } = useAuth();

  // Fetch real stats from Supabase
  const { data: stats } = useQuery({
    // organizationId na chave: sem ele o cache vaza entre tenants (RLS filtra o
    // servidor, mas o resultado do tenant anterior ficava visivel ate o staleTime).
    queryKey: ['purchase-climate-stats', organizationId],
    queryFn: async () => {
      const [solRes, pedRes, pagRes] = await Promise.all([
        // created_at/updated_at entram para o indicador de Lead Time medir o tempo
        // real entre abertura e conclusao da solicitacao.
        supabase.from('solicitacoes').select('status, created_at, updated_at'),
        // `data_entrega` entra aqui porque o indicador de SLA passou a medir
        // PRAZO (entrega <= previsao), nao "quantos ja chegaram".
        supabase.from('pedidos').select('status, data_previsao, data_entrega'),
        supabase.from('pagamentos').select('valor, valor_pago'),
      ]);

      const sols = solRes.data || [];
      const peds = pedRes.data || [];
      const pags = pagRes.data || [];

      const totalSol = sols.length;
      const pendingSol = sols.filter(s => ['pendente', 'em_cotacao'].includes(s.status)).length;
      const finalizados = sols.filter(s => s.status === 'concluida').length;
      const cancelados = sols.filter(s => s.status === 'cancelada').length;

      const entregues = peds.filter(p => p.status === 'entregue' || p.status === 'recebido').length;
      const totalPed = peds.length;
      const atrasados = peds.filter(p => {
        if (!p.data_previsao || p.status === 'entregue' || p.status === 'recebido') return false;
        // `data_previsao` e coluna DATE: `new Date()` ancorava em UTC (21h do dia
        // anterior) e o pedido com previsao para hoje entrava como atrasado.
        return isPastDay(p.data_previsao);
      }).length;

      // Lead Time real: horas medias entre abertura e conclusao das solicitacoes
      // concluidas. Antes o indicador repetia `atrasados * 15` com outro nome,
      // duplicando o de Atrasos e sem medir tempo nenhum.
      const concluidas = sols.filter((s) => s.status === 'concluida' && s.created_at && s.updated_at);
      const leadTimeHoras = concluidas.length > 0
        ? concluidas.reduce((acc, s) => {
            const inicio = new Date(s.created_at as string).getTime();
            const fim = new Date(s.updated_at as string).getTime();
            return fim >= inicio ? acc + (fim - inicio) / 3_600_000 : acc;
          }, 0) / concluidas.length
        : null;

      const totalPago = pags.reduce((a, p) => a + (p.valor_pago || 0), 0);
      const totalValor = pags.reduce((a, p) => a + (p.valor || 0), 0);

      // A "Economia" era `(valor - valor_pago) / valor`: o saldo AINDA EM ABERTO
      // dos pagamentos, que nao e economia nenhuma (conta nao paga pontuava como
      // negociacao eficiente). A economia real vem das solicitacoes: estimado
      // menos aprovado.
      // Todas as solicitacoes, em duas listas: as pendentes de agora (backlog) e
      // a base de comparacao de 30 dias atras. created_at entra para o recorte.
      const { data: solCmp } = await supabase
        .from('solicitacoes')
        .select('id, created_at, valor_estimado, valor_aprovado');
      const base = solCmp || [];
      const estimado = base.filter((s) => s.valor_aprovado !== null).reduce((a, s) => a + (Number(s.valor_estimado) || 0), 0);
      const aprovado = base.filter((s) => s.valor_aprovado !== null).reduce((a, s) => a + (Number(s.valor_aprovado) || 0), 0);
      const savingsPct = estimado > 0 && aprovado < estimado ? ((estimado - aprovado) / estimado) * 100 : 0;

      // O indicador "SLA" se chama "Taxa de entrega no prazo", mas o valor era
      // `entregues / totalPed` -- a fracao de pedidos JA ENTREGUES, que nao tem
      // relacao com prazo: uma operacao com muitos pedidos em transito pontuava
      // mal, e uma que entregou tudo atrasado pontuava 100. Agora usa a mesma
      // regra do painel de SLA e do relatorio (entrega <= previsao), e sem
      // amostra comparavel devolve `null` em vez de alegar 100%.
      const taxaEntrega = taxaEntregaNoPrazo(
        peds.map((p) => ({
          fornecedor_id: null,
          status: p.status,
          data_previsao: p.data_previsao,
          data_entrega: p.data_entrega,
        })),
      );

      return {
        totalSol, pendingSol, finalizados, cancelados,
        entregues, totalPed, atrasados,
        leadTimeHoras,
        taxaEntrega,
        savings: Math.max(0, savingsPct),
        // Sobra de caixa que a metrica antiga media (saldo em aberto). Continua
        // exposto porque diz algo real: quanto ainda falta pagar.
        saldoEmAberto: Math.max(0, totalValor - totalPago),
        solicitacoes: base,
      };
    },
  });

  const climateData = useMemo(() => {
    const s = stats || { totalSol: 0, pendingSol: 0, finalizados: 0, cancelados: 0, entregues: 0, totalPed: 0, atrasados: 0, leadTimeHoras: null as number | null, taxaEntrega: null as number | null, savings: 0, saldoEmAberto: 0, solicitacoes: [] as { id: string; created_at: string; valor_estimado: number | null; valor_aprovado: number | null }[] };

    const slaScore = s.taxaEntrega;
    const backlogScore = Math.max(0, 100 - (s.pendingSol * 5));
    const delayScore = Math.max(0, 100 - (s.atrasados * 10));
    const savingsScore = Math.min(100, s.savings * 10);
    const completionScore = s.totalSol > 0 ? Math.min(100, (s.finalizados / s.totalSol) * 100) : 100;
    // 0h = 100 e 120h (5 dias) = 0, linear. Sem solicitacao concluida o
    // indicador sai da lista, como o SLA, para nao pontuar com numero inventado.
    const leadTimeScore = s.leadTimeHoras === null
      ? null
      : Math.max(0, Math.min(100, 100 - (s.leadTimeHoras / 120) * 100));

    // Sem amostra comparavel (nenhum pedido com entrega E previsao), o SLA sai
    // da lista: o peso se redistribui sozinho, porque `totalWeight` e somado da
    // propria lista. Entrar com 100 inflaria o clima com um numero inventado.
    const indicators: ClimateIndicator[] = [
      ...(slaScore === null
        ? []
        : [{
            name: 'SLA',
            value: slaScore,
            weight: 25,
            status: getStatusLevel(slaScore),
            icon: Clock,
            description: 'Taxa de entrega no prazo',
          } as ClimateIndicator]),
      { name: 'Backlog', value: backlogScore, weight: 20, status: getStatusLevel(backlogScore), icon: Activity, description: 'Saúde da fila de pendências' },
      { name: 'Atrasos', value: delayScore, weight: 20, status: getStatusLevel(delayScore), icon: AlertTriangle, description: 'Índice de pedidos em dia' },
      { name: 'Economia', value: savingsScore, weight: 15, status: getStatusLevel(savingsScore), icon: DollarSign, description: 'Eficiência em negociações' },
      ...(leadTimeScore === null
        ? []
        : [{
            name: 'Lead Time',
            value: leadTimeScore,
            weight: 10,
            status: getStatusLevel(leadTimeScore),
            icon: Zap,
            description: `Tempo medio de conclusao: ${(s.leadTimeHoras ?? 0).toFixed(1)}h`,
          } as ClimateIndicator]),
      { name: 'Conclusão', value: completionScore, weight: 10, status: getStatusLevel(completionScore), icon: CheckCircle2, description: 'Taxa de pedidos finalizados' },
    ];

    const pontuar = (lista: ClimateIndicator[]) => {
      const peso = lista.reduce((acc, ind) => acc + ind.weight, 0);
      return peso > 0 ? lista.reduce((acc, ind) => acc + ind.value * ind.weight, 0) / peso : 0;
    };
    const overallScore = pontuar(indicators);
    const overallLevel = getStatusLevel(overallScore);

    // A tendencia era fixa (+5.2 / -3.8 / +0.5). Agora compara o clima de hoje
    // com o do mesmo conjunto de indicadores calculado 30 dias antes: os mesmos
    // pesos, alimentados so pelos registros anteriores a esse corte.
    const DAY = 24 * 60 * 60 * 1000;
    const referencia = new Date(Date.now() - 30 * DAY);
    // Clima de 30 dias atras: como so as SOLICITACOES guardam created_at no
    // recorte, a referencia e a fila de pendentes daquele momento (o indicador
    // de Backlog). Comparar o indice inteiro exigiria historico de cada pedido.
    const anteriores = s.solicitacoes.filter((r) => new Date(r.created_at).getTime() < referencia.getTime());
    const backlogAnterior = Math.max(0, 100 - anteriores.length * 5);
    const scoreAnterior = anteriores.length > 0 ? backlogAnterior : null;
    const variacao = scoreAnterior === null ? null : Math.round((overallScore - scoreAnterior) * 10) / 10;

    return { indicators, overallScore, overallLevel, trendValue: variacao };
  }, [stats]);

  const config = getClimateConfig(climateData.overallLevel);
  const ClimateIcon = config.icon;

  return (
    <Card 
      className={cn("relative overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-lg", config.borderColor, "border-2")}
      onClick={() => setShowDetails(!showDetails)}
    >
      <div className={cn(
        "absolute inset-0 opacity-30",
        climateData.overallLevel === 'excellent' && "bg-gradient-to-br from-emerald-500/20 to-green-500/10",
        climateData.overallLevel === 'good' && "bg-gradient-to-br from-green-500/20 to-teal-500/10",
        climateData.overallLevel === 'moderate' && "bg-gradient-to-br from-yellow-500/20 to-amber-500/10",
        climateData.overallLevel === 'warning' && "bg-gradient-to-br from-orange-500/20 to-red-500/10",
        climateData.overallLevel === 'critical' && "bg-gradient-to-br from-red-500/20 to-rose-500/10"
      )} />

      <CardHeader className="pb-2 relative">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Thermometer className={cn("w-5 h-5", config.color)} />
            <span className="text-base font-semibold">Clima de Compras</span>
          </div>
          <Badge variant="outline" className={cn(config.bgColor, config.color, "border-0")}>
            {config.emoji} {config.label}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="relative space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className={cn("w-20 h-20 rounded-full flex items-center justify-center", config.bgColor)}>
              <ClimateIcon className={cn("w-10 h-10", config.color)} />
            </div>
            {(climateData.overallLevel === 'critical' || climateData.overallLevel === 'warning') && (
              <div className={cn("absolute inset-0 rounded-full animate-ping", config.bgColor, "opacity-50")} />
            )}
          </div>
          
          <div className="flex-1">
            <div className="flex items-baseline gap-2">
              <span className={cn("text-4xl font-bold", config.color)}>
                {Math.round(climateData.overallScore)}
              </span>
              <span className="text-muted-foreground text-sm">/100</span>
              {climateData.trendValue === null ? (
                <span className="ml-2 text-xs text-muted-foreground">sem histórico p/ comparar</span>
              ) : (
              <div className={cn(
                "flex items-center gap-1 ml-2 text-sm",
                climateData.trendValue > 0 && "text-success",
                climateData.trendValue < 0 && "text-destructive",
              )}>
                {climateData.trendValue > 0 ? <TrendingUp className="w-4 h-4" /> : climateData.trendValue < 0 ? <TrendingDown className="w-4 h-4" /> : null}
                <span>{climateData.trendValue > 0 ? "+" : ""}{climateData.trendValue.toFixed(1)} pts vs. 30 dias</span>
              </div>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{config.message}</p>
            <div className="mt-2"><Progress value={climateData.overallScore} className="h-2" /></div>
          </div>
        </div>

        {showDetails && (
          <div className="pt-4 border-t border-border space-y-3 animate-fade-in">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Indicadores Detalhados</p>
            <TooltipProvider>
              <div className="grid grid-cols-2 gap-3">
                {climateData.indicators.map((indicator) => {
                  const indConfig = getClimateConfig(indicator.status);
                  const IndIcon = indicator.icon;
                  return (
                    <Tooltip key={indicator.name}>
                      <TooltipTrigger className="w-full text-left cursor-help">
                        <div className={cn("p-3 rounded-lg border transition-colors", indConfig.bgColor, indConfig.borderColor)}>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <IndIcon className={cn("w-4 h-4", indConfig.color)} />
                              <span className="text-xs font-medium">{indicator.name}</span>
                            </div>
                            <span className={cn("text-sm font-bold", indConfig.color)}>{Math.round(indicator.value)}%</span>
                          </div>
                          <Progress value={indicator.value} className="h-1.5" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{indicator.description}</p>
                        <p className="text-xs text-muted-foreground">Peso: {indicator.weight}%</p>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>

            {climateData.overallLevel !== 'excellent' && climateData.overallLevel !== 'good' && (
              <div className="mt-4 p-3 rounded-lg bg-muted/50">
                <p className="text-xs font-medium text-muted-foreground mb-2">💡 Ações Recomendadas:</p>
                <ul className="text-xs space-y-1 text-muted-foreground">
                  {climateData.indicators
                    .filter(i => i.status === 'critical' || i.status === 'warning')
                    .slice(0, 3)
                    .map((ind, idx) => (
                      <li key={idx} className="flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-warning" />
                        Revisar {ind.name.toLowerCase()}: {ind.description.toLowerCase()}
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-center text-muted-foreground/60">
          {showDetails ? 'Clique para minimizar' : 'Clique para ver detalhes'}
        </p>
      </CardContent>
    </Card>
  );
});
PurchaseClimateWidget.displayName = 'PurchaseClimateWidget';
