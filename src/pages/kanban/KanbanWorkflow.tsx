import { useState } from "react";
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Columns3, Clock, AlertTriangle, CheckCircle, ArrowRight, Filter, RefreshCw } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { statusSlaKanban } from "@/lib/kanbanSla";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { decidirSolicitacao, type DecisaoSolicitacao } from "@/features/aprovacoes/decidirSolicitacao";
import { AVISO_PEDIDO_PROPRIO, ehPedidoProprio } from "@/features/aprovacoes/pedidoProprio";

const STATUS_COLUMNS = [
  { id: "pendente", label: "Pendente", color: "bg-warning/10 border-yellow-500/30", textColor: "text-warning" },
  { id: "em_cotacao", label: "Em Cotação", color: "bg-purple-500/10 border-purple-500/30", textColor: "text-purple-600" },
  { id: "aprovada", label: "Aprovada", color: "bg-info/10 border-blue-500/30", textColor: "text-info" },
  { id: "em_andamento", label: "Em Andamento", color: "bg-warning/10 border-orange-500/30", textColor: "text-warning" },
  { id: "rejeitada", label: "Rejeitada", color: "bg-rose-500/10 border-rose-500/30", textColor: "text-rose-600" },
  { id: "concluida", label: "Concluída", color: "bg-success/10 border-green-500/30", textColor: "text-success" },
  { id: "cancelada", label: "Cancelada", color: "bg-destructive/10 border-red-500/30", textColor: "text-destructive" },
];

// Valid transitions per DB trigger validate_solicitacao_status_transition
const VALID_TRANSITIONS: Record<string, string[]> = {
  pendente: ["em_cotacao", "aprovada", "rejeitada", "cancelada"],
  em_cotacao: ["aprovada", "rejeitada", "cancelada"],
  aprovada: ["em_andamento", "cancelada"],
  em_andamento: ["concluida", "cancelada"],
  rejeitada: ["pendente"],
  concluida: [],
  cancelada: [],
};

