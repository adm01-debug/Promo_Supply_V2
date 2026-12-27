import { useState, useEffect, useCallback, useMemo } from "react";
import Fuse from "fuse.js";
import { 
  Clock, 
  Check, 
  X, 
  User,
  DollarSign,
  Calendar,
  ArrowUpRight,
  Bell,
  BellRing,
  AlertTriangle,
  Filter,
  ChevronDown,
  Timer,
  Eye,
  History,
  Sparkles,
  Zap
} from "lucide-react";

import { normalizeText } from "@/hooks/useFuseSearch";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriorityIndicator } from "@/components/ui/indicators/PriorityIndicator";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, formatCurrency } from "@/lib/utils";
import { useApprovalNotifications } from "@/hooks/useApprovalNotifications";
import { useApprovalWorkflow, type ApprovalStep, type ApprovalWorkflowWithRelations } from "@/hooks/useApprovalWorkflow";
import { toast } from "@/lib/feedbackToast";
import { useAuth } from "@/features/auth";
import { resolverTenantId } from "@/lib/tenant";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { useCallbackSemAlcada } from "@/hooks/useAlcadaSemRegra";
import { AVISO_PEDIDO_PROPRIO, ehPedidoProprio } from "@/features/aprovacoes/pedidoProprio";
import {
  PendingApprovalItem,
  normalizarPrioridade,
  calcularRotuloAlcadaDD135,
  SortOption,
  FilterStatus,
  getTimeStatus,
  getTimeProgress,
} from "./pending-approvals/pendingApprovalsData";
import { RejectModal, DetailsModal } from "./pending-approvals/ApprovalModals";
import { resolveApprovalDeadline } from "./pending-approvals/deadlineFallback";

const ACAO_HISTORICO_LABEL: Record<string, string> = {
  created: "Workflow criado",
  approved: "Aprovado",
  rejected: "Rejeitado",
  escalated: "Escalado",
  delegated: "Delegado",
  reminder_sent: "Lembrete enviado",
  cancelled: "Cancelado",
};

const rotuloHistorico = (acao: string) => ACAO_HISTORICO_LABEL[acao] || acao;

