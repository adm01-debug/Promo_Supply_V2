import { Eye, BarChart3, FileText, Check, Trash2, Edit, CheckCircle, XCircle, Archive, Copy, Clock, AlertTriangle, ChevronRight, GitBranch, MessageSquare } from "lucide-react";
import type { EventoAprovacao, FluxoAprovacao, StatusEtapaAprovacao } from "@/features/solicitacoes/fluxoAprovacao";
import { SolicitacaoAnexos } from "@/components/compras/SolicitacaoAnexos";
import { AVISO_PEDIDO_PROPRIO } from "@/features/aprovacoes/pedidoProprio";
import { StatusTimeline } from "@/components/compras/StatusTimeline";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, formatCurrency } from '@/lib/utils';
import { parseLocalDate, formatDateBR, isPastDay } from '@/lib/dateUtils';
import type { Solicitacao } from "@/types/legacyTypes";
import { getTipoLabel, getStatusColor } from "@/types/legacyTypes";
import { rotuloCurtoDaOrigem, veioDeFora } from "@/pages/solicitacoes/origemDaSolicitacao";
import { SwipeableListItem, type SwipeAction } from "@/components/mobile/SwipeableListItem";
import { useHapticFeedback } from "@/hooks/useMobileGestures";
import { differenceInCalendarDays } from "date-fns/differenceInCalendarDays";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface SolicitacaoCardProps {
  solicitacao: Solicitacao;
  /**
   * A origem externa nao mandou valor estimado. Sem valor, a alçada e o
   * auto-aprova nao decidem e a solicitacao fica pendente para sempre: o card
   * precisa dizer isso, e nao exibir "Total: R$ 0,00" como se a compra fosse
   * gratuita. Marcado pela coluna `solicitacoes.triagem_motivo`.
   */
  valorEstimadoAusente?: boolean;
  /** Corrigir o valor de um pedido que chegou sem estimativa. */
  onInformarValor?: () => void;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (selected: boolean) => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  /** Pedido do proprio usuario esperando decisao: mostra quem precisa decidir. */
  aguardaOutroAprovador?: boolean;
  onArchive?: () => void;
  onDuplicate?: () => void;
  /** Etapas reais de aprovacao da solicitacao (`approval_steps`). */
  fluxo?: FluxoAprovacao | null;
  fluxoLoading?: boolean;
  /**
   * QA-107: falha de leitura de `approval_workflows`/`approval_steps`/
   * `approval_history` nao pode aparecer como "nenhum fluxo iniciado" -- a tela
   * afirmaria que a solicitacao nao tem alcada quando ela pode ter.
   */
  fluxoErro?: Error | null;
  /** Historico real de decisoes (`approval_history`). */
  historicoAprovacao?: EventoAprovacao[];
}

const APRESENTACAO_ETAPA: Record<StatusEtapaAprovacao, { rotulo: string; bolinha: string; texto: string }> = {
  concluida: { rotulo: 'Concluida', bolinha: 'bg-emerald-500 border-emerald-500', texto: 'text-emerald-400' },
  atual: { rotulo: 'Em analise', bolinha: 'bg-violet-500 border-violet-500 animate-pulse', texto: 'text-violet-300' },
  rejeitada: { rotulo: 'Rejeitada', bolinha: 'bg-rose-500 border-rose-500', texto: 'text-rose-400' },
  pulada: { rotulo: 'Pulada', bolinha: 'bg-zinc-800 border-zinc-700', texto: 'text-zinc-500' },
  pendente: { rotulo: 'Aguardando', bolinha: 'bg-zinc-900 border-zinc-800', texto: 'text-zinc-500' },
};

