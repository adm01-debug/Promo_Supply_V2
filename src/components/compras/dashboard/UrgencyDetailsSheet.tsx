import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { logger } from '@/lib/logger';
import { mensagemDeErroDaEdge } from '@/lib/invokeEdge';
import { motivoOrcamento } from '@/lib/motivoOrcamento';
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle, 
  SheetDescription,
  SheetFooter
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusTimeline } from "@/components/compras/StatusTimeline";
import { AVISO_PEDIDO_PROPRIO, ehPedidoProprio } from "@/features/aprovacoes/pedidoProprio";
import { 
  Clock, 
  Calendar, 
  User, 
  Building2, 
  Tag, 
  AlertTriangle,
  FileText,
  History,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Zap,
  Send
} from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "@/lib/feedbackToast";
import { useAuth } from "@/features/auth";
import { resolverTenantId } from "@/lib/tenant";
import { MENSAGEM_AUTOAPROVACAO } from "@/features/aprovacoes/decidirSolicitacao";

interface UrgencyDetailsSheetProps {
  itemId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdate?: (id: string, newStatus: string) => void;
}

export const UrgencyDetailsSheet = ({ 
  itemId, 
  isOpen, 
  onClose,
  onStatusUpdate 
}: UrgencyDetailsSheetProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, organizationId, tenantId } = useAuth();
  const [activeTab, setActiveTab] = useState<'details' | 'history'>('details');
  const [escalando, setEscalando] = useState<'gerencia' | 'comprador' | null>(null);

  /**
   * Escalonamento e alerta ao comprador gravam notificação in-app real via
   * edge `escalate-solicitacao`. Antes daqui os dois botões só exibiam toast,
   * sem nenhum efeito no banco.
   */
  const notificar = useMutation({
    mutationFn: async (target: 'gerencia' | 'comprador') => {
      if (!itemId) throw new Error("Solicitação não identificada.");
      setEscalando(target);
      const { data, error } = await supabase.functions.invoke('escalate-solicitacao', {
        body: { solicitacao_id: itemId, target },
      });
      if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao enviar a notificação."));
      if (!data?.success) throw new Error(data?.error || "Nenhum destinatário recebeu a notificação.");
      return data as { destinatarios: number; notificacoes_criadas: number };
    },
    onSuccess: (data, target) => {
      toast.success(
        target === 'gerencia'
          ? `Escalonamento enviado para ${data.notificacoes_criadas} gestor(es).`
          : `Alerta enviado para ${data.notificacoes_criadas} comprador(es).`
      );
      void queryClient.invalidateQueries({ queryKey: ['solicitacao-detalhes', itemId] });
    },
    onError: (error: unknown) => {
      logger.error('Falha ao notificar escalonamento', { error });
      toast.error(error instanceof Error ? error.message : "Falha ao enviar a notificação.");
    },
    onSettled: () => setEscalando(null),
  });

  const { data: item, isLoading } = useQuery({
    queryKey: ['solicitacao-detalhes', itemId],
    queryFn: async () => {
      if (!itemId) return null;
      
      const { data, error } = await supabase
        .from('solicitacoes')
        .select(`
          *,
          fornecedor:fornecedores(razao_social, nome_fantasia),
          categoria:categorias(nome),
          cotacoes(id, created_at, valor_total, fornecedores(razao_social))
        `)
        .eq('id', itemId)
        .single();
        
      if (error) throw error;
      if (!data.solicitante_id) return data;
      // Sem FK para `profiles`: o nome vem numa segunda consulta, por `user_id`.
      const { data: solicitante } = await supabase
        .from('profiles').select('full_name').eq('user_id', data.solicitante_id).maybeSingle();
      return { ...data, solicitante };
    },
    enabled: !!itemId && isOpen
  });

  const slaInfo = useMemo(() => {
    if (!item) return null;
    
    const created = new Date(item.created_at);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - created.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    // SLA logic (can be customized)
    const slaLimit = item.prioridade === 'urgente' ? 1 : item.prioridade === 'alta' ? 3 : 5;
    const isExceeded = diffDays > slaLimit;
    
    return {
      daysSinceCreated: diffDays,
      limit: slaLimit,
      isExceeded
    };
  }, [item]);

  /**
   * O atalho do painel gravava `solicitacoes.status` direto: passava por cima do
   * fluxo de aprovação aberto (alçada e etapas de `approval_steps` ignoradas) e
   * não deixava registro de quem decidiu nem de qual valor foi autorizado.
   * Agora a decisão fica com o fluxo quando existe um pendente, e sem fluxo a
   * decisão é gravada com data e trilha em `approval_history`.
   */
  const handleUpdateStatus = async (newStatus: 'aprovada' | 'rejeitada') => {
    if (!itemId) return;

    try {
      const { data: fluxoAberto, error: erroFluxo } = await supabase
        .from('approval_workflows')
        .select('id')
        .eq('solicitacao_id', itemId)
        .eq('status', 'pending')
        .limit(1);
      if (erroFluxo) throw erroFluxo;
      if (fluxoAberto?.length) {
        toast.error("Esta solicitação tem fluxo de aprovação aberto: decida pelas etapas em Aprovações.");
        onClose();
        navigate('/aprovacoes');
        return;
      }

      const decididoEm = new Date().toISOString();
      const { data, error } = await supabase
        .from('solicitacoes')
        .update(
          newStatus === 'aprovada'
            ? { status: newStatus, data_aprovacao: decididoEm }
            : { status: newStatus }
        )
        .eq('id', itemId)
        .select('id');

      if (error?.message?.startsWith('autoaprovacao')) {
        toast.error(MENSAGEM_AUTOAPROVACAO);
        return;
      }
      // `guard_solicitacao_escrita` recusa com 42501 quem não pode alterar a linha.
      if (error && (error as { code?: string }).code === '42501') {
        toast.error("Sem permissão para alterar esta solicitação.");
        return;
      }
      if (error) throw error;
      // RLS filtra a linha em silêncio (0 linhas, sem erro) quando o usuário não pode alterá-la.
      if (!data?.length) {
        toast.error("Sem permissão para alterar esta solicitação.");
        return;
      }

      try {
        const { error: erroTrilha } = await supabase.from('approval_history').insert({
          tenant_id: resolverTenantId(tenantId, organizationId),
          solicitacao_id: itemId,
          acao: newStatus === 'aprovada' ? 'approved' : 'rejected',
          usuario_id: user?.id,
          usuario_nome: user?.email,
          detalhes: { origem: 'painel_urgencia', valor_estimado: item?.valor_estimado ?? null },
        });
        if (erroTrilha) throw erroTrilha;
        toast.success("Status atualizado com sucesso!");
      } catch (erroTrilha) {
        logger.error('Decisao gravada sem trilha em approval_history', { error: erroTrilha, itemId });
        toast.warning("Status atualizado, mas a trilha de auditoria não foi gravada.");
      }

      onStatusUpdate?.(itemId, newStatus);
    } catch (error) {
      logger.error('Unexpected error', { error });
      toast.error(motivoOrcamento(error) ?? "Erro ao atualizar status.");
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto no-scrollbar">
        {isLoading ? (
          <div className="h-full flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            <p className="text-sm text-muted-foreground">Carregando detalhes...</p>
          </div>
        ) : item ? (
          <>
            <SheetHeader className="text-left space-y-4">
              <div className="flex items-center justify-between">
                <Badge 
                  variant={slaInfo?.isExceeded ? "destructive" : "outline"}
                  className={cn(slaInfo?.isExceeded && "animate-pulse")}
                >
                  {slaInfo?.isExceeded ? "SLA EXCEDIDO" : "DENTRO DO SLA"}
                </Badge>
                <span className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                  #{item.numero || item.id.substring(0, 8)}
                </span>
              </div>
              
              <div>
                <SheetTitle className="text-2xl font-black uppercase tracking-tight leading-tight">
                  {item.titulo}
                </SheetTitle>
                <SheetDescription className="mt-2 line-clamp-2">
                  {item.descricao || "Sem descrição disponível."}
                </SheetDescription>
              </div>

              <div className="flex items-center gap-2">
                <StatusTimeline currentStatus={item.status} compact />
                <Badge variant="secondary" className="capitalize">
                  {item.status.replace('_', ' ')}
                </Badge>
              </div>
            </SheetHeader>

            <div className="mt-8 space-y-6">
              {/* Info Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-card border border-border/50">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Building2 className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Departamento</span>
                  </div>
                  <p className="text-sm font-semibold truncate">{item.departamento || "Geral"}</p>
                </div>
                <div className="p-3 rounded-xl bg-card border border-border/50">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Tag className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Categoria</span>
                  </div>
                  <p className="text-sm font-semibold truncate">{item.categoria?.nome || "Outros"}</p>
                </div>
              </div>

              {/* SLA & Timing */}
              <div className="p-4 rounded-xl bg-muted/30 border border-border/50 space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5" />
                  Performance do SLA
                </h3>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-end">
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Tempo Decorrido</p>
                      <p className="text-xl font-black">{slaInfo?.daysSinceCreated} <span className="text-xs font-medium text-muted-foreground">dias</span></p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Limite</p>
                      <p className="text-xl font-black text-primary">{slaInfo?.limit} <span className="text-xs font-medium text-muted-foreground">dias</span></p>
                    </div>
                  </div>
                  
                  <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full transition-all duration-500",
                        slaInfo?.isExceeded ? "bg-destructive" : "bg-primary"
                      )}
                      style={{ width: `${Math.min(100, (slaInfo?.daysSinceCreated || 0) / (slaInfo?.limit || 1) * 100)}%` }}
                    />
                  </div>

                  {slaInfo?.isExceeded && (
                    <div className="flex flex-col gap-2 w-full">
                      <div className="flex items-center gap-2 text-destructive bg-destructive/10 p-2 rounded-lg text-xs font-bold animate-pulse border border-destructive/20">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        ALERTA: Item excedeu o SLA de {slaInfo.limit} dias!
                      </div>
                      <Button 
                        size="sm" 
                        variant="destructive" 
                        className="h-8 text-[10px] font-black uppercase tracking-widest w-full"
                        onClick={() => notificar.mutate('gerencia')}
                        disabled={escalando !== null}
                      >
                        {escalando === 'gerencia' ? 'Enviando...' : 'Escalar para Gerência'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Solicitação Metadata */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5" />
                  Dados da Solicitação
                </h3>
                
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border/30">
                    <span className="text-xs text-muted-foreground">Solicitante</span>
                    <span className="text-xs font-bold">{(item as { solicitante?: { full_name?: string } | null }).solicitante?.full_name || "Desconhecido"}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border/30">
                    <span className="text-xs text-muted-foreground">Data da Solicitação</span>
                    <span className="text-xs font-bold">
                      {format(new Date(item.created_at), "dd 'de' MMMM, yyyy", { locale: ptBR })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border/30">
                    <span className="text-xs text-muted-foreground">Quantidade</span>
                    <span className="text-xs font-bold">{item.quantidade} {item.unidade || 'un'}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border/30">
                    <span className="text-xs text-muted-foreground">Valor Estimado</span>
                    <span className="text-xs font-black text-primary">
                      {item.valor_estimado ? formatCurrency(item.valor_estimado) : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="space-y-4 pt-4 border-t border-border">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Ações de Gestão</h3>
                <div className="grid grid-cols-1 gap-2">
                  <Button 
                    className="w-full h-11 bg-primary hover:bg-primary/90 font-black tracking-wider uppercase text-xs gap-2"
                    onClick={() => { onClose(); navigate(`/cotacao?id=${item.id}`); }}
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    Iniciar Cotação Imediata
                  </Button>
                  
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      className="flex-1 h-11 font-bold text-xs gap-2 border-primary/20 hover:bg-primary/5"
                      onClick={() => handleUpdateStatus('aprovada')}
                      disabled={ehPedidoProprio(item.solicitante_id, user?.id)}
                    >
                      <CheckCircle2 className="w-4 h-4 text-success" />
                      Aprovar
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1 h-11 font-bold text-xs gap-2 border-destructive/20 hover:bg-destructive/5"
                      onClick={() => handleUpdateStatus('rejeitada')}
                      disabled={ehPedidoProprio(item.solicitante_id, user?.id)}
                    >
                      <XCircle className="w-4 h-4 text-destructive" />
                      Rejeitar
                    </Button>
                  </div>
                  {ehPedidoProprio(item.solicitante_id, user?.id) && (
                    <p className="text-xs text-warning">{AVISO_PEDIDO_PROPRIO}</p>
                  )}
                  
                  <Button 
                    variant="ghost" 
                    className="w-full h-10 text-xs text-muted-foreground gap-2"
                    onClick={() => notificar.mutate('comprador')}
                    disabled={escalando !== null}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {escalando === 'comprador' ? 'Enviando alerta...' : 'Alertar Comprador Responsável'}
                  </Button>
                </div>
              </div>
            </div>

            <SheetFooter className="mt-8">
              <Button variant="link" className="w-full text-xs text-muted-foreground" onClick={onClose}>
                Fechar Painel de Detalhes
              </Button>
            </SheetFooter>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center space-y-4">
            <XCircle className="w-12 h-12 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Item não encontrado.</p>
            <Button variant="outline" size="sm" onClick={onClose}>Voltar</Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};