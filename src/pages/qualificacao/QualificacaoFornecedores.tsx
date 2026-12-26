import { useState } from 'react';
import { PageTransition } from '@/features/layout/transitions';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/features/auth';
import {
  estaBloqueado, normalizarMotivoBloqueio, MOTIVO_BLOQUEIO_MAX, MOTIVO_BLOQUEIO_MIN,
} from '@/lib/qualificacaoBloqueio';
import { useSupplierQualification } from '@/hooks/useSupplierQualification';
import { QualificationHistoryTimeline } from '@/components/compras/QualificationHistoryTimeline';
import { EnviarDocumentoQualificacao } from '@/components/compras/EnviarDocumentoQualificacao';
import { EditarRequisitoQualificacao } from '@/components/compras/EditarRequisitoQualificacao';
import { HomologacaoFornecedor } from '@/components/compras/HomologacaoFornecedor';
import {
  aplicacaoDoRequisito, erroDoMotivoDeRecusa, MOTIVO_RECUSA_MAXIMO,
} from './documentoQualificacao';
import { toast } from '@/lib/feedbackToast';
import {
  efeitoDaDesativacao, pesoPorTipo, type RequisitoDoBanco,
} from './requisitoQualificacao';
import { TIPOS_DE_FORNECEDOR } from './documentoQualificacao';
import { 
  ShieldCheck, FileCheck, AlertTriangle, Clock, CheckCircle2, XCircle, 
  FileText, Award, TrendingUp, Filter, Ban, Unlock, ExternalLink,
  Plus, Pencil, PowerOff, Power
} from 'lucide-react';
import { motion } from 'framer-motion';

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  qualified: { label: 'Qualificado', color: 'bg-success/10 text-success border-emerald-500/20', icon: CheckCircle2 },
  partially_qualified: { label: 'Parcial', color: 'bg-warning/10 text-warning border-amber-500/20', icon: AlertTriangle },
  pending: { label: 'Pendente', color: 'bg-info/10 text-info border-blue-500/20', icon: Clock },
  disqualified: { label: 'Desqualificado', color: 'bg-destructive/10 text-destructive border-red-500/20', icon: XCircle },
};

const docStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  approved: { label: 'Aprovado', variant: 'default' },
  pending: { label: 'Pendente', variant: 'secondary' },
  rejected: { label: 'Rejeitado', variant: 'destructive' },
  expired: { label: 'Expirado', variant: 'outline' },
};

