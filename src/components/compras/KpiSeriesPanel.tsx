import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarRange, LineChart as LineChartIcon } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/utils';
import { formatDateBR } from '@/lib/dateUtils';
import {
  DIAS_SERIE_PARADA,
  diasSemMovimento,
  ordenarPorDia,
  resumoSerie,
  valorNumero,
  type KpiSerieDia,
} from './kpiSeries';

const JANELAS: { valor: string; dias: number; rotulo: string }[] = [
  { valor: '30', dias: 30, rotulo: 'Últimos 30 dias' },
  { valor: '90', dias: 90, rotulo: 'Últimos 90 dias' },
  { valor: '180', dias: 180, rotulo: 'Últimos 180 dias' },
  { valor: '365', dias: 365, rotulo: 'Último ano' },
];

function isoDiasAtras(dias: number): string {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() - (dias - 1));
  return data.toISOString().slice(0, 10);
}

async function buscarSerie(dias: number): Promise<KpiSerieDia[]> {
  const { data, error } = await supabase.rpc('get_dashboard_kpis', {
    _from: isoDiasAtras(dias),
    _to: new Date().toISOString().slice(0, 10),
  });
  if (error) throw error;
  return data ?? [];
}

export function KpiSeriesPanel() {
  const [janela, setJanela] = useState('90');
  const dias = JANELAS.find((j) => j.valor === janela)?.dias ?? 90;

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-kpis-serie', dias],
    queryFn: () => buscarSerie(dias),
    staleTime: 5 * 60 * 1000,
  });

  const linhas = useMemo(() => data ?? [], [data]);
  const resumo = useMemo(() => resumoSerie(linhas), [linhas]);
  const paradaHa = useMemo(() => diasSemMovimento(linhas), [linhas]);
  const pontos = useMemo(
    () =>
      ordenarPorDia(linhas).map((l) => ({
        dia: String(l.dia),
        rotulo: formatDateBR(String(l.dia)),
        pedidos: valorNumero(l.total_pedidos),
        valor: valorNumero(l.valor_total),
      })),
    [linhas],
  );

  const cabecalho = (
    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
      <div>
        <CardTitle className="flex items-center gap-2 text-base">
          <LineChartIcon className="h-4 w-4 text-primary" aria-hidden="true" />
          Evolução diária de compras
        </CardTitle>
        <CardDescription>
          Pedidos e valor por dia, consolidados pelo banco (atualizados de madrugada).
        </CardDescription>
      </div>
      <Select value={janela} onValueChange={setJanela}>
        <SelectTrigger className="w-[170px]" aria-label="Janela da série">
          <CalendarRange className="mr-2 h-4 w-4" aria-hidden="true" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {JANELAS.map((j) => (
            <SelectItem key={j.valor} value={j.valor}>{j.rotulo}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </CardHeader>
  );

  if (isLoading) {
    return (
      <Card>
        {cabecalho}
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        {cabecalho}
        <CardContent>
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar a evolução diária: {error instanceof Error ? error.message : 'erro desconhecido'}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (resumo.dias === 0) {
    return (
      <Card>
        {cabecalho}
        <CardContent>
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nenhum dia consolidado nesta janela.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {cabecalho}
      <CardContent className="space-y-5">
        {paradaHa !== null && paradaHa > DIAS_SERIE_PARADA ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>
              Último pedido registrado em {formatDateBR(resumo.ultimoDiaComMovimento)} — {paradaHa} dias sem
              movimento. Os números abaixo são históricos, não a operação de hoje.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Pedidos</p>
            <p className="text-2xl font-semibold">{resumo.totalPedidos}</p>
            <p className="text-xs text-muted-foreground">em {resumo.diasComMovimento} de {resumo.dias} dias</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Valor comprado</p>
            <p className="text-2xl font-semibold">{formatCurrency(resumo.valorTotal)}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Ticket médio</p>
            <p className="text-2xl font-semibold">
              {resumo.ticketMedio === null ? '—' : formatCurrency(resumo.ticketMedio)}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Entregues</p>
            <p className="text-2xl font-semibold">{resumo.entregues}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.taxaEntrega === null ? 'sem pedidos' : `${resumo.taxaEntrega.toFixed(1)}% dos pedidos`}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Cancelados</p>
            <p className="text-2xl font-semibold">{resumo.cancelados}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.taxaCancelamento === null ? 'sem pedidos' : `${resumo.taxaCancelamento.toFixed(1)}% dos pedidos`}
            </p>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pontos} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="rotulo" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis yAxisId="valor" tick={{ fontSize: 11 }} width={70} tickFormatter={(v) => formatCurrency(Number(v))} />
              <YAxis yAxisId="pedidos" orientation="right" tick={{ fontSize: 11 }} width={34} allowDecimals={false} />
              <RechartsTooltip
                formatter={(valor, nome) =>
                  nome === 'Valor' ? formatCurrency(Number(valor)) : String(valor)
                }
              />
              <Line yAxisId="valor" type="monotone" dataKey="valor" name="Valor" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              <Line yAxisId="pedidos" type="monotone" dataKey="pedidos" name="Pedidos" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">
            {formatDateBR(resumo.primeiroDia)} a {formatDateBR(resumo.ultimoDia)}
          </Badge>
          <span>Pico de {resumo.fornecedoresNoPico} fornecedores distintos num mesmo dia.</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default KpiSeriesPanel;