const statusActions: Record<string, {
  // `param` overrides the default `id` query key. Used when the destination
  // page expects a specific param name (e.g. `/gerar-ordem?solicitacao=`).
  // Todo botao precisa de destino: sem `href` ele nao e renderizado (antes
  // aparecia um botao sem handler). O secundario so existe quando leva a uma
  // tela diferente da do primario.
  primary: { label: string; icon: React.ElementType; href: string; param?: string } | null;
  secondary: { label: string; icon: React.ElementType; href: string; param?: string } | null;
}> = {
  AGUARDANDO_COTACAO: {
    primary: { label: 'Quote Now', icon: BarChart3, href: '/cotacao' },
    secondary: null,
  },
  EM_COTACAO: {
    primary: { label: 'View Quotes', icon: BarChart3, href: '/cotacao' },
    secondary: null,
  },
  FORNECEDOR_SELECIONADO: {
    primary: { label: 'Generate PO', icon: FileText, href: '/gerar-ordem', param: 'solicitacao' },
    secondary: { label: 'View', icon: Eye, href: '/cotacao' },
  },
  AGUARDANDO_PAGAMENTO: {
    primary: { label: 'Pay Now', icon: FileText, href: '/pagamentos' },
    secondary: { label: 'View', icon: Eye, href: '/cotacao' },
  },
  PAGO: {
    primary: { label: 'Track Order', icon: Eye, href: '/pedidos' },
    secondary: null,
  },
  EM_TRANSITO: {
    primary: { label: 'Track Delivery', icon: Eye, href: '/pedidos' },
    secondary: null,
  },
  PEDIDO_GERADO: {
    primary: { label: 'View Order', icon: Eye, href: '/pedidos' },
    secondary: null,
  },
  ENTREGUE: { primary: { label: 'View Details', icon: Eye, href: '/pedidos' }, secondary: null },
};

