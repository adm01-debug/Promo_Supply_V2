import { useMemo } from "react";
import { formatCurrency } from '@/lib/utils';
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from "recharts";
import { type SupplierHistory } from "@/hooks/usePurchaseHistory";
import { TrendingUp, AlertTriangle, CheckCircle2, ShieldCheck, Zap, DollarSign, TrendingDown, Info, ArrowRight } from "lucide-react";

interface Props {
  suppliers: SupplierHistory[];
}

const EMPTY = "—";

// Faixas de SLA usadas para colorir o ponto. Sao os mesmos limites citados na legenda:
// nenhum ponto recebe cor por metrica que o usuario nao ve.
const corPorSla = (sla: number) => (sla >= 80 ? '#10b981' : sla >= 50 ? '#f59e0b' : '#f43f5e');

export const SupplierIntelligenceConsole = ({ suppliers }: Props) => {
  const navigate = useNavigate();

  // Eixos vem direto dos pedidos registrados, contados por PEDIDO (nunca por linha de item):
  //   X = pedidos entregues no prazo / pedidos entregues que tinham data de previsao E data de
  //       entrega registradas (hook: onTimeRateMeasured / onTimeSampleSize)
  //   Y = media do desconto dos pedidos que tiveram desconto (hook: averageDiscountMeasured)
  //   Z = total gasto
  // Quem nao tem as DUAS medidas nao e plotado: ausencia de dado nao vira ponto em zero.
  // (antes o eixo Y era `100 - desconto * 2`, formula sem nenhuma fonte, e quem nao tinha SLA
  // aparecia em 0%.)
  const matrixData = useMemo(() => {
    return suppliers
      .filter((s) => s.onTimeRateMeasured !== null && s.averageDiscountMeasured !== null)
      .map(s => ({
        name: s.name,
        reliability: s.onTimeRateMeasured as number,
        slaSample: s.onTimeSampleSize,
        discount: s.averageDiscountMeasured as number,
        discountedOrders: s.discountedOrders,
        orderCount: s.orderCount,
        volume: s.totalSpent,
        quality: s.qualityScore,
        id: s.id
      }));
  }, [suppliers]);

  // Fora do grafico, com o motivo de cada um — o que foi medido continua visivel em texto.
  const foraDoGrafico = useMemo(() => {
    const semSla = suppliers.filter((s) => s.onTimeRateMeasured === null);
    const semDesconto = suppliers.filter(
      (s) => s.onTimeRateMeasured !== null && s.averageDiscountMeasured === null,
    );
    const entregasDescartadas = suppliers.reduce((t, s) => t + s.slaDiscardedNoDeliveryDate, 0);
    return { semSla, semDesconto, entregasDescartadas };
  }, [suppliers]);

  const tetoDesconto = useMemo(
    () => Math.max(5, Math.ceil(matrixData.reduce((max, d) => Math.max(max, d.discount), 0))),
    [matrixData],
  );

  const insights = useMemo(() => {
    const comSla = suppliers.filter((s) => s.onTimeRateMeasured !== null);
    const comDesconto = suppliers.filter((s) => s.averageDiscountMeasured !== null);
    const topReliable = [...comSla].sort(
      (a, b) => (b.onTimeRateMeasured as number) - (a.onTimeRateMeasured as number),
    )[0];
    const topValue = [...comDesconto].sort(
      (a, b) => (b.averageDiscountMeasured as number) - (a.averageDiscountMeasured as number),
    )[0];
    // Risco e avaliado em TODOS os fornecedores: `returnRate` (devolucao/cancelamento sobre os
    // pedidos registrados) nao depende de data de previsao nenhuma. So a clausula de SLA e que
    // exige amostra — sem amostra ela nao opina, em vez de excluir o fornecedor da avaliacao.
    const riskSupplier = suppliers.find(
      (s) => s.returnRate > 5 || (s.onTimeRateMeasured !== null && s.onTimeRateMeasured < 70),
    );

    return {
      topReliable,
      topValue,
      riskSupplier,
      comSlaCount: comSla.length,
      avaliadosPorDevolucao: suppliers.length,
    };
  }, [suppliers]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <Card className="lg:col-span-3 p-6 shadow-sm border-border/40">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Matriz de Fornecedores: SLA x Desconto
              </h3>
              <p className="text-xs text-muted-foreground">
                SLA = pedidos entregues no prazo ÷ pedidos entregues que tinham data de previsão e
                data de entrega registradas. Desconto = média do desconto dos pedidos que tiveram
                desconto. Tamanho do ponto = total gasto. Os três números desta matriz vêm dos
                pedidos registrados; fornecedor sem uma das medidas não é plotado.
              </p>
            </div>
            <div className="flex gap-2">
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 uppercase">SLA ≥ 80%</Badge>
              <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/20 uppercase">SLA 50–79%</Badge>
              <Badge variant="outline" className="text-[10px] bg-rose-500/10 text-rose-600 border-rose-500/20 uppercase">SLA &lt; 50%</Badge>
            </div>
          </div>

          {matrixData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-muted/20 rounded-2xl border border-dashed border-border/60 text-center">
              <AlertTriangle className="w-10 h-10 text-muted-foreground/40 mb-4" />
              <p className="font-medium text-foreground">Sem dado para posicionar fornecedor na matriz</p>
              <p className="text-xs text-muted-foreground/80 mt-1 max-w-md">
                Nenhum dos {suppliers.length} fornecedor(es) tem as duas medidas do gráfico (SLA e
                desconto) ao mesmo tempo. O que foi medido está listado abaixo; preencha data de
                previsão e data de entrega nos pedidos para o SLA, e o desconto no pedido para o
                eixo vertical.
              </p>
            </div>
          ) : (
            <>
              <div className="h-[400px] w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 30, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                    <XAxis
                      type="number"
                      dataKey="reliability"
                      name="SLA de entrega"
                      unit="%"
                      domain={[0, 100]}
                      tick={{ fontSize: 10 }}
                      label={{ value: "SLA de entrega (%)", position: "insideBottom", offset: -15, fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="discount"
                      name="Desconto médio"
                      unit="%"
                      domain={[0, tetoDesconto]}
                      tick={{ fontSize: 10 }}
                      label={{ value: "Desconto médio (%)", angle: -90, position: "insideLeft", fontSize: 10 }}
                    />
                    <ZAxis type="number" dataKey="volume" range={[100, 1000]} name="Volume Gasto" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover border border-border p-3 rounded-lg shadow-xl text-xs">
                              <p className="font-bold text-foreground mb-1">{data.name}</p>
                              <p className="text-muted-foreground">SLA: <span className="text-foreground font-medium">{data.reliability}%</span> ({data.slaSample} pedido(s) entregue(s) com previsão e data de entrega)</p>
                              <p className="text-muted-foreground">Desconto médio: <span className="text-foreground font-medium">{data.discount}%</span> ({data.discountedOrders} de {data.orderCount} pedido(s) com desconto)</p>
                              <p className="text-muted-foreground">Gasto: <span className="text-foreground font-medium">{formatCurrency(data.volume)}</span></p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Scatter name="Fornecedores" data={matrixData}>
                      {matrixData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={corPorSla(entry.reliability)}
                          className="opacity-70 hover:opacity-100 transition-opacity"
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {(foraDoGrafico.semDesconto.length > 0 ||
            foraDoGrafico.semSla.length > 0 ||
            foraDoGrafico.entregasDescartadas > 0) && (
            <div className="mt-3 space-y-1 text-[11px] text-muted-foreground">
              {foraDoGrafico.semDesconto.length > 0 && (
                <p className="flex items-start gap-1">
                  <Info className="w-3 h-3 mt-[2px] shrink-0" />
                  <span>
                    {foraDoGrafico.semDesconto.length} fornecedor(es) fora do gráfico por não ter
                    nenhum pedido com desconto — ausência de desconto não é desconto de 0%. SLA
                    medido:{" "}
                    {foraDoGrafico.semDesconto
                      .map(
                        (s) =>
                          `${s.name} ${s.onTimeRateMeasured}% em ${s.onTimeSampleSize} pedido(s)`,
                      )
                      .join(" · ")}
                    .
                  </span>
                </p>
              )}
              {foraDoGrafico.semSla.length > 0 && (
                <p className="flex items-start gap-1">
                  <Info className="w-3 h-3 mt-[2px] shrink-0" />
                  <span>
                    {foraDoGrafico.semSla.length} fornecedor(es) fora do gráfico por não ter pedido
                    entregue com data de previsão e data de entrega registradas, sem o que o SLA não
                    tem como ser calculado:{" "}
                    {foraDoGrafico.semSla.map((s) => s.name).join(" · ")}.
                  </span>
                </p>
              )}
              {foraDoGrafico.entregasDescartadas > 0 && (
                <p className="flex items-start gap-1">
                  <Info className="w-3 h-3 mt-[2px] shrink-0" />
                  <span>
                    {foraDoGrafico.entregasDescartadas} pedido(s) marcado(s) como entregue(s) com
                    data de previsão ficaram fora da conta de SLA por estar(em) sem data de entrega
                    registrada.
                  </span>
                </p>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4 border-l-4 border-l-emerald-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-emerald-500" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Melhor SLA</h4>
            </div>
            {insights.topReliable ? (
              <>
                <p className="text-lg font-bold truncate">{insights.topReliable.name}</p>
                <div className="flex items-center justify-between mt-2">
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/10">{insights.topReliable.onTimeRateMeasured}% SLA</Badge>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {insights.topReliable.onTimeSampleSize} pedido(s) entregue(s) com previsão e data
                  de entrega
                </p>
              </>
            ) : <p className="text-xs text-muted-foreground">{EMPTY} Nenhum pedido entregue com previsão e data de entrega registradas</p>}
          </Card>

          <Card className="p-4 border-l-4 border-l-blue-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-4 h-4 text-blue-500" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Melhor Desconto</h4>
            </div>
            {insights.topValue ? (
              <>
                <p className="text-lg font-bold truncate">{insights.topValue.name}</p>
                <div className="flex items-center justify-between mt-2">
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/10">{insights.topValue.averageDiscountMeasured}% Médio</Badge>
                  <TrendingDown className="w-4 h-4 text-blue-500" />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {insights.topValue.discountedOrders} de {insights.topValue.orderCount} pedido(s) com desconto
                </p>
              </>
            ) : <p className="text-xs text-muted-foreground">{EMPTY} Nenhum desconto registrado nos pedidos</p>}
          </Card>

          <Card className="p-4 border-l-4 border-l-rose-500 shadow-sm bg-rose-500/5">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Atenção Crítica</h4>
            </div>
            {insights.riskSupplier ? (
              <>
                <p className="text-lg font-bold truncate text-rose-600">{insights.riskSupplier.name}</p>
                <p className="text-[10px] text-rose-500 mt-1">
                  SLA{" "}
                  {insights.riskSupplier.onTimeRateMeasured === null
                    ? "não medido (sem pedido entregue com previsão e data de entrega)"
                    : `${insights.riskSupplier.onTimeRateMeasured}% em ${insights.riskSupplier.onTimeSampleSize} pedido(s)`}{" "}
                  · devolução/cancelamento {insights.riskSupplier.returnRate}%.
                </p>
              </>
            ) : suppliers.length === 0 ? (
              <p className="text-xs text-muted-foreground">{EMPTY} Nenhum fornecedor com pedido registrado</p>
            ) : (
              <div className="text-emerald-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <p className="text-xs font-medium">Nenhum risco detectado</p>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {insights.avaliadosPorDevolucao} fornecedor(es) avaliados por
                  devolução/cancelamento; {insights.comSlaCount} com SLA medido.
                </p>
              </div>
            )}
          </Card>

          <div className="p-4 rounded-lg bg-muted/40 border border-border/60 shadow-inner">
            <h4 className="text-xs font-bold text-muted-foreground uppercase mb-2 flex items-center gap-2">
              <Info className="w-3 h-3" />
              Previsão de preço
            </h4>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Indisponível: não existe modelo de previsão nem série de preço por categoria neste sistema.
              Os números acima são só os pedidos já registrados — nada de projeção.
            </p>
            <Button
              variant="link"
              className="h-auto p-0 text-[10px] mt-2 font-bold"
              title="Abre a tela de geração de pedido; a decisão de antecipar compra é sua"
              onClick={() => navigate("/gerar-ordem")}
            >
              ABRIR GERAÇÃO DE PEDIDO <ArrowRight className="w-2 h-2 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