const QualificacaoFornecedores = () => {
  const {
    requirements, todosRequisitos, salvarRequisito, alternarRequisito,
    scores, documents, suppliers, loading, updateDocumentStatus,
    enviarDocumento, abrirDocumento,
    nomesBloqueadores, bloquearFornecedor, desbloquearFornecedor,
  } = useSupplierQualification();
  const { hasRole } = useAuth();
  // Espelha a RLS de supplier_qualification_scores (escrita so para admin e coordenador).
  const podeBloquear = hasRole(['admin', 'coordinator']);
  // Espelha a RLS de supplier_documents ("Admin coordinator buyer can manage
  // supplier documents"): quem nao pode escrever nem ve os botoes.
  const podeGerirDocumentos = hasRole(['admin', 'coordinator', 'buyer']);
  const [alvoRecusa, setAlvoRecusa] = useState<{ docId: string; arquivo: string } | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState('');
  const [alvoBloqueio, setAlvoBloqueio] = useState<{ scoreId: string; nome: string } | null>(null);
  const [motivo, setMotivo] = useState('');
  // Espelha a RLS de qualification_requirements ("Admin and coordinator can
  // manage requirements"): quem nao pode escrever nem ve os botoes.
  const podeGerirRequisitos = hasRole(['admin', 'coordinator']);
  const [requisitoEmEdicao, setRequisitoEmEdicao] = useState<RequisitoDoBanco | null>(null);
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [alvoDesativacao, setAlvoDesativacao] = useState<RequisitoDoBanco | null>(null);
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all');
  const [activeTab, setActiveTab] = useState('overview');

  const filteredScores = selectedSupplier === 'all' 
    ? scores 
    : scores.filter(s => s.fornecedor_id === selectedSupplier);

  // A aba Documentos ignorava o filtro de fornecedor do topo da tela: escolher um
  // fornecedor nao mudava nada aqui.
  const documentosFiltrados = selectedSupplier === 'all'
    ? documents
    : documents.filter(d => d.fornecedor_id === selectedSupplier);

  // O catalogo inteiro chega do hook; a aba mostra os ativos e, sob pedido,
  // tambem os desativados -- que antes sumiam sem deixar como reativar.
  const inativos = todosRequisitos.filter((r) => !r.is_active).length;
  const requisitosVisiveis = mostrarInativos ? todosRequisitos : requirements;
  const categoriasEmUso = Array.from(
    new Set(todosRequisitos.map((r) => r.category).filter((c): c is string => !!c)),
  ).sort();
  const documentosPorRequisito = (requirementId: string) =>
    documents.filter((d) => d.requirement_id === requirementId).length;

  const nomeDoRequisito = (requirementId: string) =>
    requirements.find(r => r.id === requirementId)?.name ?? 'Requisito removido';

  const handleAbrirArquivo = async (fileUrl: string) => {
    try {
      const url = await abrirDocumento(fileUrl);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      toast.error(`Nao foi possivel abrir o documento: ${(e as Error).message}`);
    }
  };

  const handleConfirmarRecusa = async () => {
    if (!alvoRecusa) return;
    const erro = erroDoMotivoDeRecusa(motivoRecusa);
    if (erro) {
      toast.error(erro);
      return;
    }
    await updateDocumentStatus.mutateAsync({
      docId: alvoRecusa.docId,
      status: 'rejected',
      notes: motivoRecusa.trim(),
    });
    setAlvoRecusa(null);
    setMotivoRecusa('');
  };

  const getSupplierName = (fornecedorId: string) => {
    const s = suppliers.find(f => f.id === fornecedorId);
    return s?.nome_fantasia || s?.razao_social || 'Fornecedor';
  };

  const stats = {
    total: scores.length,
    qualified: scores.filter(s => s.qualification_status === 'qualified').length,
    pending: scores.filter(s => s.qualification_status === 'pending').length,
    disqualified: scores.filter(s => s.qualification_status === 'disqualified').length,
  };

  const fecharBloqueio = () => {
    setAlvoBloqueio(null);
    setMotivo('');
  };

  const confirmarBloqueio = () => {
    if (!alvoBloqueio || !normalizarMotivoBloqueio(motivo)) return;
    bloquearFornecedor.mutate(
      { scoreId: alvoBloqueio.scoreId, motivo },
      { onSuccess: fecharBloqueio },
    );
  };

  if (loading) {
    return (
      
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-28" />)}
          </div>
          <Skeleton className="h-96" />
        </div>
      
    );
  }

  return (
    
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-primary" />
              Qualificação de Fornecedores
            </h1>
            <p className="text-sm text-muted-foreground">Homologação, documentos e scoring</p>
          </div>
          <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
            <SelectTrigger className="w-[250px]">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Todos fornecedores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos fornecedores</SelectItem>
              {suppliers.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.nome_fantasia || s.razao_social}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Avaliados', value: stats.total, icon: Award, color: 'text-primary' },
            { label: 'Qualificados', value: stats.qualified, icon: CheckCircle2, color: 'text-success' },
            { label: 'Pendentes', value: stats.pending, icon: Clock, color: 'text-warning' },
            { label: 'Desqualificados', value: stats.disqualified, icon: XCircle, color: 'text-destructive' },
          ].map((kpi, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <kpi.icon className={`w-8 h-8 ${kpi.color}`} />
                  <div>
                    <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                    <p className="text-xs text-muted-foreground">{kpi.label}</p>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="documents">Documentos ({documents.length})</TabsTrigger>
            <TabsTrigger value="requirements">Requisitos ({requirements.length})</TabsTrigger>
            <TabsTrigger value="homologacao">Homologação</TabsTrigger>
            <TabsTrigger value="history">Histórico</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            {filteredScores.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                <ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Nenhuma avaliação de qualificação encontrada</p>
              </Card>
            ) : (
              <div className="grid gap-4">
                {filteredScores.map((score) => {
                  const config = statusConfig[score.qualification_status] || statusConfig["pending"];
                  const StatusIcon = config.icon;
                  const bloqueado = estaBloqueado(score);
                  const quemBloqueou = score.blocked_by
                    ? nomesBloqueadores[score.blocked_by] || 'outro usuário'
                    : null;
                  return (
                    <Card key={score.id} className="p-5">
                      <div className="flex flex-col md:flex-row md:items-center gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-foreground truncate">
                              {getSupplierName(score.fornecedor_id)}
                            </h3>
                            <Badge className={config.color} variant="outline">
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {config.label}
                            </Badge>
                            {bloqueado && (
                              <Badge className="bg-destructive/10 text-destructive border-red-500/20" variant="outline">
                                <Ban className="w-3 h-3 mr-1" />
                                Bloqueado
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-6 text-sm text-muted-foreground">
                            <span>📄 {score.documents_approved} aprovados</span>
                            <span>⏳ {score.documents_pending} pendentes</span>
                            <span>❌ {score.documents_expired} expirados</span>
                            <span>🚫 {score.documents_rejected ?? 0} rejeitados</span>
                            {score.next_expiry_date && (
                              <span>📅 Próx. venc: {new Date(score.next_expiry_date).toLocaleDateString('pt-BR')}</span>
                            )}
                          </div>
                          {bloqueado && (
                            <div
                              role="alert"
                              className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"
                            >
                              <p className="font-medium text-destructive">Motivo do bloqueio</p>
                              <p className="text-foreground whitespace-pre-wrap break-words">{score.blocked_reason}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Em {new Date(score.blocked_at as string).toLocaleString('pt-BR')}
                                {quemBloqueou && ` por ${quemBloqueou}`}
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="w-full md:w-48 space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Score</span>
                            <span className="font-bold text-foreground">{Math.round(Number(score.overall_score))}%</span>
                          </div>
                          <Progress value={Number(score.overall_score)} className="h-2" />
                          <div className="flex gap-2 text-[10px] text-muted-foreground">
                            <span>Doc: {Math.round(Number(score.document_score))}%</span>
                            <span>Comp: {Math.round(Number(score.compliance_score))}%</span>
                            <span>Val: {Math.round(Number(score.expiry_score))}%</span>
                          </div>
                          {podeBloquear && (
                            bloqueado ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-2 w-full"
                                disabled={desbloquearFornecedor.isPending}
                                onClick={() => desbloquearFornecedor.mutate({ scoreId: score.id })}
                              >
                                <Unlock className="w-4 h-4 mr-1" />
                                Desbloquear
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-2 w-full text-destructive border-red-300 hover:bg-destructive/5"
                                onClick={() => setAlvoBloqueio({ scoreId: score.id, nome: getSupplierName(score.fornecedor_id) })}
                              >
                                <Ban className="w-4 h-4 mr-1" />
                                Bloquear
                              </Button>
                            )
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="documents" className="space-y-4 mt-4">
            {podeGerirDocumentos && (
              <div className="flex justify-end">
                <EnviarDocumentoQualificacao
                  requisitos={requirements}
                  fornecedores={suppliers}
                  documentos={documents}
                  fornecedorInicial={selectedSupplier !== 'all' ? selectedSupplier : undefined}
                  enviando={enviarDocumento.isPending}
                  onEnviar={(envio) => enviarDocumento.mutateAsync(envio)}
                />
              </div>
            )}
            {documentosFiltrados.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Nenhum documento cadastrado</p>
              </Card>
            ) : (
              <div className="grid gap-3">
                {documentosFiltrados.map((doc) => {
                  const ds = docStatusConfig[doc.status] || docStatusConfig["pending"];
                  return (
                    <Card key={doc.id} className="p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileCheck className="w-5 h-5 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{doc.file_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {getSupplierName(doc.fornecedor_id)}
                              {' • '}{nomeDoRequisito(doc.requirement_id)}
                              {doc.issue_date && ` • Emissão: ${new Date(doc.issue_date).toLocaleDateString('pt-BR')}`}
                              {doc.expiry_date && ` • Validade: ${new Date(doc.expiry_date).toLocaleDateString('pt-BR')}`}
                            </p>
                            {doc.status === 'rejected' && (
                              <p className="text-xs text-destructive mt-1">
                                {doc.rejection_reason
                                  ? `Motivo: ${doc.rejection_reason}`
                                  : 'Recusado sem motivo registrado.'}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={ds.variant}>{ds.label}</Badge>
                          {doc.file_url && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1"
                              aria-label={`Abrir ${doc.file_name}`}
                              onClick={() => handleAbrirArquivo(doc.file_url)}
                            >
                              <ExternalLink className="w-4 h-4" /> Abrir
                            </Button>
                          )}
                          {doc.status === 'pending' && podeGerirDocumentos && (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-success border-emerald-300 hover:bg-success/5"
                                onClick={() => updateDocumentStatus.mutate({ docId: doc.id, status: 'approved' })}
                              >
                                Aprovar
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-destructive border-red-300 hover:bg-destructive/5"
                                onClick={() => setAlvoRecusa({ docId: doc.id, arquivo: doc.file_name })}
                              >
                                Rejeitar
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="requirements" className="space-y-4 mt-4">
            {/* Resumo do que a nota cobra por tipo: e o mesmo denominador de
                calculate_supplier_qualification_score (ativo + obrigatorio +
                tipo do fornecedor). Sem isso ninguem sabia quanto valia o total. */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" data-testid="requisitos-peso-total">
                <span className="text-xs uppercase tracking-wider text-muted-foreground">
                  Pontos cobrados hoje:
                </span>
                {(Object.keys(TIPOS_DE_FORNECEDOR) as Array<keyof typeof TIPOS_DE_FORNECEDOR>).map((tipo) => (
                  <Badge key={tipo} variant="outline" className="text-[11px]">
                    {TIPOS_DE_FORNECEDOR[tipo]}: {pesoPorTipo(todosRequisitos)[tipo]}
                  </Badge>
                ))}
              </div>
              <div className="flex items-center gap-3">
                {inativos > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setMostrarInativos((v) => !v)}
                    data-testid="alternar-inativos"
                  >
                    {mostrarInativos ? 'Esconder' : 'Mostrar'} {inativos} inativo(s)
                  </Button>
                )}
                {podeGerirRequisitos && (
                  <Button
                    size="sm"
                    className="gap-2"
                    data-testid="novo-requisito"
                    onClick={() => { setRequisitoEmEdicao(null); setFormularioAberto(true); }}
                  >
                    <Plus className="w-4 h-4" /> Novo requisito
                  </Button>
                )}
              </div>
            </div>

            {requisitosVisiveis.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Nenhum requisito configurado</p>
              </Card>
            ) : (
              <div className="grid gap-3">
                {requisitosVisiveis.map((req) => (
                  <Card key={req.id} className={`p-4 ${req.is_active ? '' : 'opacity-60'}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-foreground">{req.name}</h4>
                          {!req.is_active && (
                            <Badge variant="secondary" className="text-[10px]" data-testid={`requisito-inativo-${req.id}`}>
                              Inativo
                            </Badge>
                          )}
                          {req.is_mandatory && <Badge variant="destructive" className="text-[10px]">Obrigatório</Badge>}
                          <Badge variant="outline" className="text-[10px]">{req.category}</Badge>
                        </div>
                        {req.description && <p className="text-xs text-muted-foreground mt-1">{req.description}</p>}
                        {/* A quem o requisito se aplica. A nota so soma o peso quando
                            o tipo do fornecedor esta nesta lista, entao requisito sem
                            tipo valido nao vale para ninguem — e isso nao aparecia. */}
                        {(() => {
                          const aplicacao = aplicacaoDoRequisito(req.applies_to_types);
                          return (
                            <div
                              className="flex flex-wrap items-center gap-1 mt-2"
                              data-testid={`aplicacao-requisito-${req.id}`}
                            >
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                Aplica-se a:
                              </span>
                              {aplicacao.rotulos.map((rotulo) => (
                                <Badge key={rotulo} variant="secondary" className="text-[10px]">{rotulo}</Badge>
                              ))}
                              {aplicacao.desconhecidos.map((tipo) => (
                                <Badge key={tipo} variant="destructive" className="text-[10px]">
                                  {tipo} (tipo inexistente)
                                </Badge>
                              ))}
                              {!aplicacao.valeParaAlguem && (
                                <span className="text-[11px] text-destructive font-medium">
                                  nenhum fornecedor — este requisito não entra na nota de ninguém
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                      <div className="text-right text-sm">
                        <p className="font-semibold text-foreground">Peso: {req.weight}</p>
                        {req.validity_days && <p className="text-xs text-muted-foreground">Validade: {req.validity_days} dias</p>}
                        {podeGerirRequisitos && (
                          <div className="flex justify-end gap-1 mt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="gap-1"
                              data-testid={`editar-requisito-${req.id}`}
                              onClick={() => { setRequisitoEmEdicao(req); setFormularioAberto(true); }}
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </Button>
                            {req.is_active ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="gap-1 text-destructive"
                                data-testid={`desativar-requisito-${req.id}`}
                                onClick={() => setAlvoDesativacao(req)}
                              >
                                <PowerOff className="w-3.5 h-3.5" /> Desativar
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="gap-1"
                                disabled={alternarRequisito.isPending}
                                data-testid={`reativar-requisito-${req.id}`}
                                onClick={() => alternarRequisito.mutate({ id: req.id, ativo: true })}
                              >
                                <Power className="w-3.5 h-3.5" /> Reativar
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="homologacao" className="space-y-4 mt-4">
            <HomologacaoFornecedor
              fornecedorId={selectedSupplier}
              fornecedores={suppliers}
              podeHomologar={podeGerirRequisitos}
              podeConferir={podeGerirDocumentos}
            />
          </TabsContent>

          <TabsContent value="history" className="space-y-4 mt-4">
            <QualificationHistoryTimeline fornecedorId={selectedSupplier !== 'all' ? selectedSupplier : undefined} />
          </TabsContent>
        </Tabs>

        {/* Montado só enquanto aberto: assim o formulário nasce com o
            requisito clicado, sem efeito de sincronização. */}
        {formularioAberto && (
        <EditarRequisitoQualificacao
          aberto={formularioAberto}
          emEdicao={requisitoEmEdicao}
          requisitos={todosRequisitos}
          categorias={categoriasEmUso}
          salvando={salvarRequisito.isPending}
          onFechar={() => { setFormularioAberto(false); setRequisitoEmEdicao(null); }}
          onSalvar={(dados) => salvarRequisito.mutateAsync(dados)}
        />
        )}

        {/* Desativar e irreversivel do ponto de vista da nota de hoje, entao
            confirma. Excluir nao existe de proposito: supplier_documents aponta
            para o requisito com ON DELETE CASCADE e levaria o historico junto. */}
        <Dialog open={!!alvoDesativacao} onOpenChange={(aberto) => !aberto && setAlvoDesativacao(null)}>
          <DialogContent data-testid="confirmacao-desativar-requisito">
            <DialogHeader>
              <DialogTitle>Desativar {alvoDesativacao?.name}</DialogTitle>
              <DialogDescription>
                {alvoDesativacao
                  ? efeitoDaDesativacao(alvoDesativacao, documentosPorRequisito(alvoDesativacao.id))
                  : ''}
              </DialogDescription>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">
              Desativar não apaga nada: o requisito some da cobrança e pode ser reativado aqui mesmo.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAlvoDesativacao(null)}>Cancelar</Button>
              <Button
                variant="destructive"
                disabled={alternarRequisito.isPending}
                data-testid="confirmar-desativar-requisito"
                onClick={() => {
                  if (alvoDesativacao) alternarRequisito.mutate({ id: alvoDesativacao.id, ativo: false });
                  setAlvoDesativacao(null);
                }}
              >
                Confirmar desativação
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!alvoBloqueio} onOpenChange={(aberto) => !aberto && fecharBloqueio()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Bloquear {alvoBloqueio?.nome}</DialogTitle>
              <DialogDescription>
                Informe o motivo. Ele fica registrado com a data e o seu usuário.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Motivo do bloqueio (obrigatório)"
              maxLength={MOTIVO_BLOQUEIO_MAX}
              aria-label="Motivo do bloqueio"
            />
            {motivo.length > 0 && !normalizarMotivoBloqueio(motivo) && (
              <p className="text-xs text-destructive">Descreva o motivo com ao menos {MOTIVO_BLOQUEIO_MIN} caracteres.</p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={fecharBloqueio}>Cancelar</Button>
              <Button
                variant="destructive"
                disabled={!normalizarMotivoBloqueio(motivo) || bloquearFornecedor.isPending}
                onClick={confirmarBloqueio}
              >
                Confirmar bloqueio
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={!!alvoRecusa}
          onOpenChange={(aberto) => {
            if (!aberto) { setAlvoRecusa(null); setMotivoRecusa(''); }
          }}
        >
          <DialogContent data-testid="confirmacao-recusa-documento">
            <DialogHeader>
              <DialogTitle>Recusar documento</DialogTitle>
              <DialogDescription>
                {alvoRecusa?.arquivo} — o motivo fica gravado em `rejection_reason` e aparece no histórico do fornecedor.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
              placeholder="Motivo da recusa (obrigatório)"
              maxLength={MOTIVO_RECUSA_MAXIMO}
              aria-label="Motivo da recusa"
            />
            {motivoRecusa.length > 0 && erroDoMotivoDeRecusa(motivoRecusa) && (
              <p className="text-xs text-destructive">{erroDoMotivoDeRecusa(motivoRecusa)}</p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => { setAlvoRecusa(null); setMotivoRecusa(''); }}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={!!erroDoMotivoDeRecusa(motivoRecusa) || updateDocumentStatus.isPending}
                onClick={handleConfirmarRecusa}
              >
                Confirmar recusa
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageTransition>
    
  );
};

export default QualificacaoFornecedores;
