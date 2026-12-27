import { useParams, useNavigate } from "react-router-dom";
import { memo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Gavel,
  FileText,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Brain,
  PlayCircle,
  Trophy,
  Search,
  UserPlus,
  Pencil,
} from "lucide-react";
import { useSourcingEventDetails } from "@/hooks/useLicitacoes";
import { QuestionarioRFxTab } from "@/pages/sourcing/QuestionarioRFxTab";
import { EditarEventoDialog } from "@/pages/sourcing/EditarEventoDialog";
import {
  podeTransicionar,
  recebeRespostaPeloPortal,
  TRANSICOES_SOURCING,
  useSourcingWorkflow,
  useFornecedoresParaConvite,
  type SourcingStatus,
} from "@/hooks/useSourcingWorkflow";
import { RegistrarPropostaDialog } from "./RegistrarPropostaDialog";
import { AcessoPortalCard } from "./AcessoPortalCard";
import { ComparativoLotes } from "./ComparativoLotes";
import { RespostasDaProposta } from "./RespostasDaProposta";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";

const RFxDetails = memo(() => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { event, loadingEvent } = useSourcingEventDetails(id || null);
  const { alterarStatus, adjudicar, registrarProposta, removerConvite, convidarFornecedor, reabrirConvite } =
    useSourcingWorkflow(id || null);
  const [conviteProposta, setConviteProposta] = useState<string | null>(null);
  const [conviteRemover, setConviteRemover] = useState<{ invitationId: string; razaoSocial: string } | null>(null);
  const [conviteReabrir, setConviteReabrir] = useState<{
    invitationId: string;
    viewedAt: string | null;
    razaoSocial: string;
  } | null>(null);
  const [convidarAberto, setConvidarAberto] = useState(false);
  const [buscaFornecedor, setBuscaFornecedor] = useState("");
  const {
    data: fornecedoresConvidaveis,
    isError: erroFornecedores,
    refetch: recarregarFornecedores,
  } = useFornecedoresParaConvite(event?.category_id ?? null);
  const [aba, setAba] = useState("overview");
  const [cancelamentoAberto, setCancelamentoAberto] = useState(false);
  const [adjudicacaoAberta, setAdjudicacaoAberta] = useState(false);
  const [respostaVencedora, setRespostaVencedora] = useState<string | null>(null);
  const [justificativa, setJustificativa] = useState("");
  const [edicaoAberta, setEdicaoAberta] = useState(false);

  if (loadingEvent) {
    return (
      
        <div className="space-y-6">
          <Skeleton className="h-12 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Skeleton className="h-48 col-span-2" />
            <Skeleton className="h-48" />
          </div>
        </div>
      
    );
  }

  if (!event) {
    return (
      
        <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
          <AlertCircle className="w-12 h-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Evento não encontrado</h2>
          <Button onClick={() => navigate("/sourcing")}>Voltar para Lista</Button>
        </div>
      
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-info/10 text-info border-info/30';
      case 'in_progress': return 'bg-warning/10 text-warning border-warning/30';
      case 'evaluation': return 'bg-primary/10 text-primary border-primary/30';
      case 'awarded': return 'bg-success/10 text-success border-success/30';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'draft': return 'Rascunho';
      case 'published': return 'Publicado';
      case 'in_progress': return 'Em Andamento';
      case 'evaluation': return 'Em Avaliação';
      case 'awarded': return 'Adjudicado';
      default: return status;
    }
  };

  const responseRate = (event.invitations && event.invitations.length > 0)
    ? Math.round((event.responses?.length || 0) / (event.invitations?.length || 1) * 100)
    : 0;

  const status = event.status as SourcingStatus;
  const respostas = event.responses ?? [];
  const respostasOrdenadas = [...respostas].sort(
    (a, b) => (a.total_preco ?? Infinity) - (b.total_preco ?? Infinity),
  );
  // A sala de leilao continua acessivel depois do encerramento: o historico de lances
  // e a prova do que foi ofertado (antes so aparecia em 'in_progress', estado que nada
  // no app alcancava — J11-28).
  const salaDisponivel =
    event.type === 'auction' && ['in_progress', 'evaluation', 'awarded'].includes(status);
  // Convidados que ainda nao tem proposta (e nao declinaram): sao quem o comprador
  // pode registrar enquanto o evento esta aberto.
  const fornecedoresComProposta = new Set(respostas.map((r) => r.fornecedor_id));
  const convidadosSemProposta = (event.invitations ?? []).filter(
    (i) => !fornecedoresComProposta.has(i.fornecedor_id) && !i.declined_at && i.status !== 'declined',
  );
  const aceitaProposta = ['published', 'in_progress', 'evaluation'].includes(status);
  const convitesRecusados = (event.invitations ?? []).filter((i) => i.declined_at || i.status === 'declined');
  const podeReabrirConvite = recebeRespostaPeloPortal(event);
  const conviteEscolhido = convidadosSemProposta.find((i) => i.id === conviteProposta) ?? null;
  const fornecedoresJaConvidados = new Set((event.invitations ?? []).map((i) => i.fornecedor_id));
  const semMaisTransicoes = (TRANSICOES_SOURCING[status] ?? []).length === 0;
  const respostaEscolhida = respostas.find((r) => r.id === respostaVencedora) ?? null;
  const valorEscolhido = respostaEscolhida?.total_preco ?? 0;
  const podeConfirmarAdjudicacao =
    !!respostaEscolhida && valorEscolhido > 0 && justificativa.trim().length > 0;

  return (
    
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/sourcing")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="font-mono">{event.numero}</Badge>
              <Badge className={getStatusColor(event.status)}>{getStatusLabel(event.status)}</Badge>
              <Badge variant="secondary" className="uppercase text-[10px]">{event.type}</Badge>
            </div>
            <h1 className="text-2xl font-bold mt-1">{event.title}</h1>
          </div>
          {salaDisponivel && (
            <Button variant="destructive" className="gap-2" onClick={() => navigate(`/sourcing/${id}/auction`)}>
              <Gavel className="w-4 h-4" />
              Ver Sala de Leilão
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Tabs value={aba} onValueChange={setAba}>
              <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent">
                <TabsTrigger value="overview" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Visão Geral</TabsTrigger>
                <TabsTrigger value="items" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Itens e Lotes</TabsTrigger>
                <TabsTrigger value="responses" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">
                  Respostas
                  <Badge variant="secondary" className="ml-2">{event.responses?.length || 0}</Badge>
                </TabsTrigger>
                <TabsTrigger value="questionario" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Questionário</TabsTrigger>
                <TabsTrigger value="comparativo" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Comparativo</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-6 space-y-6">
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Descrição</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {event.description || "Nenhuma descrição fornecida."}
                  </p>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="p-6">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-primary" />
                      Critérios de Seleção
                    </h3>
                    <div className="space-y-4">
                      {event.criteria?.map((c: { id: string; nome: string; peso: number }) => (
                        <div key={c.id} className="flex items-center justify-between">
                          <span className="text-sm">{c.nome}</span>
                          <Badge variant="secondary">{c.peso}%</Badge>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-6">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      Datas Importantes
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Lançamento:</span>
                        <span className="font-medium">{new Date(event.created_at).toLocaleString('pt-BR')}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Fechamento:</span>
                        <span className="font-medium text-destructive">{new Date(event.closes_at).toLocaleString('pt-BR')}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Adjudicação Estimada:</span>
                        <span className="font-medium">{event.award_deadline ? new Date(event.award_deadline).toLocaleDateString('pt-BR') : '-'}</span>
                      </div>
                    </div>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="items" className="mt-6">
                <div className="space-y-4">
                  {event.lots?.map((lot) => (
                    <Card key={lot.id} className="p-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-lg">{lot.nome}</h4>
                          <p className="text-sm text-muted-foreground mt-1">{lot.descricao}</p>
                        </div>
                        {lot.preco_referencia && (
                          <div className="text-right">
                            <span className="text-xs text-muted-foreground block uppercase font-semibold">Preço Referência</span>
                            <span className="text-lg font-bold">
                              {lot.preco_referencia.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })}
                            </span>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="responses" className="mt-6">
                <div className="space-y-4">
                  {event.responses && event.responses.length > 0 ? (
                    event.responses.map((resp) => (
                      <Card key={resp.id} className="p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <h4 className="font-semibold">{resp.fornecedor?.razao_social}</h4>
                              <p className="text-xs text-muted-foreground">Submetido em {new Date(resp.created_at).toLocaleString('pt-BR')}</p>
                            </div>
                          </div>
                          <div className="text-right flex items-center gap-6">
                            <div>
                              <span className="text-[10px] text-muted-foreground block uppercase font-bold">Valor Total</span>
                              <span className="font-bold">{resp.total_preco?.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-muted-foreground block uppercase font-bold">Score</span>
                              <Badge>{resp.total_score?.toFixed(1) || '0.0'}</Badge>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="gap-1 text-xs"
                              onClick={() => setAba('comparativo')}
                            >
                              Comparar
                              <ArrowRight className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <RespostasDaProposta
                          perguntas={event.questions ?? []}
                          respostas={(resp as { respostas?: unknown }).respostas}
                          observacoes={resp.observacoes}
                        />
                      </Card>
                    ))
                  ) : (
                    <div className="text-center py-12 bg-muted/30 border-2 border-dashed rounded-lg">
                      <p className="text-muted-foreground">Aguardando as primeiras propostas dos fornecedores convidados.</p>
                    </div>
                  )}

                  {aceitaProposta && (
                    <div className="flex justify-end">
                      <Button variant="outline" size="sm" className="gap-1" onClick={() => setConvidarAberto(true)}>
                        <UserPlus className="w-4 h-4" />
                        Convidar fornecedor
                      </Button>
                    </div>
                  )}

                  {aceitaProposta && convidadosSemProposta.length > 0 && (
                    <Card className="p-4 space-y-3">
                      <h4 className="font-semibold text-sm">Convidados sem proposta</h4>
                      {convidadosSemProposta.map((inv) => (
                        <div key={inv.id} className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-medium">
                              {inv.fornecedor?.razao_social || 'Fornecedor sem cadastro'}
                            </p>
                            <p className="text-xs text-muted-foreground">{inv.email_contato}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConviteProposta(inv.id)}
                            >
                              Registrar proposta
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() =>
                                setConviteRemover({
                                  invitationId: inv.id,
                                  razaoSocial: inv.fornecedor?.razao_social || 'Fornecedor sem cadastro',
                                })
                              }
                            >
                              Remover
                            </Button>
                          </div>
                        </div>
                      ))}
                    </Card>
                  )}

                  {convitesRecusados.length > 0 && (
                    <Card className="p-4 space-y-3">
                      <h4 className="font-semibold text-sm">Convites recusados</h4>
                      {convitesRecusados.map((inv) => (
                        <div key={inv.id} className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-medium">
                              {inv.fornecedor?.razao_social || 'Fornecedor sem cadastro'}
                            </p>
                            <p className="text-xs text-muted-foreground whitespace-pre-line">
                              {inv.declined_reason || 'Motivo não informado'}
                            </p>
                          </div>
                          {podeReabrirConvite && !fornecedoresComProposta.has(inv.fornecedor_id) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setConviteReabrir({
                                  invitationId: inv.id,
                                  viewedAt: inv.viewed_at,
                                  razaoSocial: inv.fornecedor?.razao_social || 'Fornecedor sem cadastro',
                                })
                              }
                            >
                              Reabrir convite
                            </Button>
                          )}
                        </div>
                      ))}
                    </Card>
                  )}

                  <AcessoPortalCard convites={event.invitations ?? []} status={status} tipo={event.type} />
                </div>
              </TabsContent>

              {/* `sourcing_event_questions` tinha RLS de escrita e nenhuma tela:
                  o questionario tecnico so nascia por SQL direto no banco. */}
              <TabsContent value="questionario" className="mt-6">
                <QuestionarioRFxTab eventId={id || null} />
              </TabsContent>

              <TabsContent value="comparativo" className="mt-6">
                {respostasOrdenadas.length > 0 ? (
                  <Card className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-left">
                        <tr>
                          <th className="px-4 py-3 font-semibold">#</th>
                          <th className="px-4 py-3 font-semibold">Fornecedor</th>
                          <th className="px-4 py-3 font-semibold text-right">Valor Total</th>
                          <th className="px-4 py-3 font-semibold text-right">vs Melhor</th>
                          <th className="px-4 py-3 font-semibold text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {respostasOrdenadas.map((resp, i) => {
                          const melhor = respostasOrdenadas[0].total_preco ?? 0;
                          const valor = resp.total_preco ?? 0;
                          const delta = melhor > 0 && valor > 0 ? ((valor - melhor) / melhor) * 100 : null;
                          return (
                            <tr key={resp.id} className="border-t">
                              <td className="px-4 py-3">{i + 1}</td>
                              <td className="px-4 py-3 font-medium">{resp.fornecedor?.razao_social || '-'}</td>
                              <td className="px-4 py-3 text-right font-mono">
                                {valor > 0
                                  ? valor.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })
                                  : 'Sem valor informado'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {delta === null ? '-' : delta === 0 ? 'Melhor oferta' : `+${delta.toFixed(1)}%`}
                              </td>
                              <td className="px-4 py-3 text-right">{resp.total_score?.toFixed(1) ?? '-'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Card>
                ) : (
                  <div className="text-center py-12 bg-muted/30 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground">
                      Nenhuma proposta recebida: não há o que comparar ainda.
                    </p>
                  </div>
                )}
                {respostasOrdenadas.length > 0 && (
                  <ComparativoLotes
                    lotes={event.lots ?? []}
                    respostas={respostasOrdenadas}
                    currency={event.currency}
                  />
                )}
              </TabsContent>
            </Tabs>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <h3 className="font-semibold mb-4">Engajamento</h3>
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Respostas:</span>
                    <span className="font-bold">{event.responses?.length || 0} / {event.invitations?.length || 0}</span>
                  </div>
                  <Progress value={responseRate} />
                </div>
                
                <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                  <div>
                    <span className="text-xs text-muted-foreground block">Visualizações</span>
                    <span className="text-lg font-bold">{event.invitations?.filter((i: { viewed_at: string | null }) => i.viewed_at).length || 0}</span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Declinados</span>
                    <span className="text-lg font-bold text-destructive">{event.invitations?.filter((i: { declined_at: string | null }) => i.declined_at).length || 0}</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-semibold mb-4">Ações</h3>
              <div className="space-y-2">
                {!semMaisTransicoes && (
                  <Button
                    className="w-full justify-start gap-2"
                    variant="outline"
                    disabled={respostas.length > 0}
                    title={
                      respostas.length > 0
                        ? 'Já há proposta registrada: o evento não pode mais ser editado'
                        : undefined
                    }
                    onClick={() => setEdicaoAberta(true)}
                  >
                    <Pencil className="w-4 h-4" />
                    Editar Evento
                  </Button>
                )}
                {podeTransicionar(status, 'published') && (
                  <Button
                    className="w-full justify-start gap-2"
                    variant="outline"
                    disabled={alterarStatus.isPending}
                    onClick={() => alterarStatus.mutate({ de: status, para: 'published' })}
                  >
                    <FileText className="w-4 h-4" />
                    Publicar Evento
                  </Button>
                )}
                {podeTransicionar(status, 'in_progress') && (
                  <Button
                    className="w-full justify-start gap-2"
                    variant="outline"
                    disabled={alterarStatus.isPending}
                    onClick={() => alterarStatus.mutate({ de: status, para: 'in_progress' })}
                  >
                    <PlayCircle className="w-4 h-4" />
                    {event.type === 'auction' ? 'Abrir Sala de Leilão' : 'Iniciar Recebimento'}
                  </Button>
                )}
                {podeTransicionar(status, 'evaluation') && (
                  <Button
                    className="w-full justify-start gap-2"
                    variant="outline"
                    disabled={alterarStatus.isPending}
                    onClick={() => alterarStatus.mutate({ de: status, para: 'evaluation' })}
                  >
                    <ClipboardList className="w-4 h-4" />
                    Encerrar e Avaliar
                  </Button>
                )}
                {podeTransicionar(status, 'awarded') && (
                  <Button
                    className="w-full justify-start gap-2"
                    variant="outline"
                    disabled={respostas.length === 0}
                    title={
                      respostas.length === 0
                        ? 'Nenhuma proposta recebida: não há vencedor para adjudicar'
                        : undefined
                    }
                    onClick={() => setAdjudicacaoAberta(true)}
                  >
                    <Trophy className="w-4 h-4" />
                    Adjudicar Vencedor
                  </Button>
                )}
                {podeTransicionar(status, 'cancelled') && (
                  <Button
                    className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10"
                    variant="ghost"
                    disabled={alterarStatus.isPending}
                    onClick={() => setCancelamentoAberto(true)}
                  >
                    <AlertCircle className="w-4 h-4" />
                    Cancelar Evento
                  </Button>
                )}
                {semMaisTransicoes && (
                  <p className="text-sm text-muted-foreground">
                    Evento {getStatusLabel(status).toLowerCase()}: não há mais ações de fluxo disponíveis.
                  </p>
                )}
              </div>
            </Card>

            <Card className="p-6 bg-primary/5 border-primary/20">
              <h3 className="font-semibold mb-2">Resumo Financeiro</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Budget:</span>
                  <span>{event.budget_estimate?.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })}</span>
                </div>
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-foreground">Melhor Oferta:</span>
                  <span className="text-emerald-600">
                    {event.responses && event.responses.length > 0 
                      ? event.responses.reduce((min: number, r) => Math.min(min, r.total_preco || 0), Infinity).toLocaleString('pt-BR', { style: 'currency', currency: event.currency })
                      : '-'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-6 border-violet-500/20 bg-violet-500/5">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Brain className="w-4 h-4 text-violet-400" />
                Inteligência de Compras
              </h3>
              <div className="space-y-4">
                <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                  <p className="text-xs text-muted-foreground mb-2">Análise de IA:</p>
                  <p className="text-[13px] leading-relaxed">
                    {event.responses && event.responses.length > 0 
                      ? (() => {
                          const best = event.responses.reduce((b, r) => ((r.total_preco || 0) < (b.total_preco || Infinity) ? r : b), event.responses[0]);
                          const minPrice = best.total_preco || 0;
                          const saving = (((event.budget_estimate || 0) - minPrice) / (event.budget_estimate || 1) * 100).toFixed(1);
                          return `Identificamos que o fornecedor ${best?.fornecedor?.razao_social} possui a melhor oferta financeira, com um saving de ${saving}% em relação ao budget.`;
                        })()
                      : "Aguardando propostas para realizar análise comparativa de Lead Time e Preço."}
                  </p>
                </div>
                <Button
                  className="w-full gap-2 bg-violet-600 hover:bg-violet-700 h-9 text-xs"
                  onClick={() => setAba('comparativo')}
                >
                  Ver Comparativo de Propostas
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {edicaoAberta && (
          <EditarEventoDialog eventId={event.id} onClose={() => setEdicaoAberta(false)} />
        )}

        <RegistrarPropostaDialog
          key={conviteProposta ?? 'fechado'}
          open={!!conviteEscolhido}
          onOpenChange={(aberto) => !aberto && setConviteProposta(null)}
          convite={
            conviteEscolhido
              ? {
                  id: conviteEscolhido.id,
                  fornecedor_id: conviteEscolhido.fornecedor_id,
                  razao_social: conviteEscolhido.fornecedor?.razao_social || 'Fornecedor sem cadastro',
                }
              : null
          }
          lotes={event.lots ?? []}
          currency={event.currency}
          pending={registrarProposta.isPending}
          onSubmit={(input) =>
            registrarProposta.mutate(input, { onSuccess: () => setConviteProposta(null) })
          }
        />

        <Dialog open={!!conviteRemover} onOpenChange={(aberto) => !aberto && setConviteRemover(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remover convite de {conviteRemover?.razaoSocial}?</DialogTitle>
              <DialogDescription>
                O fornecedor deixa de contar como convidado deste evento e não pode mais enviar
                proposta. Dá para convidar de novo em "Convidar fornecedor" se for engano.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConviteRemover(null)}>
                Manter convite
              </Button>
              <Button
                variant="destructive"
                disabled={removerConvite.isPending}
                onClick={() =>
                  conviteRemover &&
                  removerConvite.mutate(conviteRemover, { onSuccess: () => setConviteRemover(null) })
                }
              >
                {removerConvite.isPending ? 'Removendo...' : 'Remover convite'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!conviteReabrir} onOpenChange={(aberto) => !aberto && setConviteReabrir(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reabrir o convite de {conviteReabrir?.razaoSocial}?</DialogTitle>
              <DialogDescription>
                O fornecedor volta a poder enviar a proposta pelo portal até o fim do prazo. A recusa
                e o motivo informado são apagados. O sistema não envia aviso: avise o fornecedor.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConviteReabrir(null)}>
                Manter recusa
              </Button>
              <Button
                disabled={reabrirConvite.isPending}
                onClick={() =>
                  conviteReabrir &&
                  reabrirConvite.mutate(conviteReabrir, { onSuccess: () => setConviteReabrir(null) })
                }
              >
                {reabrirConvite.isPending ? 'Reabrindo...' : 'Confirmar reabertura'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={convidarAberto}
          onOpenChange={(aberto) => {
            setConvidarAberto(aberto);
            if (!aberto) setBuscaFornecedor("");
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Convidar fornecedor</DialogTitle>
              <DialogDescription>
                Só aparecem fornecedores com e-mail cadastrado e que ainda não foram convidados.
              </DialogDescription>
            </DialogHeader>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por razão social..."
                className="pl-9"
                value={buscaFornecedor}
                onChange={(e) => setBuscaFornecedor(e.target.value)}
              />
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {(fornecedoresConvidaveis ?? [])
                .filter((f) => !fornecedoresJaConvidados.has(f.id))
                .filter((f) =>
                  (f.razao_social || f.nome_fantasia || '')
                    .toLowerCase()
                    .includes(buscaFornecedor.toLowerCase()),
                )
                .map((f) => {
                  const semEmail = !f.email;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={semEmail || convidarFornecedor.isPending}
                      title={semEmail ? 'Fornecedor sem e-mail cadastrado' : undefined}
                      onClick={() =>
                        !semEmail &&
                        convidarFornecedor.mutate(
                          {
                            fornecedorId: f.id,
                            email: f.email as string,
                            razaoSocial: f.razao_social || f.nome_fantasia || 'Fornecedor sem cadastro',
                          },
                          { onSuccess: () => setConvidarAberto(false) },
                        )
                      }
                      className="w-full flex items-center justify-between gap-2 text-left p-3 rounded-lg border hover:bg-muted/50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div>
                        <p className="text-sm font-medium">{f.razao_social || f.nome_fantasia}</p>
                        {semEmail && <p className="text-xs text-destructive">Sem e-mail cadastrado</p>}
                      </div>
                    </button>
                  );
                })}
              {!fornecedoresConvidaveis ? (
                erroFornecedores ? (
                  <div className="text-center py-6 space-y-2">
                    <p className="text-sm text-muted-foreground">Não foi possível carregar os fornecedores.</p>
                    <Button variant="outline" size="sm" onClick={() => void recarregarFornecedores()}>
                      Tentar de novo
                    </Button>
                  </div>
                ) : (
                  <Skeleton className="h-12" />
                )
              ) : (
                fornecedoresConvidaveis.filter((f) => !fornecedoresJaConvidados.has(f.id)).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    Nenhum fornecedor disponível para convidar.
                  </p>
                )
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConvidarAberto(false)}>
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={cancelamentoAberto} onOpenChange={setCancelamentoAberto}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cancelar evento {event.numero}?</DialogTitle>
              <DialogDescription>
                O evento passa para "Cancelado" e sai do fluxo: não é possível reabrir, receber
                propostas nem adjudicar depois disso.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCancelamentoAberto(false)}>
                Manter evento
              </Button>
              <Button
                variant="destructive"
                disabled={alterarStatus.isPending}
                onClick={() =>
                  alterarStatus.mutate(
                    { de: status, para: 'cancelled' },
                    { onSuccess: () => setCancelamentoAberto(false) },
                  )
                }
              >
                {alterarStatus.isPending ? 'Cancelando...' : 'Confirmar cancelamento'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={adjudicacaoAberta} onOpenChange={setAdjudicacaoAberta}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adjudicar evento {event.numero}</DialogTitle>
              <DialogDescription>
                Escolha a proposta vencedora e justifique a escolha. A adjudicação é gravada em
                sourcing_awards e o evento passa para "Adjudicado".
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {respostasOrdenadas.map((resp) => {
                  const valor = resp.total_preco ?? 0;
                  const selecionada = respostaVencedora === resp.id;
                  return (
                    <button
                      key={resp.id}
                      type="button"
                      disabled={valor <= 0}
                      title={valor <= 0 ? 'Proposta sem valor total: não é possível adjudicar' : undefined}
                      onClick={() => setRespostaVencedora(resp.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        selecionada ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                      }`}
                    >
                      <span className="block text-sm font-medium">
                        {resp.fornecedor?.razao_social || 'Fornecedor sem cadastro'}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {valor > 0
                          ? valor.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })
                          : 'Sem valor total informado'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <label htmlFor="justificativa-adjudicacao" className="text-sm font-medium">
                  Justificativa (obrigatória)
                </label>
                <Textarea
                  id="justificativa-adjudicacao"
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                  placeholder="Por que esta proposta venceu?"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setAdjudicacaoAberta(false)}>
                Voltar
              </Button>
              <Button
                disabled={!podeConfirmarAdjudicacao || adjudicar.isPending}
                onClick={() =>
                  respostaEscolhida &&
                  adjudicar.mutate(
                    {
                      responseId: respostaEscolhida.id,
                      fornecedorId: respostaEscolhida.fornecedor_id,
                      valor: valorEscolhido,
                      justificativa,
                      savingEstimado:
                        event.budget_estimate != null
                          ? event.budget_estimate - valorEscolhido
                          : null,
                    },
                    {
                      onSuccess: () => {
                        setAdjudicacaoAberta(false);
                        setRespostaVencedora(null);
                        setJustificativa('');
                      },
                    },
                  )
                }
              >
                {adjudicar.isPending ? 'Adjudicando...' : 'Confirmar adjudicação'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

  );
});

export default RFxDetails;