import { useState, useMemo, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { DynamicApprovalMatrix } from "@/components/compras/DynamicApprovalMatrix";
import { PendingApprovalsList } from "@/components/compras/PendingApprovalsList";
import { WorkflowDLQPanel } from "@/components/compras/approval/WorkflowDLQPanel";
import { useApprovalWorkflow } from "@/hooks/useApprovalWorkflow";
import { 
  ClipboardCheck, 
  Settings,
  History,
  BarChart3,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import {
  ApprovalTrendChart,
  StatusDistributionChart,
  BottleneckAnalysis,
  ApprovalKPIs,
} from "@/features/aprovacoes";

import {
  distribuicaoPorStatus,
  gargalos,
  historicoDaLista,
  inicioDaJanela,
  janelaAnteriorCoberta,
  resumirAprovacoes,
  LIMITE_ETAPAS_APROVACAO,
  LIMITE_HISTORICO_APROVACOES,
  serieMensal,
} from './aprovacoesData';
import { formatCurrency } from "@/lib/utils";

const Aprovacoes = () => {
  const [periodo, setPeriodo] = useState("6m");
  const {
    allHistory,
    allSteps,
    allWorkflows,
    workflows,
    loading,
    error: erroLeitura,
    fetchAllHistory,
    fetchAllWorkflows,
    fetchAllSteps,
    checkEscalations,
  } = useApprovalWorkflow();

  useEffect(() => {
    checkEscalations();
  }, [checkEscalations]);

  useEffect(() => {
    fetchAllHistory();
    fetchAllWorkflows();
    fetchAllSteps();
  }, [fetchAllHistory, fetchAllWorkflows, fetchAllSteps]);

  const inicio = useMemo(() => inicioDaJanela(periodo), [periodo]);

  const resumo = useMemo(
    () => resumirAprovacoes(allHistory, workflows.length, allSteps, inicio),
    [allHistory, workflows.length, allSteps, inicio],
  );

  /**
   * Periodo anterior de igual duracao, para a variacao dos KPIs: recuar os mesmos
   * meses a partir do inicio da janela atual, que tambem e o fim (exclusivo) dela.
   * `pendentes` nao entra na comparacao (e sempre o aberto de hoje), por isso 0.
   * Sem cobertura provada da janela anterior nas listas carregadas, `resumoAnterior`
   * fica null e o rodape de variacao desaparece - ver janelaAnteriorCoberta.
   */
  const inicioAnterior = useMemo(() => inicioDaJanela(periodo, inicio), [periodo, inicio]);

  const resumoAnterior = useMemo(
    () =>
      janelaAnteriorCoberta(
        allHistory,
        allSteps,
        inicioAnterior,
        LIMITE_HISTORICO_APROVACOES,
        LIMITE_ETAPAS_APROVACAO,
      )
        ? resumirAprovacoes(allHistory, 0, allSteps, inicioAnterior, inicio)
        : null,
    [allHistory, allSteps, inicioAnterior, inicio],
  );

  const tendencia = useMemo(() => serieMensal(allHistory, allSteps, periodo), [allHistory, allSteps, periodo]);

  const distribuicao = useMemo(() => distribuicaoPorStatus(allWorkflows), [allWorkflows]);

  const listaGargalos = useMemo(() => gargalos(allSteps), [allSteps]);

  const historico = useMemo(() => historicoDaLista(allHistory), [allHistory]);

  /**
   * QA-095/096/099: com a leitura falhando e nenhuma linha carregada, os cartoes
   * mostravam 0 aprovadas / 0 rejeitadas / 0 escalacoes como se fosse medicao.
   * O aviso em cima dizia o contrario do numero ao lado. Aqui o numero vira "—",
   * que e o mesmo sinal que o cartao de Tempo Medio ja usava para "sem amostra".
   *
   * Exige as tres fontes vazias de proposito: se alguma consulta trouxe dado e
   * so a outra falhou, o numero parcial e melhor que esconder tudo (e o aviso
   * acima ja diz que pode estar incompleto).
   */
  const semMedicao =
    Boolean(erroLeitura) &&
    allHistory.length === 0 &&
    allWorkflows.length === 0 &&
    allSteps.length === 0;
  const numero = (valor: number) => (semMedicao ? "—" : String(valor));

  return (
    <ModuleErrorBoundary module="aprovacoes">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Gestão de Aprovações</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie aprovações pendentes, configure regras e delegações
          </p>
        </div>

        {erroLeitura && (
          <Card
            role="alert"
            className="p-4 border-rose-500/40 bg-rose-500/5 text-sm text-rose-300"
          >
            <p className="font-semibold">Não foi possível ler os dados de aprovação.</p>
            <p className="mt-1 text-rose-200/80">
              Os números e listas abaixo podem estar incompletos — zero aqui não quer dizer que não
              existe aprovação. Recarregue a página; se persistir, avise o suporte. Detalhe:{" "}
              {erroLeitura}
            </p>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-5">
          <Card className="p-3 sm:p-4 border-amber-500/20">
            <p className="text-xs text-muted-foreground truncate">Pendentes</p>
            <p className="text-xl sm:text-2xl font-bold text-warning">{numero(resumo.pendentes)}</p>
          </Card>
          <Card className="p-3 sm:p-4 border-emerald-500/20">
            <p className="text-xs text-muted-foreground truncate">Aprovadas</p>
            <p className="text-xl sm:text-2xl font-bold text-success">{numero(resumo.aprovadas)}</p>
          </Card>
          <Card className="p-3 sm:p-4 border-red-500/20">
            <p className="text-xs text-muted-foreground truncate">Rejeitadas</p>
            <p className="text-xl sm:text-2xl font-bold text-destructive">{numero(resumo.rejeitadas)}</p>
          </Card>
          <Card className="p-3 sm:p-4 border-blue-500/20">
            <p className="text-xs text-muted-foreground truncate">Tempo Médio</p>
            <p className="text-xl sm:text-2xl font-bold text-info">{semMedicao || resumo.tempoMedioHoras === null ? "—" : `${resumo.tempoMedioHoras.toFixed(1)}h`}</p>
          </Card>
          <Card className="p-3 sm:p-4 border-purple-500/20 col-span-2 md:col-span-1">
            <p className="text-xs text-muted-foreground truncate">Escalações</p>
            <p className="text-xl sm:text-2xl font-bold text-purple-600">{numero(resumo.escalacoes)}</p>
          </Card>
        </div>

        <Tabs defaultValue="pendentes" className="space-y-4">
          <TabsList className="w-full grid grid-cols-2 gap-1 h-auto p-1 sm:grid-cols-4">
            <TabsTrigger value="pendentes" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm py-2">
              <ClipboardCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Pendentes</span>
              <Badge variant="secondary" className="ml-1 text-xs">{numero(resumo.pendentes)}</Badge>
            </TabsTrigger>
            <TabsTrigger value="config" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm py-2">
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Config</span>
            </TabsTrigger>
            <TabsTrigger value="historico" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm py-2">
              <History className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Histórico</span>
            </TabsTrigger>
            <TabsTrigger value="metricas" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm py-2">
              <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Métricas</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pendentes">
            <WorkflowDLQPanel />
            <PendingApprovalsList />
          </TabsContent>

          <TabsContent value="config">
            <DynamicApprovalMatrix />
          </TabsContent>

          <TabsContent value="historico">
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                Histórico de Aprovações
              </h2>
              <div className="space-y-3">
                {loading && historico.length === 0 && (
                  <p className="text-sm text-muted-foreground">Carregando histórico…</p>
                )}
                {!loading && historico.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {erroLeitura
                      ? "Não foi possível ler as decisões de aprovação (veja o aviso acima)."
                      : "Nenhuma decisão de aprovação registrada até agora."}
                  </p>
                )}
                {historico.map((item) => (
                  <div 
                    key={item.id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="font-mono text-sm">{item.solicitacao}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.valor ? formatCurrency(item.valor) : item.acao}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge 
                        variant={
                          item.acao === "approved" || item.acao === "Aprovado" ? "default" : 
                          item.acao === "rejected" || item.acao === "Rejeitado" ? "destructive" : 
                          item.acao === "escalated" || item.acao === "escalado_automatico" ? "secondary" :
                          "outline"
                        }
                      >
                        {item.acao === "escalated" ? "Escalado" : item.acao}
                      </Badge>
                      <div className="text-right">
                        <p className="text-sm">{item.por}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.data}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="metricas" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                Métricas de Aprovação
              </h2>
              <Select value={periodo} onValueChange={setPeriodo}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1m">Último mês</SelectItem>
                  <SelectItem value="3m">Últimos 3 meses</SelectItem>
                  <SelectItem value="6m">Últimos 6 meses</SelectItem>
                  <SelectItem value="12m">Último ano</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {resumo.taxaAprovacao === null || resumo.tempoMedioHoras === null ? (
              <Card className="p-6 text-sm text-muted-foreground">
                Sem decisões de aprovação no período selecionado — não há taxa de aprovação nem tempo médio para calcular.
              </Card>
            ) : (
              <ApprovalKPIs
                metrics={{
                  taxaAprovacao: resumo.taxaAprovacao,
                  tempoMedioGeral: resumo.tempoMedioHoras,
                  totalAprovadas: resumo.aprovadas,
                  totalRejeitadas: resumo.rejeitadas,
                  variacaoTaxaPontos:
                    resumoAnterior?.taxaAprovacao == null
                      ? null
                      : resumo.taxaAprovacao - resumoAnterior.taxaAprovacao,
                  variacaoTempoHoras:
                    resumoAnterior?.tempoMedioHoras == null
                      ? null
                      : resumo.tempoMedioHoras - resumoAnterior.tempoMedioHoras,
                }}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {allHistory.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  {erroLeitura
                    ? "Histórico indisponível: a leitura falhou (veja o aviso acima)."
                    : "Nenhuma movimentação de aprovação no período selecionado."}
                </Card>
              ) : (
                <ApprovalTrendChart data={tendencia} />
              )}
              {allWorkflows.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  {erroLeitura
                    ? "Workflows indisponíveis: a leitura falhou (veja o aviso acima)."
                    : "Nenhum workflow de aprovação registrado."}
                </Card>
              ) : (
                <StatusDistributionChart data={distribuicao} />
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {listaGargalos.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  Nenhuma etapa de aprovação em aberto no momento.
                </Card>
              ) : (
                <BottleneckAnalysis data={listaGargalos} />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </ModuleErrorBoundary>
  );
};

export default Aprovacoes;
