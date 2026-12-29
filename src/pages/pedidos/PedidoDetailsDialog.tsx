import { FileText, Building2, Calendar, DollarSign, Mail, MessageCircle, Clock, CheckCircle2, Truck, Info, Zap, Package, ShoppingBag, Palette, MapPin, ClipboardCheck, ArrowRight, AlertTriangle, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { usePedidos } from "@/features/pedidos";
import { useMemo, useState } from "react";
import { format } from "date-fns/format";
// Orfao desde a etapa 274: 7 indicadores prontos, nenhum importador.
// O SLAStatus e o unico com dado real no dominio (prazo de entrega do pedido).
// Os outros 6 continuam na baseline ate terem dado que os justifique.
import { SLAStatus } from "@/components/ui/indicators/MiscIndicators";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { formatDateBR } from "@/lib/dateUtils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { type Pedido } from "@/features/pedidos";
import { toast } from "@/lib/feedbackToast";
import type { Database } from "@/integrations/supabase/types";
import { motion, AnimatePresence } from "framer-motion";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { emitHubEvent } from "@/lib/hubEvents";
import { ProductionRoutingEngine, SourcingIntelligenceBanner } from "@/components/compras/ProductionRoutingEngine";
import { SupplierInteractionLog, type InteracaoFornecedor } from "@/components/compras/SupplierInteractionLog";
import { EnhancedPedidoTimeline, type TimelineStep } from "@/components/compras/EnhancedPedidoTimeline";
import { useComprovantesFornecedor } from "@/hooks/useComprovantesFornecedor";
import { documentosDaTimeline } from "@/features/pedidos/documentosDaTimeline";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { OrderPreviewModal } from "@/components/compras/OrderPreviewModal";
import { NovaDevolucaoModal } from "@/pages/devolucoes/DevolucoesModals";
import { PedirPagamentoBotao } from "@/components/pedidos/SolicitarPagamentoDialog";
import { LiberarColetaBotao } from "@/components/pedidos/LiberarColetaDialog";
import { ComprovantesPagamentoPedido } from "@/components/pedidos/ComprovantesPagamentoPedido";
import { SituacaoDaCompra } from "@/components/pedidos/SituacaoDaCompra";
import { TriagemRecebimentoCard } from "@/components/pedidos/TriagemRecebimentoCard";
import { AvisosRecusadosPeloFinanceiro } from "@/components/pedidos/AvisosRecusadosPeloFinanceiro";
import { OcorrenciasFornecedorPedido } from "@/components/pedidos/OcorrenciasFornecedorPedido";
import { useAuth } from "@/features/auth";
import {
  erroDaPrevisao, inputParaPrevisao, previsaoAtrasada, previsaoParaInput, rotuloDaPrevisao,
} from "./previsaoProducaoItem";

const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  pendente: { label: 'PENDENTE', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: Clock },
  aprovado: { label: 'APROVADO', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: CheckCircle2 },
  enviado: { label: 'ENVIADO', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: FileText },
  em_transito: { label: 'EM TRÂNSITO', color: 'bg-violet-500/10 text-violet-400 border-violet-500/20', icon: Truck },
  entregue: { label: 'ENTREGUE', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: CheckCircle2 },
  parcial: { label: 'ENTREGA PARCIAL', color: 'bg-orange-500/10 text-orange-400 border-orange-500/20', icon: AlertTriangle },
  cancelado: { label: 'CANCELADO', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: Info },
};