export const PendingApprovalsList = () => {
  const {
    pendingSteps,
    // QA J3-18: `workflows` traz so status 'pending', entao a etapa de um
    // workflow que subiu por escalonamento nao casava com nada e o card caia
    // nos fallbacks -- valor R$ 0,00, numero de solicitacao inventado a partir
    // do id do workflow e links apontando para o id errado. `allWorkflows`
    // carrega todos os status.
    allWorkflows,
    allHistory,
    approveStep,
    rejectStep,
    loading: workflowLoading,
    error: workflowError,
    fetchAllHistory,
    fetchPendingSteps,
    fetchPendingWorkflows,
  } = useApprovalWorkflow();
  const [selectedApproval, setSelectedApproval] = useState<PendingApprovalItem | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [approveComment, setApproveComment] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>('prazo');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [loading, setLoading] = useState(false);
  const { user, organizationId, tenantId } = useAuth();
  const { reprocessarSemAprovador } = useCallbackSemAlcada();
  const [reprocessando, setReprocessando] = useState(false);

  // Workflows que entraram na fila sem etapa: a regra de alcada nao existia
  // quando a solicitacao foi criada (ou a regra esta sem aprovador). Antes isso
  // so aparecia na DLQ do navegador; agora fica visivel aqui e o admin resolve
  // sem depender do navegador de quem criou.
  const semAprovador = useMemo(() => {
    const comEtapa = new Set(pendingSteps.map(s => s.workflow_id));
    return allWorkflows.filter(w => w.status === 'pending' && w.total_etapas === 0 && !comEtapa.has(w.id));
  }, [pendingSteps, allWorkflows]);

  const handleReprocessar = async () => {
    if (!organizationId) return;
    setReprocessando(true);
    try {
      const criadas = await reprocessarSemAprovador(organizationId, resolverTenantId(tenantId, organizationId));
      if (criadas > 0) {
        toast.success(`${criadas} solicitacao(oes) agora tem aprovador designado`);
        await fetchPendingWorkflows();
      } else {
        toast.error('Nenhuma regra de alcada aplicavel: cadastre a regra em Solicitacoes > Matriz de Aprovacao');
      }
    } catch {
      toast.error('Nao foi possivel reprocessar as solicitacoes sem aprovador');
    } finally {
      setReprocessando(false);
    }
  };

  // Cotacoes realmente anexadas por solicitacao: o rotulo DD-135 antes assumia
  // 0 e acusava "faltam 3 cotacoes" mesmo com cotacoes ja no lugar.
  const [cotacoesPorSolicitacao, setCotacoesPorSolicitacao] = useState<Map<string, number>>(new Map());

  useEffect(() => {
    const ids = Array.from(new Set(
      allWorkflows.map(w => w.solicitacao_id).filter((id): id is string => Boolean(id))
    ));
    if (ids.length === 0) return;
    let cancelado = false;
    (async () => {
      const { data, error } = await supabase
        .from('cotacoes')
        .select('solicitacao_id')
        .in('solicitacao_id', ids);
      if (cancelado) return;
      if (error) {
        logger.error('Falha ao contar cotacoes das solicitacoes pendentes', { error: error.message });
        return;
      }
      const contagem = new Map<string, number>();
      for (const linha of data ?? []) {
        if (linha.solicitacao_id) contagem.set(linha.solicitacao_id, (contagem.get(linha.solicitacao_id) ?? 0) + 1);
      }
      setCotacoesPorSolicitacao(contagem);
    })();
    return () => { cancelado = true; };
  }, [allWorkflows]);

  // Map pendingSteps to the format expected by the UI
  const approvals: PendingApprovalItem[] = useMemo(() => {
    return pendingSteps.map((step: ApprovalStep) => {
      const workflow: ApprovalWorkflowWithRelations | undefined = allWorkflows.find(w => w.id === step.workflow_id);
      const history = allHistory.filter(h => h.workflow_id === step.workflow_id && h.acao === 'approved');
      const solicitacao = workflow?.solicitacoes ?? null;
      const categoria = workflow?.categorias ?? null;

      return {
        id: step.id,
        workflow_id: step.workflow_id,
        solicitacao_id: workflow?.solicitacao_id || step.workflow_id,
        solicitacao_numero: solicitacao?.numero || workflow?.id?.substring(0, 8) || "SOL-...",
        descricao: solicitacao?.titulo || "Aprovação pendente",
        solicitante: solicitacao?.solicitante?.full_name || "Sistema",
        valor: workflow?.valor || 0,
        data_solicitacao: workflow?.created_at || step.created_at,
        prazo_limite: resolveApprovalDeadline({
          stepPrazoLimite: step.prazo_limite,
          workflowPrazoLimite: workflow?.prazo_limite,
          workflowCreatedAt: workflow?.created_at,
          stepCreatedAt: step.created_at,
        }),
        etapa_atual: step.etapa,
        total_etapas: workflow?.total_etapas || 1,
        urgente: solicitacao?.prioridade === 'urgente',
        prioridade: normalizarPrioridade(solicitacao?.prioridade),
        alcadaDD135Label: calcularRotuloAlcadaDD135(workflow?.valor || 0, {
          cotacoesAnexadas: workflow?.solicitacao_id
            ? (cotacoesPorSolicitacao.get(workflow.solicitacao_id) ?? 0)
            : 0,
        }),
        escalado: !!step.delegacao_id,
        proprio: ehPedidoProprio(solicitacao?.solicitante_id, user?.id),
        categoria: categoria?.nome || "Geral",
        aprovadores_anteriores: history.map(h => h.usuario_nome || 'Aprovador')
      };
    });
  }, [pendingSteps, allWorkflows, allHistory, cotacoesPorSolicitacao, user?.id]);
  useEffect(() => {
    fetchAllHistory();
  }, [fetchAllHistory]);

  const historicoSelecionado = useMemo(() => {
    if (!selectedApproval) return [];
    return allHistory
      .filter(h => h.workflow_id === selectedApproval.workflow_id)
      .slice()
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [allHistory, selectedApproval]);

  const { 
    unreadCount,
    permissionGranted,
    startMonitoring,
    checkApprovalDeadlines
  } = useApprovalNotifications();

  const getMonitoringApprovals = useCallback(() => {
    return approvals.map((a: PendingApprovalItem) => ({
      id: a.id,
      solicitacaoId: a.solicitacao_numero,
      requesterName: a.solicitante,
      value: a.valor,
      createdAt: new Date(a.data_solicitacao),
      deadlineMinutes: Math.floor((new Date(a.prazo_limite).getTime() - new Date(a.data_solicitacao).getTime()) / (1000 * 60)),
      currentStage: a.etapa_atual,
      totalStages: a.total_etapas
    }));
  }, [approvals]);

  useEffect(() => {
    const cleanup = startMonitoring(getMonitoringApprovals, 30000);
    return cleanup;
  }, [startMonitoring, getMonitoringApprovals]);

  const approvalsFuse = useMemo(() => {
    const preparedApprovals = approvals.map((a: PendingApprovalItem) => ({
      ...a,
      normalizedDescricao: normalizeText(a.descricao),
      normalizedSolicitante: normalizeText(a.solicitante),
    }));
    return new Fuse(preparedApprovals, {
      isCaseSensitive: false,
      includeScore: true,
      threshold: 0.4,
      keys: [
        { name: 'solicitacao_numero', weight: 2.0 },
        { name: 'descricao', weight: 1.5 },
        { name: 'solicitante', weight: 1.5 },
        { name: 'normalizedDescricao', weight: 1.3 },
        { name: 'normalizedSolicitante', weight: 1.3 },
      ],
    });
  }, [approvals]);

  const filteredApprovals = useMemo(() => {
    let filtered = [...approvals];

    if (searchTerm.trim()) {
      const normalizedSearch = normalizeText(searchTerm);
      const fuseResults = approvalsFuse.search(searchTerm);
      const normalizedFuseResults = approvalsFuse.search(normalizedSearch);
      
      const seenIds = new Set<string>();
      const merged: PendingApprovalItem[] = [];
      
      [...fuseResults, ...normalizedFuseResults].forEach(r => {
        if (!seenIds.has(r.item.id)) {
          seenIds.add(r.item.id);
          merged.push(r.item);
        }
      });
      
      filtered = merged.length > 0 ? merged : filtered.filter(a => 
        a.solicitacao_numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.descricao.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.solicitante.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(a => {
        if (filterStatus === 'urgente') return a.urgente;
        if (filterStatus === 'escalado') return a.escalado;
        if (filterStatus === 'normal') return !a.urgente && !a.escalado;
        return true;
      });
    }

    filtered.sort((a, b) => {
      if (sortBy === 'prazo') return new Date(a.prazo_limite).getTime() - new Date(b.prazo_limite).getTime();
      if (sortBy === 'valor') return b.valor - a.valor;
      return new Date(b.data_solicitacao).getTime() - new Date(a.data_solicitacao).getTime();
    });

    return filtered;
  }, [approvals, searchTerm, filterStatus, sortBy, approvalsFuse]);

  const handleApprove = async (approval: PendingApprovalItem) => {
    setSelectedApproval(approval);
    setDetailsModalOpen(true);
  };

  // QA J3-12: `approveStep`/`rejectStep` nunca lancam -- capturam tudo, empurram
  // para o DLQ e devolvem `false`. O `catch` que existia aqui era codigo morto, e
  // o modal fechava e limpava o campo mesmo quando a gravacao tinha sido
  // recusada: o aprovador achava que havia decidido e a solicitacao ficava
  // parada. Fechar virou consequencia do booleano, nao do fim da chamada.
  const confirmApprove = async () => {
    if (!selectedApproval) return;
    setLoading(true);
    try {
      const gravou = await approveStep(selectedApproval.id, approveComment);
      if (!gravou) return;
      setApproveComment("");
      setDetailsModalOpen(false);
      setSelectedApproval(null);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedApproval || !rejectReason) return;
    setLoading(true);
    try {
      const gravou = await rejectStep(selectedApproval.id, rejectReason);
      if (!gravou) return;
      setRejectModalOpen(false);
      setSelectedApproval(null);
      setRejectReason("");
    } finally {
      setLoading(false);
    }
  };

  const triggerNotificationCheck = () => {
    checkApprovalDeadlines(getMonitoringApprovals(), 120, 30);
    toast.info("Verificação de prazos realizada", {
      description: "Notificações serão enviadas para aprovações próximas do limite"
    });
  };

  const urgentCount = approvals.filter(a => a.urgente).length;
  const escalatedCount = approvals.filter(a => a.escalado).length;
  const overdueCount = approvals.filter(a => getTimeStatus(a.prazo_limite).status === 'overdue').length;

  return (
    <Card className="p-6">
      {semAprovador.length > 0 && (
        <div
          role="alert"
          data-testid="aprovacao-sem-aprovador"
          className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">
                {semAprovador.length} solicitação(ões) aguardando aprovação sem aprovador designado
              </p>
              <p className="text-sm text-muted-foreground">
                Nenhuma regra de alçada atende estas compras. Elas só saem daqui quando existir regra ativa
                e a reprocessagem for rodada — enquanto isso, ninguém consegue aprovar.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={reprocessando}
            onClick={handleReprocessar}
          >
            <Zap className="w-4 h-4 mr-2" />
            {reprocessando ? 'Reprocessando…' : 'Reprocessar'}
          </Button>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Aprovações Pendentes
            <Badge variant="secondary" className="ml-1">{approvals.length}</Badge>
          </h2>
          <div className="flex flex-wrap gap-2 mt-2">
            {urgentCount > 0 && (
              <Badge variant="destructive" className="text-xs">
                <AlertTriangle className="w-3 h-3 mr-1" />
                {urgentCount} urgente(s)
              </Badge>
            )}
            {escalatedCount > 0 && (
              <Badge variant="outline" className="text-xs border-purple-500 text-purple-500">
                <ArrowUpRight className="w-3 h-3 mr-1" />
                {escalatedCount} escalada(s)
              </Badge>
            )}
            {overdueCount > 0 && (
              <Badge variant="outline" className="text-xs border-red-500 text-destructive">
                <Timer className="w-3 h-3 mr-1" />
                {overdueCount} atrasada(s)
              </Badge>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              {unreadCount} alertas
            </Badge>
          )}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" onClick={triggerNotificationCheck} className="flex items-center gap-1">
                  {permissionGranted ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                  <span className="hidden sm:inline">Verificar Prazos</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Verificar e enviar notificações para aprovações próximas do limite</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <Input placeholder="Buscar por número, descrição ou solicitante..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="sm:max-w-xs" />
        <div className="flex gap-2">
          <Select value={filterStatus} onValueChange={(v: FilterStatus) => setFilterStatus(v)}>
            <SelectTrigger className="w-[130px]">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="urgente">Urgentes</SelectItem>
              <SelectItem value="escalado">Escaladas</SelectItem>
              <SelectItem value="normal">Normais</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(v: SortOption) => setSortBy(v)}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="prazo">Por Prazo</SelectItem>
              <SelectItem value="valor">Por Valor</SelectItem>
              <SelectItem value="data">Por Data</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* List */}
      {workflowError && !workflowLoading ? (
        <div role="alert" className="text-center py-12">
          <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-destructive" />
          <p className="text-lg font-medium text-destructive">Não foi possível carregar as aprovações</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto break-words">{workflowError}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => { void fetchPendingSteps(); void fetchAllHistory(); }}
          >
            Tentar de novo
          </Button>
        </div>
      ) : workflowLoading && approvals.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <p className="text-sm text-muted-foreground">Carregando aprovações pendentes...</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-xl border border-border bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : filteredApprovals.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Check className="w-16 h-16 mx-auto mb-4 text-success" />
          <p className="text-lg font-medium">Nenhuma aprovação pendente</p>
          <p className="text-sm">
            {searchTerm || filterStatus !== 'all' ? "Tente ajustar os filtros" : "Todas as solicitações foram processadas"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredApprovals.map((approval) => {
            const timeStatus = getTimeStatus(approval.prazo_limite);
            const timeProgress = getTimeProgress(approval.data_solicitacao, approval.prazo_limite);

            return (
              <div 
                key={approval.id} 
                className={cn(
                  "p-4 rounded-xl border transition-all hover:shadow-md",
                  approval.escalado && "border-purple-500/50 bg-purple-500/5",
                  approval.urgente && !approval.escalado && "border-amber-500/50 bg-warning/5",
                  timeStatus.status === 'overdue' && "border-red-500/50 bg-destructive/5",
                  !approval.escalado && !approval.urgente && timeStatus.status !== 'overdue' && "border-border bg-card"
                )}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 relative">
                    <div className="absolute top-0 right-0 opacity-10 pointer-events-none">
                      <Sparkles className="w-12 h-12 text-primary" />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="font-mono text-sm text-primary font-medium">{approval.solicitacao_numero}</span>
                      <Badge variant="outline" className="text-xs">{approval.categoria}</Badge>
                      {/* Prioridade real da solicitacao. Antes so 'urgente' tinha
                          sinal na tela; aprovacao de prioridade 'alta' parecia
                          igual a uma 'baixa'. */}
                      <PriorityIndicator priority={approval.prioridade} size="sm" animated={false} />
                      {/* So leitura: faixa que a DD-135 preveria com fornecedor
                          ja homologado (suposicao) e cotacoes contadas de
                          verdade (ver pendingApprovalsData.ts).
                          Nao controla quem pode clicar em aprovar/reprovar. */}
                      <Badge variant="outline" className="text-[10px] text-muted-foreground" title="Informativo: não controla a aprovação">
                        {approval.alcadaDD135Label}
                      </Badge>
                      {approval.escalado && (
                        <Badge variant="outline" className="text-[10px] border-purple-500 text-purple-500">
                          <ArrowUpRight className="w-3 h-3 mr-1" />ESCALADO
                        </Badge>
                      )}
                    </div>
                    
                    <h4 className="font-medium text-foreground mb-3">{approval.descricao}</h4>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <User className="w-4 h-4" /><span>{approval.solicitante}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <DollarSign className="w-4 h-4" /><span className="font-medium text-foreground">{formatCurrency(approval.valor)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4" /><span>{new Date(approval.data_solicitacao).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <div className={cn("flex items-center gap-2", timeStatus.color)}>
                        <Timer className="w-4 h-4" /><span className="font-medium">{timeStatus.label}</span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-muted-foreground">Etapa {approval.etapa_atual} de {approval.total_etapas}</span>
                        {approval.aprovadores_anteriores.length > 0 && (
                          <span className="text-xs text-success">✓ {approval.aprovadores_anteriores.join(' → ')}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: approval.total_etapas }).map((_, i) => (
                          <div key={i} className={cn(
                            "h-2 flex-1 rounded-full transition-all duration-700",
                            i < approval.etapa_atual - 1 && "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]",
                            i === approval.etapa_atual - 1 && "bg-primary animate-pulse shadow-[0_0_15px_rgba(139,92,246,0.4)]",
                            i > approval.etapa_atual - 1 && "bg-muted"

                          )} />
                        ))}
                      </div>
                    </div>

                    <div className="mt-3">
                      <Progress 
                        value={timeProgress} 
                        className={cn(
                          "h-1.5",
                          timeStatus.status === "overdue" && "[&>div]:bg-destructive",
                          timeStatus.status === "critical" && "[&>div]:bg-warning"
                        )} 
                      />
                    </div>
                  </div>

                  <div className="flex lg:flex-col gap-2 lg:min-w-[140px]">
                    <Button size="sm" className="flex-1 lg:flex-none bg-success hover:bg-success/80" onClick={() => handleApprove(approval)} disabled={loading || approval.proprio}>
                      <Check className="w-4 h-4 mr-1" />Aprovar
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1 lg:flex-none border-red-500/50 text-destructive hover:bg-destructive/10" onClick={() => { setSelectedApproval(approval); setRejectModalOpen(true); }} disabled={loading || approval.proprio}>
                      <X className="w-4 h-4 mr-1" />Rejeitar
                    </Button>
                    {approval.proprio && (
                      <p className="text-xs text-warning lg:max-w-[140px]">{AVISO_PEDIDO_PROPRIO}</p>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" aria-label="Mais ações da aprovação" className="flex-1 lg:flex-none"><ChevronDown className="w-4 h-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setSelectedApproval(approval); setDetailsModalOpen(true); }}>
                          <Eye className="w-4 h-4 mr-2" />Ver Detalhes
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedApproval(approval); setHistoryModalOpen(true); }}>
                          <History className="w-4 h-4 mr-2" />Ver Histórico
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RejectModal
        open={rejectModalOpen}
        onOpenChange={setRejectModalOpen}
        approval={selectedApproval}
        rejectReason={rejectReason}
        onRejectReasonChange={setRejectReason}
        onConfirm={handleReject}
        loading={loading}
      />

      <DetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        approval={selectedApproval}
        approveComment={approveComment}
        onApproveCommentChange={setApproveComment}
        onConfirm={selectedApproval?.proprio ? undefined : confirmApprove}
        loading={loading}
      />

      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Histórico da aprovação {selectedApproval?.solicitacao_numero ?? ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {historicoSelecionado.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum evento de histórico registrado para esta aprovação.
              </p>
            ) : (
              historicoSelecionado.map(evento => (
                <div key={evento.id} className="rounded-xl border border-border/60 bg-muted/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{rotuloHistorico(evento.acao)}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(evento.created_at).toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{evento.usuario_nome || "Sistema"}</p>
                  {typeof evento.detalhes?.comentario === "string" && (
                    <p className="text-xs mt-1">Comentário: {String(evento.detalhes.comentario)}</p>
                  )}
                  {typeof evento.detalhes?.motivo === "string" && (
                    <p className="text-xs mt-1">Motivo: {String(evento.detalhes.motivo)}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