export const SolicitacaoCard = ({ 
  solicitacao, 
  valorEstimadoAusente = false,
  onInformarValor,
  selectable = false,
  selected = false,
  onSelectChange,
  onDelete,
  onEdit,
  onApprove,
  onReject,
  aguardaOutroAprovador = false,
  onArchive,
  onDuplicate,
  fluxo = null,
  fluxoLoading = false,
  fluxoErro = null,
  historicoAprovacao = [],
}: SolicitacaoCardProps) => {
  const actions = statusActions[solicitacao.status];
  const statusColor = getStatusColor(solicitacao.status);
  const haptic = useHapticFeedback();

  const deadline = parseLocalDate(solicitacao.prazoEntrega);
  const daysRemaining = deadline ? differenceInCalendarDays(deadline, new Date()) : 0;
  // Prazo e data, nao instante: so atrasa depois que o dia do prazo termina.
  const isOverdue = isPastDay(solicitacao.prazoEntrega) && solicitacao.status !== 'ENTREGUE';
  
  const getUrgencyInfo = () => {
    if (isOverdue) return { color: "text-rose-400", bg: "bg-rose-500/10", label: "Atrasado", icon: AlertTriangle, pulse: true };
    if (daysRemaining <= 2) return { color: "text-rose-400", bg: "bg-rose-500/10", label: "Urgente", icon: Clock, pulse: true };
    if (daysRemaining <= 5) return { color: "text-amber-400", bg: "bg-amber-500/10", label: "Prioridade", icon: Clock, pulse: false };
    return { color: "text-emerald-400", bg: "bg-emerald-500/10", label: "No Prazo", icon: CheckCircle, pulse: false };
  };

  const urgency = getUrgencyInfo();

  // QA J1-29: a pagina de solicitacoes renderizava este card sem
  // onApprove/onReject/onArchive, e os fallbacks confirmavam ao comprador uma
  // escrita que nunca acontecia -- no celular, deslizar o card mostrava
  // "approved" em verde e a solicitacao seguia pendente no banco. Cada acao do
  // swipe passa a existir somente quando ha handler de verdade por tras dela.
  //
  // Alem do handler, a solicitacao com fluxo de aprovacao em andamento nao se
  // decide por gesto: quem decide e a etapa em Aprovacoes e `decidirSolicitacao`
  // devolve `fluxo_aberto`. Oferecer o swipe ali prometia uma escrita que o
  // servidor recusaria depois. Status fechado de `approval_workflows`:
  // approved/rejected/cancelled.
  const fluxoEncerrado = !fluxo || ['approved', 'rejected', 'cancelled'].includes(fluxo.status.toLowerCase());
  const podeDecidirPorGesto = fluxoEncerrado && !fluxoErro;

  const leftActions: SwipeAction[] = onApprove && podeDecidirPorGesto
    ? [
        {
          id: 'approve',
          icon: <CheckCircle className="w-5 h-5" />,
          label: 'Aprovar',
          color: 'bg-emerald-500',
          onClick: () => {
            haptic.success();
            onApprove();
          },
        },
      ]
    : [];

  const rightActions: SwipeAction[] = [
    ...(onArchive
      ? [
          {
            id: 'archive',
            icon: <Archive className="w-5 h-5" />,
            label: 'Arquivar',
            color: 'bg-zinc-600',
            onClick: () => {
              haptic.mediumTap();
              onArchive();
            },
          },
        ]
      : []),
    ...(onReject && podeDecidirPorGesto
      ? [
          {
            id: 'reject',
            icon: <XCircle className="w-5 h-5" />,
            label: 'Rejeitar',
            color: 'bg-rose-500',
            onClick: () => {
              haptic.error();
              onReject();
            },
          },
        ]
      : []),
  ];

  const cardContent = (
    <Card 
      className={cn(
        "p-5 md:p-6 transition-all duration-500 border-white/5 bg-white/[0.03] backdrop-blur-2xl rounded-[2rem] hover:shadow-[0_20px_50px_rgba(139,92,246,0.15)] hover:-translate-y-1 relative group cursor-pointer active:scale-[0.98]",
        selected && "ring-2 ring-violet-500/50 bg-violet-500/5"
      )}
    >
      <div className="absolute top-0 left-0 w-1 h-full rounded-l-[2rem] opacity-70" style={{ backgroundColor: statusColor.includes('#') ? statusColor : 'var(--violet-500)' }} />
      
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          {selectable && (
            <div className="shrink-0 pt-0.5" role="presentation" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={selected}
                onCheckedChange={(checked) => onSelectChange?.(checked === true)}
                className="h-5 w-5 border-white/20 data-[state=checked]:bg-violet-500"
              />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-black text-xs font-mono text-violet-400 uppercase tracking-widest">#{solicitacao.id}</span>
                <span className="font-bold text-white text-base truncate">{solicitacao.empresa}</span>
              </div>
              
              <div className="flex items-center gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button aria-label="Ver fluxo de aprovação" variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-violet-400">
                      <GitBranch className="w-4 h-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 bg-[#0a0a0f] border-white/10 rounded-2xl p-4 shadow-2xl">
                    <h5 className="text-[10px] font-black uppercase text-violet-400 tracking-widest mb-1">Fluxo de Aprovação</h5>
                    {fluxo ? (
                      <>
                        <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-4">
                          Etapa {fluxo.etapaAtual} de {fluxo.totalEtapas} · {fluxo.status}
                        </p>
                        <div className="space-y-4">
                          {fluxo.etapas.map((etapa, i) => {
                            const aparencia = APRESENTACAO_ETAPA[etapa.status];
                            return (
                              <div key={`${fluxo.workflowId}-${etapa.ordem}`} className="flex gap-3 relative">
                                {i < fluxo.etapas.length - 1 && <div className="absolute left-2 top-5 bottom-0 w-[1px] bg-white/10" />}
                                <div className={cn(
                                  "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 z-10",
                                  aparencia.bolinha
                                )}>
                                  {etapa.status === 'concluida' && <Check className="w-2 h-2 text-white" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[10px] font-black uppercase text-white tracking-widest">
                                    Etapa {etapa.ordem} · {aparencia.rotulo}
                                  </p>
                                  <p className="text-[9px] text-zinc-500 font-bold truncate">{etapa.responsavel}</p>
                                  {etapa.decididoEm && (
                                    <p className="text-[8px] text-zinc-600 font-bold">
                                      {new Date(etapa.decididoEm).toLocaleString('pt-BR')}
                                    </p>
                                  )}
                                  {etapa.comentario && (
                                    <p className={cn("text-[9px] font-medium mt-0.5", aparencia.texto)}>{etapa.comentario}</p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <p
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-widest",
                          fluxoErro ? "text-rose-400" : "text-zinc-500",
                        )}
                      >
                        {fluxoLoading
                          ? 'Carregando fluxo de aprovação...'
                          : fluxoErro
                            ? 'Não foi possível carregar o fluxo de aprovação. Recarregue a página — isto NÃO quer dizer que a solicitação está sem aprovação.'
                            : 'Nenhum fluxo de aprovação iniciado para esta solicitação.'}
                      </p>
                    )}
                  </PopoverContent>
                </Popover>

                <Badge className={cn(
                  "text-[10px] font-black uppercase tracking-widest py-1 px-3 gap-1.5 border-none rounded-full transition-all duration-500", 
                  urgency.bg, 
                  urgency.color,
                  urgency.pulse && "animate-pulse shadow-[0_0_15px_rgba(244,63,94,0.3)]"
                )}>
                  <urgency.icon className="w-3 h-3" />
                  {urgency.label}
                </Badge>
              </div>
            </div>

            <p className="text-sm font-medium text-zinc-100 mb-4 line-clamp-2 leading-relaxed">{solicitacao.produto}</p>

            {valorEstimadoAusente && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" />
                <div className="flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Pedido chegou sem valor estimado — sem valor ele não entra na alçada
                  </p>
                  {onInformarValor && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); onInformarValor(); }}
                      className="mt-1 h-7 px-2 text-[10px] font-black uppercase tracking-widest text-amber-200 hover:bg-amber-500/10 hover:text-white"
                      aria-label={`Informar valor estimado da solicitação ${solicitacao.itemNumber}`}
                    >
                      Informar valor
                    </Button>
                  )}
                </div>
              </div>
            )}
            
            {aguardaOutroAprovador && (
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-amber-300">{AVISO_PEDIDO_PROPRIO}</p>
            )}

            {(solicitacao.referenciasExternas ?? []).length > 0 && (
              <dl
                className="flex flex-wrap gap-x-5 gap-y-1"
                data-testid={`solicitacao-referencias-${solicitacao.id}`}
              >
                {(solicitacao.referenciasExternas ?? []).map((r) => (
                  <div key={r.chave} className="text-[10px]">
                    <dt className="inline font-medium text-zinc-500">{r.rotulo}: </dt>
                    <dd className="inline font-mono text-zinc-300">{r.valor}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="flex flex-wrap items-center gap-4 text-[10px] font-black uppercase tracking-widest text-zinc-500">
              <span className="text-zinc-300">
                {solicitacao.quantidade} UNITS
                {solicitacao.quantidadeReal !== solicitacao.quantidade && (
                  <span
                    className="ml-1 text-zinc-500"
                    title="Quantidade a comprar: inclui a sobra para perda de producao (2% ou 3% em vidro/porcelana)"
                    data-testid={`solicitacao-comprar-${solicitacao.id}`}
                  >
                    · COMPRAR {solicitacao.quantidadeReal}
                  </span>
                )}
              </span>
              <Badge variant="outline" className="text-[9px] border-white/10 text-zinc-400">{getTipoLabel(solicitacao.tipo)}</Badge>
              <Badge
                variant="outline"
                className={cn(
                  "text-[9px]",
                  veioDeFora(solicitacao.origemSistema)
                    ? "border-sky-400/30 bg-sky-500/5 text-sky-300"
                    : "border-white/10 text-zinc-400",
                )}
                data-testid={`solicitacao-origem-${solicitacao.id}`}
              >
                {rotuloCurtoDaOrigem(solicitacao.origemSistema)}
              </Badge>
              <span className="hidden md:inline">Gestor: {solicitacao.vendedor}</span>
              {solicitacao.vendedorDaVenda && (
                <span data-testid={`solicitacao-vendedor-${solicitacao.id}`}>
                  Vendedor: {solicitacao.vendedorDaVenda.nome}
                </span>
              )}
               <span className="hidden sm:inline">DUE: {formatDateBR(solicitacao.prazoEntrega)}</span>
               {solicitacao.costCenterName && (
                 <span className="bg-white/5 text-violet-300 px-2 py-1 rounded-lg border border-white/5 lowercase italic font-medium">
                   {solicitacao.costCenterCode}: {solicitacao.costCenterName}
                 </span>
               )}
            </div>
          </div>
        </div>

        {solicitacao.status === 'EM_COTACAO' && solicitacao.cotacoes && (
          <div className="p-3 bg-violet-500/5 rounded-2xl border border-violet-500/10 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-violet-400">
              {solicitacao.cotacoes.length} Proposals Received
            </span>
            <span className="text-xs font-black text-white">Best: {formatCurrency(Math.min(...solicitacao.cotacoes.map(c => c.valorUnitario)))}/un</span>
          </div>
        )}

        {solicitacao.status === 'FORNECEDOR_SELECIONADO' && solicitacao.fornecedorSelecionado && (
          <div className="p-3 bg-emerald-500/5 rounded-2xl border border-emerald-500/10 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              Supplier: {solicitacao.fornecedorSelecionado}
            </span>
            <span className="text-xs font-black text-white">Total: {formatCurrency(solicitacao.valorTotal)}</span>
          </div>
        )}

        <div className="py-4 border-y border-white/5 relative">
          <div className="absolute inset-0 bg-gradient-to-r from-violet-500/5 via-transparent to-transparent opacity-50" />
          <StatusTimeline currentStatus={solicitacao.status.toLowerCase()} compact />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="h-10 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 font-black text-[10px] tracking-widest uppercase">
                <MessageSquare className="w-3.5 h-3.5 mr-2" />
                Contexto
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 bg-[#0a0a0f] border-white/10 rounded-2xl p-4 shadow-2xl">
              <h5 className="text-[10px] font-black uppercase text-violet-400 tracking-widest mb-4">Histórico de Aprovação</h5>
              <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                {historicoAprovacao.length > 0 ? (
                  historicoAprovacao.map((evento, i) => (
                    <div key={`${evento.quando}-${i}`} className="p-3 bg-white/[0.02] rounded-xl border border-white/5">
                      <div className="flex justify-between mb-1">
                        <span className="text-[9px] font-black text-white">{evento.usuario}</span>
                        <span className="text-[8px] text-zinc-600">{new Date(evento.quando).toLocaleString('pt-BR')}</span>
                      </div>
                      <p className="text-[10px] text-zinc-400">{evento.rotulo}</p>
                    </div>
                  ))
                ) : (
                  <p
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-widest",
                      fluxoErro ? "text-rose-400" : "text-zinc-500",
                    )}
                  >
                    {fluxoErro
                      ? 'Não foi possível carregar o histórico de aprovação desta solicitação.'
                      : 'Nenhuma decisão de aprovação registrada para esta solicitação.'}
                  </p>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {onDuplicate && (
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onDuplicate(); }} className="h-10 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 font-black text-[10px] tracking-widest uppercase" title="Duplicate">
              <Copy className="w-3.5 h-3.5 mr-2" />
              Duplicate
            </Button>
          )}

          <div className="flex-1" />

          {actions?.secondary && (
            <Button variant="ghost" size="sm" asChild className="h-10 px-4 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 font-black text-[10px] tracking-widest uppercase">
              <Link to={`${actions.secondary.href}?${actions.secondary.param ?? 'id'}=${solicitacao.id}`}>
                <actions.secondary.icon className="w-4 h-4 mr-2" />
                {actions.secondary.label}
              </Link>
            </Button>
          )}
          
          {actions?.primary && (
            <Button 
              size="sm" 
              asChild
              className={cn(
                "h-10 px-6 rounded-xl font-black text-[10px] tracking-[0.15em] uppercase border-none shadow-lg shadow-violet-500/20",
                solicitacao.status === 'AGUARDANDO_COTACAO' ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20" : "bg-violet-600 hover:bg-violet-500"
              )}
            >
              <Link to={`${actions.primary.href}?${actions.primary.param ?? 'id'}=${solicitacao.id}`}>
                <span className="inline-flex items-center gap-2">
                  <actions.primary.icon className="w-4 h-4" />
                  {actions.primary.label}
                </span>
              </Link>
            </Button>
          )}
        </div>

        {/* A arte que o solicitante anexa fica em documentos/.../solicitacoes/<id>/
            e, ate a migration 20261220140000, nao abria para quem ia cotar. */}
        <SolicitacaoAnexos solicitacaoId={solicitacao.id} />
      </div>
    </Card>
  );

  return (
    <SwipeableListItem 
      onDelete={onDelete ? () => { haptic.error(); onDelete(); } : undefined} 
      onEdit={onEdit}
      leftActions={leftActions}
      rightActions={rightActions}
    >
      {cardContent}
    </SwipeableListItem>
  );
};