const KanbanWorkflow = () => {
  const [prioridadeFilter, setPrioridadeFilter] = useState<string>("all");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, tenantId, organizationId } = useAuth();

  const { data: solicitacoes, error: erroDaLista } = useQuery({
    queryKey: ["kanban-solicitacoes"],
    queryFn: async () => {
      // `.limit(200)` cortava a carteira em silencio: passada a 201a solicitacao os
      // contadores das colunas ficavam errados e o card nao aparecia (cenario J5-20).
      const PAGINA = 1000;
      const linhas: {
        id: string; numero: string; titulo: string; status: string; prioridade: string;
        valor_estimado: number | null; created_at: string;
        data_necessidade: string | null; departamento: string | null; solicitante_id: string | null;
      }[] = [];
      for (let pagina = 0; pagina < 100; pagina++) {
        const { data, error } = await supabase
          .from("solicitacoes")
          .select("id, numero, titulo, status, prioridade, valor_estimado, created_at, data_necessidade, departamento, solicitante_id")
          .order("created_at", { ascending: false })
          .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1);
        if (error) throw error;
        linhas.push(...(data ?? []));
        if (!data || data.length < PAGINA) break;
      }
      return linhas;
    },
  });

  // QA J3-24: este `update({ status })` cru aprovava uma compra em um clique, sem
  // fluxo de aprovacao e sem registro de quem decidiu nem de qual valor foi
  // autorizado. Era a MESMA causa raiz do painel de urgencia, por outra porta.
  // Aprovar e rejeitar passam pela regra unica de `decidirSolicitacao`, que manda
  // para /aprovacoes quando ha fluxo aberto e grava a trilha quando nao ha. Os
  // outros status (em_cotacao, em_andamento, concluida, cancelada) nao sao decisao
  // de alcada e seguem pelo caminho direto.
  const DECISOES_DE_ALCADA = new Set<string>(["aprovada", "rejeitada"]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      id,
      newStatus,
      valorEstimado,
    }: { id: string; newStatus: string; valorEstimado?: number | null }) => {
      if (DECISOES_DE_ALCADA.has(newStatus)) {
        const r = await decidirSolicitacao({
          solicitacaoId: id,
          decisao: newStatus as DecisaoSolicitacao,
          tenantId: tenantId ?? organizationId,
          usuarioId: user?.id,
          usuarioNome: user?.email,
          origem: "kanban",
          valorEstimado,
        });
        if (r.situacao === "fluxo_aberto") {
          toast.error("Esta solicitação tem fluxo de aprovação aberto: decida pelas etapas em Aprovações.");
          navigate("/aprovacoes");
          return { avisoDeTrilha: false };
        }
        if (r.situacao === "sem_permissao") throw new Error("Sem permissão para alterar esta solicitação");
        if (r.situacao === "erro") throw new Error(r.mensagem);
        return { avisoDeTrilha: !r.trilhaGravada };
      }

      const { data, error } = await supabase
        .from("solicitacoes")
        .update({ status: newStatus })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      // RLS filtra a linha em silêncio (0 linhas, sem erro) quando o usuário não pode alterá-la.
      if (!data?.length) throw new Error("Sem permissão para alterar esta solicitação");
      return { avisoDeTrilha: false };
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["kanban-solicitacoes"] });
      if (r?.avisoDeTrilha) {
        toast.warning("Status atualizado, mas a trilha de auditoria não foi gravada.");
        return;
      }
      toast.success("Status atualizado!");
    },
    onError: (err: Error) => toast.error(err.message || "Erro ao atualizar status"),
  });

  const getSLAStatus = (createdAt: string, status: string, dataNecessidade?: string | null) =>
    statusSlaKanban({ createdAt, status, dataNecessidade });

  const filtered = solicitacoes?.filter(s =>
    prioridadeFilter === "all" || s.prioridade === prioridadeFilter
  );

  const getColumnItems = (statusId: string) =>
    filtered?.filter(s => s.status === statusId) || [];

  const getValidTargets = (currentStatus: string, proprio: boolean) => {
    const targets = (VALID_TRANSITIONS[currentStatus] || []).filter(t => !(proprio && DECISOES_DE_ALCADA.has(t)));
    return STATUS_COLUMNS.filter(c => targets.includes(c.id));
  };

  return (
    
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Columns3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Kanban Workflow</h1>
              <p className="text-sm text-muted-foreground">Visão visual do fluxo de solicitações</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={prioridadeFilter} onValueChange={setPrioridadeFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="critica">Crítica</SelectItem>
                <SelectItem value="alta">Alta</SelectItem>
                <SelectItem value="media">Média</SelectItem>
                <SelectItem value="baixa">Baixa</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => queryClient.invalidateQueries({ queryKey: ["kanban-solicitacoes"] })}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {erroDaLista && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            Não foi possível carregar as solicitações: {erroDaLista.message}. Coluna vazia aqui não quer dizer que não há solicitação.
          </p>
        )}

        <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: "70vh" }}>
          {STATUS_COLUMNS.map(col => {
            const items = getColumnItems(col.id);
            return (
              <div key={col.id} className={`flex-shrink-0 w-72 rounded-lg border ${col.color} p-3`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className={`font-semibold text-sm ${col.textColor}`}>{col.label}</h3>
                  <Badge variant="secondary" className="text-xs">{items.length}</Badge>
                </div>
                <div className="space-y-2 max-h-[65vh] overflow-y-auto">
                  {items.map(item => {
                    const sla = getSLAStatus(item.created_at, item.status, item.data_necessidade);
                    const proprio = ehPedidoProprio(item.solicitante_id, user?.id);
                    const validTargets = getValidTargets(col.id, proprio);
                    return (
                      <Card key={item.id} className="cursor-pointer hover:shadow-md transition-shadow">
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-1">
                            <p className="text-xs font-mono text-muted-foreground">{item.numero}</p>
                            {sla === "critical" && <AlertTriangle className="h-3.5 w-3.5 text-destructive flex-shrink-0" />}
                            {sla === "warning" && <Clock className="h-3.5 w-3.5 text-warning flex-shrink-0" />}
                            {sla === "ok" && item.status === "concluida" && <CheckCircle className="h-3.5 w-3.5 text-success flex-shrink-0" />}
                          </div>
                          <p className="text-sm font-medium leading-tight line-clamp-2">{item.titulo}</p>
                          <div className="flex items-center gap-1 flex-wrap">
                            <Badge variant={
                              item.prioridade === "critica" ? "destructive" :
                              item.prioridade === "alta" ? "default" : "secondary"
                            } className="text-[10px] px-1.5 py-0">
                              {item.prioridade}
                            </Badge>
                            {item.valor_estimado && (
                              <span className="text-[10px] text-muted-foreground">
                                {formatCurrency(Number(item.valor_estimado))}
                              </span>
                            )}
                          </div>
                          {item.departamento && (
                            <p className="text-[10px] text-muted-foreground">{item.departamento}</p>
                          )}
                          {proprio && (col.id === "pendente" || col.id === "em_cotacao") && (
                            <p className="text-[10px] text-warning">{AVISO_PEDIDO_PROPRIO}</p>
                          )}
                          {validTargets.length > 0 && (
                            <div className="flex gap-1 pt-1 flex-wrap">
                              {validTargets.map(target => (
                                <Button
                                  key={target.id}
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[10px] px-2"
                                  onClick={() => updateStatusMutation.mutate({ id: item.id, newStatus: target.id, valorEstimado: item.valor_estimado ?? null })}
                                >
                                  <ArrowRight className="h-3 w-3 mr-1" />
                                  {target.label}
                                </Button>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                  {items.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">Nenhum item</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    
  );
};

export default KanbanWorkflow;