const statusSteps = [
  { id: 'pendente', label: 'PENDENTE', icon: Clock, color: 'text-amber-400', bg: 'bg-amber-400' },
  { id: 'aprovado', label: 'APROVADO', icon: CheckCircle2, color: 'text-sky-400', bg: 'bg-sky-400' },
  { id: 'enviado', label: 'ENVIADO', icon: FileText, color: 'text-indigo-400', bg: 'bg-indigo-400' },
  { id: 'em_transito', label: 'EM TRÂNSITO', icon: Truck, color: 'text-violet-400', bg: 'bg-violet-400' },
  { id: 'entregue', label: 'ENTREGUE', icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-400' },
];


export interface NotificacaoFollowUp {
  id: string;
  title: string;
  message: string;
  action_url: string | null;
  created_at: string;
  read: boolean | null;
}

export interface CotacaoFollowUpPedido {
  id: string;
  last_follow_up_at?: string | null;
  follow_up_status?: string | null;
}

/**
 * Monta o historico apenas com o que esta gravado: o follow-up do agendador na
 * cotacao do pedido e as notificacoes `cotacao_followup` que apontam para ela.
 * Sem registro, devolve lista vazia - o log nao inventa conversa.
 */
export function montarInteracoesPedido(
  cotacao: CotacaoFollowUpPedido | null | undefined,
  notificacoes: NotificacaoFollowUp[] = [],
): InteracaoFornecedor[] {
  const interacoes: InteracaoFornecedor[] = [];

  if (cotacao?.last_follow_up_at) {
    interacoes.push({
      id: `follow-up-${cotacao.id}`,
      origem: 'sistema',
      // O aviso vai para quem pediu a compra; nada sai daqui para o fornecedor.
      texto: 'Aviso do agendador a quem pediu a compra: cotacao sem resposta do fornecedor ha mais de 48h.',
      quando: cotacao.last_follow_up_at,
      situacao: cotacao.follow_up_status === 'so_no_sistema' ? 'e-mail nao enviado' : cotacao.follow_up_status ?? null,
    });
  }

  for (const notificacao of notificacoes) {
    interacoes.push({
      id: notificacao.id,
      origem: 'sistema',
      texto: notificacao.message || notificacao.title,
      quando: notificacao.created_at,
      situacao: notificacao.read ? 'lida' : 'nao lida',
    });
  }

  return interacoes.sort((a, b) => {
    const quandoA = a.quando ? new Date(a.quando).getTime() : 0;
    const quandoB = b.quando ? new Date(b.quando).getTime() : 0;
    return quandoB - quandoA;
  });
}

// Prazo de entrega: data_entrega so e preenchida quando o pedido chega (ver
// usePedidos.updateStatus). Ate la, o prazo util e data_previsao comparada com
// hoje. Pedido sem previsao nao tem prazo a exibir.
function calcularPrazo(
  pedido: Pedido,
): { diasRestantes: number; totalDays: number; entregue: boolean } | null {
  if (pedido.data_entrega) return { diasRestantes: 0, totalDays: 1, entregue: true };
  const previsao = (pedido as { data_previsao?: string | null }).data_previsao;
  if (!previsao) return null;
  const hoje = new Date();
  const alvo = parseISO(previsao);
  const emitido = pedido.data_emissao ? parseISO(pedido.data_emissao) : hoje;
  return {
    diasRestantes: differenceInCalendarDays(alvo, hoje),
    totalDays: Math.max(differenceInCalendarDays(alvo, emitido), 1),
    entregue: false,
  };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pedido: Pedido | null;
}

export const PedidoDetailsDialog = ({ open, onOpenChange, pedido }: Props) => {
  const { updateStatus } = usePedidos();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  // Espelha a RLS de pedido_itens: "Buyers coordinators admins can manage order
  // items" escreve; finance so le. Antes a trilha de etapas aparecia para todo
  // mundo e o clique de quem nao pode escrever voltava 0 linha com toast de sucesso.
  const podeGerirItens = hasRole(['admin', 'coordinator', 'buyer']);
  const [showRedespachoModal, setShowRedespachoModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  // RB-019: cancelar exige motivo (o banco tambem recusa sem ele); so este status
  // passa por um dialogo intermediario antes de chamar updateStatus.
  const [showCancelarDialog, setShowCancelarDialog] = useState(false);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  // Documentos da timeline: os comprovantes que o Finance devolveu para esta OC. O arquivo vive
  // no bucket privado `comprovantes`, entao a timeline recebe o endereco assinado; comprovante
  // sem arquivo (o Financeiro ainda vai reenviar) nao vira documento.
  const { data: comprovantesDoPedido = [] } = useComprovantesFornecedor(pedido?.id);
  const caminhosDosComprovantes = useMemo(
    () => comprovantesDoPedido.map((c) => c.arquivo_caminho).filter((c): c is string => Boolean(c)),
    [comprovantesDoPedido],
  );
  const { data: urlDosComprovantes = {} } = useQuery({
    queryKey: ["comprovante-urls", caminhosDosComprovantes],
    enabled: caminhosDosComprovantes.length > 0,
    queryFn: async () => {
      const pares = await Promise.all(
        caminhosDosComprovantes.map(async (caminho) => {
          const url = await resolveStoredFileUrl("comprovantes", caminho).catch(() => null);
          return [caminho, url] as const;
        }),
      );
      return Object.fromEntries(pares) as Record<string, string | null>;
    },
  });
  const documentosDoEnvio = useMemo(
    () => documentosDaTimeline(comprovantesDoPedido, urlDosComprovantes),
    [comprovantesDoPedido, urlDosComprovantes],
  );
  // Etapas da timeline do pedido (unifica os statusSteps locais com a linha do
  // tempo EnhancedPedidoTimeline, orfa desde a etapa 274).
  const etapasPedido = useMemo<TimelineStep[]>(() => {
    if (!pedido) return [];
    const idxAtual = statusSteps.findIndex((s) => s.id === pedido.status);
    const cancelado = pedido.status === "cancelado";
    return statusSteps.map((step, index) => {
      const concluido = !cancelado && idxAtual >= 0 && index < idxAtual;
      const atual = !cancelado && index === idxAtual;
      let data: string | undefined;
      if (step.id === "pendente" && pedido.data_emissao) data = pedido.data_emissao;
      if (step.id === "entregue" && pedido.data_entrega) data = pedido.data_entrega;
      return {
        id: step.id,
        nome: step.label,
        status: cancelado ? "erro" : atual ? "atual" : concluido ? "concluido" : "pendente",
        data,
        descricao: atual ? "Vigilancia ativa" : concluido ? "Ciclo verificado" : "Vetor pendente",
        documentos: step.id === "enviado" && documentosDoEnvio.length > 0 ? documentosDoEnvio : undefined,
      } as TimelineStep;
    });
  }, [pedido, documentosDoEnvio]);

  const handleOpenEmail = () => {
    if (!pedido?.fornecedor?.email) {
      toast.warning('Fornecedor sem e-mail cadastrado no cadastro.');
      return;
    }
    const subject = encodeURIComponent(`Comunicação - Pedido ${pedido.numero}`);
    const body = encodeURIComponent(
      `Prezado(a) ${pedido.fornecedor.nome_fantasia || pedido.fornecedor.razao_social},\n\nReferente ao pedido ${pedido.numero}.\n\n`
    );
    window.open(`mailto:${pedido.fornecedor.email}?subject=${subject}&body=${body}`, '_self');
  };

  const handleOpenHub = () => {
    if (!pedido?.fornecedor?.id) return;
    emitHubEvent('chat:open-fornecedor', { fornecedorId: pedido.fornecedor.id });
  };

  const handleUpdateStatus = async (newStatus: Pedido['status'], motivo?: string) => {
    if (!pedido) return;

    // Optimistic toast with status-specific message
    const config = statusConfig[newStatus] || statusConfig["pendente"];
    toast.info(`Atualizando pedido para ${config.label}...`, {
      icon: <config.icon className="w-4 h-4" />,
    });

    const success = await updateStatus(pedido.id, newStatus, motivo);
    if (success) {
      toast.success(`Pedido ${pedido.numero} agora está ${config.label}`, {
        description: "A linha do tempo foi atualizada em tempo real.",
        icon: <config.icon className="w-4 h-4 text-emerald-400" />,
      });
    }
  };

  const handleSolicitarCancelamento = () => {
    setMotivoCancelamento('');
    setShowCancelarDialog(true);
  };

  const handleConfirmarCancelamento = async () => {
    if (!motivoCancelamento.trim()) {
      toast.warning('Informe o motivo do cancelamento.');
      return;
    }
    await handleUpdateStatus('cancelado', motivoCancelamento);
    setShowCancelarDialog(false);
    setMotivoCancelamento('');
  };

  const invalidarItens = () => {
    queryClient.invalidateQueries({ queryKey: ['pedido-itens-extended', pedido?.id] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-solicitacoes'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-pedidos'] });
  };

  const handleUpdateItemProdStatus = async (itemId: string, newStatus: string) => {
    try {
      // `.select('id')` confere que a linha mudou: a RLS devolve 0 linhas sem erro
      // quando o papel nao pode escrever, e o toast de sucesso seria mentira.
      const { data, error } = await supabase
        .from('pedido_itens')
        .update({ status_producao: newStatus as Database['public']['Enums']['status_producao_enum'] })
        .eq('id', itemId)
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para alterar o item');

      invalidarItens();
      toast.success('Estado de produção atualizado');
    } catch (err: unknown) {
      toast.error('Erro ao atualizar produção: ' + (err as Error).message);
    }
  };

  /**
   * Grava a previsao de producao do item. Campo livre no guard de congelamento
   * fiscal de propósito (20261203010000:223), para o acompanhamento escrever
   * depois do pedido fechado. Valor vazio limpa a previsao.
   */
  const handleUpdateItemPrevisao = async (itemId: string, valor: string) => {
    const erro = erroDaPrevisao(valor, new Date());
    if (erro) {
      toast.error(erro);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('pedido_itens')
        .update({ data_previsao_producao: valor.trim() ? inputParaPrevisao(valor) : null })
        .eq('id', itemId)
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para alterar o item');

      invalidarItens();
      toast.success(valor.trim() ? 'Previsão de produção atualizada' : 'Previsão de produção removida');
    } catch (err: unknown) {
      toast.error('Erro ao atualizar a previsão: ' + (err as Error).message);
    }
  };

  const { data: itens = [], isError: itensComErro, refetch: refazerItens } = useQuery({
    queryKey: ['pedido-itens-extended', pedido?.id],
    queryFn: async () => {
      if (!pedido?.id) return [];
      const { data, error } = await supabase
        .from('pedido_itens')
        .select(`
          *,
          produto:produtos(*)
        `)
        .eq('pedido_id', pedido.id);
      if (error) throw error;
      return data;
    },
    enabled: !!pedido?.id && open
  });

  // Aba "LOG DE AUDITORIA" era um texto de espera. Agora le a trilha real
  // de `audit_logs` filtrando pelo id deste pedido.
  const {
    data: trilhaDoPedido = [],
    isLoading: carregandoTrilha,
    isError: trilhaComErro,
    refetch: refazerTrilha,
  } = useQuery({
    queryKey: ['pedido-audit-logs', pedido?.id],
    queryFn: async () => {
      if (!pedido?.id) return [];
      const { data, error } = await supabase
        .from('audit_logs')
        .select('id, action_type, entity_description, user_name, user_email, created_at, new_values')
        .eq('entity_id', pedido.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!pedido?.id && open,
  });

  const { data: cotacaoFollowUp, isLoading: carregandoCotacaoFollowUp } = useQuery({
    queryKey: ['pedido-cotacao-followup', pedido?.id, pedido?.cotacao_id, pedido?.solicitacao_id, pedido?.fornecedor_id],
    queryFn: async () => {
      if (!pedido) return null;
      if (pedido.cotacao_id) {
        const { data, error } = await supabase
          .from('cotacoes')
          .select('id, last_follow_up_at, follow_up_status')
          .eq('id', pedido.cotacao_id)
          .maybeSingle();
        if (error) throw error;
        return data ?? null;
      }
      if (!pedido.solicitacao_id) return null;
      const { data, error } = await supabase
        .from('cotacoes')
        .select('id, last_follow_up_at, follow_up_status')
        .eq('solicitacao_id', pedido.solicitacao_id)
        .eq('fornecedor_id', pedido.fornecedor_id)
        .order('created_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
    enabled: open && !!pedido?.id,
  });

  const { data: notificacoesFollowUp = [], isLoading: carregandoNotificacoesFollowUp } = useQuery({
    queryKey: ['pedido-followup-notificacoes', cotacaoFollowUp?.id],
    queryFn: async () => {
      if (!cotacaoFollowUp?.id) return [];
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, action_url, created_at, read')
        .eq('type', 'cotacao_followup')
        .eq('action_url', `/cotacao?id=${cotacaoFollowUp.id}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: open && !!cotacaoFollowUp?.id,
  });

  const interacoesPedido = useMemo(
    () => montarInteracoesPedido(cotacaoFollowUp, notificacoesFollowUp as NotificacaoFollowUp[]),
    [cotacaoFollowUp, notificacoesFollowUp],
  );
  const carregandoFollowUp = carregandoCotacaoFollowUp || carregandoNotificacoesFollowUp;

  if (!pedido) return null;
  const config = statusConfig[pedido.status] || statusConfig["pendente"];
  const StatusIcon = config.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="dialog-desc" className="max-w-4xl max-h-[85vh] overflow-y-auto p-0 bg-[#0a0a0f] border-white/5 rounded-[2.5rem] backdrop-blur-3xl shadow-2xl">
          <p id="dialog-desc" className="sr-only">Detalhes e ações do pedido selecionado.</p>
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-sky-600" />

        <DialogHeader className="p-8 pb-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center border shadow-inner", config.color)}>
                <StatusIcon className="w-7 h-7" />
              </div>
              <div>
                <DialogTitle className="text-3xl font-black text-white tracking-tighter uppercase font-mono">
                   {pedido.numero}
                </DialogTitle>
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
                   <Calendar className="w-3 h-3" />
                   Emitido em: {formatDateBR(pedido.data_emissao, 'dd MMM yyyy')}
                </p>
              </div>
                  {(() => {
                    const prazo = calcularPrazo(pedido);
                    if (!prazo) return null;
                    if (prazo.entregue) {
                      return (
                        <p className="text-[10px] text-emerald-400 font-black uppercase tracking-[0.2em] mt-1 flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3" />
                          Entregue em: {pedido.data_entrega ? format(parseISO(pedido.data_entrega), 'dd MMM yyyy') : '—'}
                        </p>
                      );
                    }
                    return (
                      <div className="mt-3 max-w-[260px]">
                        <p className="text-[9px] text-zinc-500 font-black uppercase tracking-[0.2em] mb-1">
                          Previsao de entrega: {format(parseISO((pedido as { data_previsao: string }).data_previsao), 'dd MMM yyyy')}
                        </p>
                        <SLAStatus daysRemaining={prazo.diasRestantes} totalDays={prazo.totalDays} size="sm" />
                      </div>
                    );
                  })()}
            </div>
            <div className="flex items-center gap-3">
               <Button
                 variant="outline"
                 onClick={() => setShowPreview(true)}
                 aria-label="Imprimir pedido"
                 className="h-10 rounded-xl bg-white/[0.03] border-white/10 font-black text-[9px] uppercase tracking-widest hover:bg-white/10"
               >
                 <FileText className="w-3.5 h-3.5 mr-2" /> IMPRIMIR
               </Button>
               <Badge className={cn("px-5 py-2 rounded-full font-black text-[10px] tracking-widest uppercase border-none", config.color)}>
                 {config.label}
               </Badge>
               <DropdownMenu>
                 <DropdownMenuTrigger asChild>
                   <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer">
                     <Zap className="w-4 h-4" />
                   </div>
                 </DropdownMenuTrigger>
                 <DropdownMenuContent className="bg-[#0a0a0f] border-white/10 rounded-2xl backdrop-blur-3xl p-2 min-w-[200px]">
                   <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-3 py-2">Alterar Estado do Vetor</p>
                   {Object.entries(statusConfig).map(([key, cfg]) => {
                     const Icon = cfg.icon;
                     return (
                       <DropdownMenuItem
                         key={key}
                         onClick={() => key === 'cancelado' ? handleSolicitarCancelamento() : handleUpdateStatus(key as Pedido['status'])}
                         className="flex items-center gap-3 py-3 px-3 rounded-xl hover:bg-white/5 cursor-pointer transition-all group"
                       >
                         <div className={cn("p-2 rounded-lg border border-white/5", cfg.color.split(' ')[0])}>
                           <Icon className="w-3.5 h-3.5" />
                         </div>
                         <span className="text-xs font-bold text-zinc-300 group-hover:text-white uppercase tracking-tighter">{cfg.label}</span>
                       </DropdownMenuItem>
                     );
                   })}
                 </DropdownMenuContent>
               </DropdownMenu>
            </div>
          </div>
        </DialogHeader>

        <div className="p-8">
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="w-full grid grid-cols-4 bg-white/[0.03] border border-white/5 h-14 p-1 rounded-2xl mb-8">
               <TabsTrigger value="overview" className="text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white/[0.05] rounded-xl transition-all">MONITORAMENTO</TabsTrigger>
              <TabsTrigger value="itens" className="text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white/[0.05] rounded-xl transition-all">ATIVOS & PRODUÇÃO</TabsTrigger>
              <TabsTrigger value="financial" className="text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white/[0.05] rounded-xl transition-all">FINANCEIRO</TabsTrigger>
              <TabsTrigger value="history" className="text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white/[0.05] rounded-xl transition-all">LOG DE AUDITORIA</TabsTrigger>
            </TabsList>

            <AnimatePresence mode="sync">
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                <TabsContent value="overview" className="mt-0 space-y-6 focus-visible:ring-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-6">
                      <ProductionRoutingEngine items={itens as unknown as Parameters<typeof ProductionRoutingEngine>[0]['items']} />

                      <Card className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-violet-400" />
                          Entidade Fornecedora
                        </h3>
                        <div className="space-y-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center font-black text-zinc-400 uppercase tracking-tighter">
                              {pedido.fornecedor?.razao_social?.slice(0, 2)}
                            </div>
                            <div>
                              <p className="font-black text-white uppercase text-sm tracking-tight leading-tight">{pedido.fornecedor?.razao_social || 'ENTIDADE CONFIDENCIAL'}</p>
                              <p className="text-[10px] text-zinc-600 font-black uppercase mt-1 tracking-widest">Provedor Autorizado</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3 pt-2">
                             <Button variant="outline" onClick={handleOpenEmail} className="h-10 rounded-xl bg-white/[0.03] border-white/10 font-black text-[9px] uppercase tracking-widest hover:bg-white/10">
                              <Mail className="w-3.5 h-3.5 mr-2" /> E-MAIL CRIPTOGRAFADO
                            </Button>
                            <Button variant="outline" onClick={handleOpenHub} className="h-10 rounded-xl bg-white/[0.03] border-white/10 font-black text-[9px] uppercase tracking-widest hover:bg-white/10">
                              <MessageCircle className="w-3.5 h-3.5 mr-2" /> HUB DE COMUNICAÇÃO
                            </Button>
                          </div>
                        </div>

                        <SourcingIntelligenceBanner items={itens as unknown as Parameters<typeof SourcingIntelligenceBanner>[0]['items']} />
                        <SupplierInteractionLog
                          supplierName={pedido.fornecedor?.nome_fantasia || pedido.fornecedor?.razao_social}
                          interacoes={interacoesPedido}
                          carregando={carregandoFollowUp}
                        />
                      </Card>
                    </div>

                    <Card className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-8 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-violet-400" />
                        Linha do Tempo de Fulfillment Neural
                      </h3>

                      <div className="relative">
                        {/* Status Timeline */}
                        <div className="space-y-8 relative">
                          {statusSteps.map((step, index) => {
                            const isCompleted = statusSteps.findIndex(s => s.id === pedido.status) >= index;
                            const isCurrent = pedido.status === step.id;
                            const isCancelled = pedido.status === 'cancelado';

                            return (
                              <div key={step.id} className="relative flex items-start gap-4">
                                {index < statusSteps.length - 1 && (
                                  <div
                                    className={cn(
                                      "absolute left-5 top-10 w-[2px] h-[calc(100%+8px)] transition-all duration-500",
                                      isCompleted && !isCurrent ? "bg-gradient-to-b from-violet-500 to-fuchsia-500" : "bg-white/5"
                                    )}
                                  />
                                )}

                                <div className={cn(
                                  "relative z-10 w-10 h-10 rounded-xl flex items-center justify-center border transition-all duration-500 shadow-lg",
                                  isCurrent ? cn("scale-110 border-white/20", step.bg, "shadow-violet-500/20") :
                                  isCompleted ? "bg-white/5 border-white/10" : "bg-zinc-900/50 border-white/5 opacity-40"
                                )}>
                                  <step.icon className={cn("w-5 h-5", isCurrent ? "text-white" : isCompleted ? step.color : "text-zinc-600")} />

                                  {isCurrent && (
                                    <motion.div
                                      layoutId="active-glow"
                                      className="absolute inset-0 rounded-xl bg-white/20 blur-md"
                                      animate={{ opacity: [0.2, 0.5, 0.2] }}
                                      transition={{ duration: 2, repeat: Infinity }}
                                    />
                                  )}
                                </div>

                                <div className="pt-1.5 flex-1">
                                  <div className="flex items-center justify-between">
                                    <p className={cn(
                                      "text-[10px] font-black tracking-widest uppercase transition-colors",
                                      isCurrent ? "text-white" : isCompleted ? "text-zinc-300" : "text-zinc-600"
                                    )}>
                                      {step.label}
                                    </p>
                                    {isCurrent && (
                                      <Badge variant="outline" className="text-[8px] font-black uppercase border-violet-500/30 text-violet-400 px-2 py-0 animate-pulse">
                                        ESTADO ATIVO
                                      </Badge>
                                    )}
                                  </div>
                                  <p className={cn(
                                    "text-[9px] font-bold mt-1 uppercase",
                                    isCurrent ? "text-zinc-400" : "text-zinc-700"
                                  )}>
                                    {isCurrent ? "Vigilância Ativa" : isCompleted ? "Ciclo Verificado" : "Vetor Pendente"}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </Card>

                  </div>

                  <Card className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-violet-400" />
                      Timeline detalhada
                    </h3>
                    <EnhancedPedidoTimeline
                      etapas={etapasPedido}
                      pedidoNumero={pedido.numero ?? undefined}
                      fornecedor={pedido.fornecedor?.nome_fantasia || pedido.fornecedor?.razao_social}
                      valorTotal={pedido.valor_total ?? undefined}
                      prazoFinal={(pedido.data_entrega || (pedido as { data_previsao?: string | null }).data_previsao) ?? undefined}
                      orientacao="vertical"
                    />
                  </Card>
                  {pedido.observacoes && (
                    <Card className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-3 flex items-center gap-2">
                        <Info className="w-4 h-4 text-violet-400" />
                        Briefing Executivo
                      </h3>
                      <p className="text-xs text-zinc-300 font-bold leading-relaxed">{pedido.observacoes}</p>
                    </Card>
                  )}
                  {pedido.status === 'cancelado' && (pedido as { motivo_cancelamento?: string | null }).motivo_cancelamento && (
                    <Card className="p-6 bg-rose-500/5 border-rose-500/20 rounded-3xl backdrop-blur-2xl">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-400 mb-3 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        Motivo do Cancelamento
                      </h3>
                      <p className="text-xs text-zinc-300 font-bold leading-relaxed">
                        {(pedido as { motivo_cancelamento?: string | null }).motivo_cancelamento}
                      </p>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="itens" className="mt-0 space-y-6 focus-visible:ring-0">
                  <div className="grid grid-cols-1 gap-6">
                    {itensComErro && (
                      <div className="flex items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
                        <p role="alert" className="text-xs text-destructive font-bold uppercase tracking-widest">
                          Nao foi possivel carregar os itens deste pedido.
                        </p>
                        <Button variant="outline" size="sm" onClick={() => void refazerItens()}>Tentar de novo</Button>
                      </div>
                    )}
                    {itens.map((item) => {
                      const tipo = item.produto?.tipo_produto || 'fabricado';
                      const statusProd = item.status_producao || 'pendente';
                      const previsao = item.data_previsao_producao as string | null;
                      const atrasado = previsaoAtrasada(previsao, statusProd, new Date());
                      const rotuloPrevisao = rotuloDaPrevisao(previsao, statusProd, new Date());

                      const tipoConfig = {
                        importado: { icon: ShoppingBag, label: 'PRONTA ENTREGA (IMPORT)', color: 'text-sky-400', bg: 'bg-sky-500/10' },
                        fabricado: { icon: Package, label: 'LISO (FABRICAÇÃO)', color: 'text-amber-400', bg: 'bg-amber-500/10' },
                        personalizado: { icon: Palette, label: 'PERSONALIZADO (DIRETO)', color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/10' },
                      }[tipo as 'importado' | 'fabricado' | 'personalizado'];

                      const prodSteps = [
                        { id: 'pendente', label: 'EM FILA' },
                        { id: 'primeira_peca', label: 'AUDITORIA 1ª PEÇA' },
                        { id: 'em_producao', label: 'PRODUÇÃO' },
                        { id: 'personalizando', label: 'CUSTOMIZAÇÃO' },
                        { id: 'concluido', label: 'VERIFICADO' },
                      ];

                      return (
                        <Card key={item.id} className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                          <div className="flex flex-col md:flex-row gap-6">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-4">
                                <Badge className={cn("px-3 py-1 rounded-lg font-black text-[9px] uppercase tracking-widest border-none", tipoConfig.bg, tipoConfig.color)}>
                                  <tipoConfig.icon className="w-3.5 h-3.5 mr-2" />
                                  {tipoConfig.label}
                                </Badge>
                                {item.produto?.localizacao_coleta && (
                                  <Badge variant="outline" className="px-3 py-1 rounded-lg font-black text-[9px] uppercase tracking-widest border-white/10 text-zinc-400">
                                    <MapPin className="w-3.5 h-3.5 mr-2" />
                                    {item.produto.localizacao_coleta}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center justify-between">
                                <h4 className="text-lg font-black text-white uppercase tracking-tight">{item.descricao}</h4>
                                {item.produto_id && (
                                  <Badge variant="outline" className="px-2 py-0.5 rounded-md text-[9px] font-black border-violet-500/20 text-violet-400 bg-violet-500/5">
                                    VINCULADO AO CATÁLOGO
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[10px] text-zinc-500 font-black uppercase mt-1 tracking-widest">
                                Quantidade: {item.quantidade} {item.unidade} • Lead Time: {item.produto?.lead_time_dias || 0} Dias
                              </p>
                              {statusProd === 'primeira_peca' && (
                                <Badge variant="outline" className="mt-3 px-3 py-1 rounded-lg font-black text-[9px] uppercase tracking-widest border-rose-500/20 text-rose-400 bg-rose-500/5">
                                  <AlertTriangle className="w-3.5 h-3.5 mr-2" />
                                  Crítico: Auditoria de 1ª Peça Necessária
                                </Badge>
                              )}
                            </div>

                            <div className="flex-1 bg-white/[0.03] p-5 rounded-2xl border border-white/5 relative group/pipeline">
                              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-6 flex items-center justify-between">
                                PIPELINE DE PRODUÇÃO
                                <span className={cn("transition-colors", statusProd === 'primeira_peca' ? "text-rose-400 animate-pulse" : "text-violet-400")}>
                                  {statusProd === 'primeira_peca' ? 'AGUARDANDO APROVAÇÃO 1ª PEÇA' : 'MONITORAMENTO RÍGIDO'}
                                </span>
                              </p>
                              <div className="flex items-center justify-between gap-1 relative h-10">
                                <div className="absolute top-1/2 left-0 w-full h-[2px] bg-white/5 -translate-y-1/2" />
                                {prodSteps.map((step, idx) => {
                                  const isActive = statusProd === step.id;
                                  const isPast = prodSteps.findIndex(s => s.id === statusProd) > idx;
                                  // Quem nao escreve em pedido_itens (finance) ve a trilha, nao clica
                                  // nela: o clique voltava 0 linha da RLS com toast de sucesso.
                                  const marcador = (
                                    <>
                                      <div className={cn(
                                        "w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center",
                                        podeGerirItens && "hover:scale-125",
                                        isActive ? "bg-violet-500 border-white scale-125 shadow-[0_0_15px_rgba(139,92,246,0.5)]" :
                                        isPast ? "bg-emerald-500 border-emerald-500/50" : "bg-zinc-800 border-white/10"
                                      )}>
                                        {isPast && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                                      </div>
                                      <span className={cn(
                                        "absolute -bottom-8 text-[7px] font-black whitespace-nowrap uppercase tracking-tighter transition-all",
                                        isActive ? "opacity-100 translate-y-0 text-white" : "opacity-0 translate-y-1 group-hover/step:opacity-100 group-hover/step:translate-y-0 text-zinc-600"
                                      )}>
                                        {step.label}
                                      </span>
                                    </>
                                  );
                                  if (!podeGerirItens) {
                                    return (
                                      <div key={step.id} className="relative z-10 flex flex-col items-center group/step">
                                        {marcador}
                                      </div>
                                    );
                                  }
                                  return (
                                    <div
                                      key={step.id}
                                      role="button"
                                      tabIndex={0}
                                      aria-label={`Marcar etapa ${step.label} do item`}
                                      className="relative z-10 flex flex-col items-center group/step cursor-pointer"
                                      onClick={() => handleUpdateItemProdStatus(item.id, step.id)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          handleUpdateItemProdStatus(item.id, step.id);
                                        }
                                      }}
                                    >
                                      {marcador}
                                    </div>
                                  );
                                })}
                              </div>
                              <div
                                className="mt-12 flex flex-wrap items-center gap-3"
                                data-testid={`previsao-producao-${item.id}`}
                              >
                                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-600">
                                  Previsão de produção
                                </span>
                                {podeGerirItens ? (
                                  <input
                                    type="date"
                                    className="h-8 rounded-lg border border-white/10 bg-white/[0.03] px-2 text-xs font-bold text-white"
                                    aria-label={`Previsão de produção de ${item.descricao}`}
                                    value={previsaoParaInput(previsao)}
                                    onChange={(e) => handleUpdateItemPrevisao(item.id, e.target.value)}
                                  />
                                ) : (
                                  <span className="text-xs font-bold text-white">
                                    {previsao ? formatDate(previsao) : 'Sem previsão'}
                                  </span>
                                )}
                                {rotuloPrevisao && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest",
                                      atrasado
                                        ? "border-red-500/40 text-red-400 bg-destructive/10"
                                        : "border-white/10 text-zinc-400",
                                    )}
                                  >
                                    {rotuloPrevisao}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </TabsContent>

                <TabsContent value="financial" className="mt-0 space-y-6 focus-visible:ring-0">
                  <Card className="p-8 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-8 flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      Inteligência Financeira
                    </h3>
                    <div className="space-y-6">
                      <div className="flex justify-between items-center text-zinc-500 font-black uppercase tracking-widest text-[10px]">
                        <span>Subtotal Bruto</span>
                        <span className="text-white text-sm">{formatCurrency(pedido.valor_total - (pedido.valor_frete || 0) + (pedido.desconto || 0))}</span>
                      </div>
                      <div className="flex justify-between items-center text-zinc-500 font-black uppercase tracking-widest text-[10px]">
                        <span>Custos Logísticos</span>
                        <span className={cn("text-sm", (pedido.valor_frete || 0) > 0 ? "text-white" : "text-emerald-400")}>{(pedido.valor_frete || 0) > 0 ? formatCurrency(pedido.valor_frete || 0) : 'CUSTO ZERO'}</span>
                      </div>
                      <div className="pt-6 border-t border-white/10 flex justify-between items-end">
                        <div className="space-y-1">
                           <p className="text-[9px] font-black text-zinc-600 uppercase tracking-[0.2em]">Valor Líquido</p>
                           <p className="text-4xl font-black text-white tracking-tighter">{formatCurrency(pedido.valor_total)}</p>
                        </div>
                        <Badge variant="outline" className="mb-1 text-[10px] font-black border-emerald-500/30 text-emerald-400 px-4 py-1.5 uppercase tracking-widest bg-emerald-500/10">
                           ATIVO ASSEGURADO
                        </Badge>
                      </div>
                    </div>
                  </Card>
                  <AvisosRecusadosPeloFinanceiro pedidoId={pedido.id} />
                  <OcorrenciasFornecedorPedido pedidoId={pedido.id} />
                  <ComprovantesPagamentoPedido pedidoId={pedido.id} />
                  <SituacaoDaCompra pedido={pedido} />
                </TabsContent>

                <TabsContent value="history" className="mt-0 focus-visible:ring-0">
                  <Card className="p-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
                    <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em] mb-4">Trilha de auditoria deste pedido</h4>
                    {carregandoTrilha ? (
                      <p className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">Carregando registros...</p>
                    ) : trilhaComErro ? (
                      <div className="text-center space-y-3">
                        <p role="alert" className="text-xs text-destructive">Nao foi possivel ler a trilha de auditoria.</p>
                        <Button variant="outline" size="sm" onClick={() => void refazerTrilha()}>Tentar de novo</Button>
                      </div>
                    ) : trilhaDoPedido.length === 0 ? (
                      <p className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">Nenhum registro de auditoria para este pedido.</p>
                    ) : (
                      <ul className="space-y-3">
                        {trilhaDoPedido.map((log) => (
                          <li key={log.id} className="flex items-start gap-3 border-b border-white/5 pb-3 last:border-0">
                            <Clock className="w-4 h-4 text-zinc-600 mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-white uppercase tracking-tight">{log.action_type}</p>
                              {log.entity_description && (
                                <p className="text-[11px] text-zinc-400">{log.entity_description}</p>
                              )}
                              <p className="text-[9px] text-zinc-600 uppercase tracking-widest mt-1">
                                {log.created_at ? format(new Date(log.created_at), 'dd/MM/yyyy HH:mm') : '-'}
                                {' - '}
                                {log.user_name || log.user_email || 'sistema'}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </TabsContent>

              </motion.div>
            </AnimatePresence>
          </Tabs>
        </div>

        <div className="p-8 pt-0 flex justify-end gap-3">
           <Button variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-black text-[10px] uppercase tracking-widest text-zinc-500 hover:text-white hover:bg-white/5">FECHAR BRIEFING</Button>
           {/* RB-008: Compras pede o pagamento; o Financeiro aprova e paga. */}
           <PedirPagamentoBotao pedido={pedido} />
           {/* RB-083: Compras libera a coleta; o Loggi planeja. */}
           <LiberarColetaBotao pedido={pedido} />
           <Button onClick={() => setShowRedespachoModal(true)} className="rounded-xl px-8 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none font-black text-[10px] uppercase tracking-widest shadow-lg shadow-violet-500/20">AUTORIZAR REDESPACHO</Button>
        </div>
      </DialogContent>
      <NovaDevolucaoModal
        open={showRedespachoModal}
        onClose={() => setShowRedespachoModal(false)}
        pedidoId={pedido.id}
        fornecedorId={pedido.fornecedor?.id}
      />
      <OrderPreviewModal
        open={showPreview}
        onOpenChange={setShowPreview}
        pedido={pedido}
      />
      <Dialog open={showCancelarDialog} onOpenChange={setShowCancelarDialog}>
        <DialogContent aria-describedby="motivo-cancelamento-desc" className="max-w-md bg-[#0a0a0f] border-white/5 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-white uppercase text-sm font-black tracking-widest">
              Cancelar pedido {pedido.numero}
            </DialogTitle>
          </DialogHeader>
          <p id="motivo-cancelamento-desc" className="text-xs text-zinc-500">
            Pedido cancelado nao pode mais ser excluido. O motivo fica registrado no pedido.
          </p>
          <Textarea
            value={motivoCancelamento}
            onChange={(e) => setMotivoCancelamento(e.target.value)}
            placeholder="Motivo do cancelamento"
            aria-label="Motivo do cancelamento"
            className="bg-white/[0.03] border-white/10 text-white min-h-[96px]"
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setShowCancelarDialog(false)}
              className="rounded-xl font-black text-[10px] uppercase tracking-widest text-zinc-500 hover:text-white hover:bg-white/5"
            >
              VOLTAR
            </Button>
            <Button
              onClick={handleConfirmarCancelamento}
              disabled={!motivoCancelamento.trim()}
              className="rounded-xl bg-rose-600 hover:bg-rose-500 border-none font-black text-[10px] uppercase tracking-widest"
            >
              CONFIRMAR CANCELAMENTO
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
};
