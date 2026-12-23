import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FornecedorStatusBadge } from "@/components/fornecedores/FornecedorStatusBadge";
import {
  ACAO_PARA_STATUS, avisoDeDesbloqueio, destinosDeStatus, exigeConfirmacao,
  ROTULO_STATUS_FORNECEDOR, STATUS_FILTRO_TODOS, STATUS_FORNECEDOR, statusParaConsulta,
  type StatusFornecedor,
} from "./statusFornecedor";
import { FornecedorModal } from "@/components/compras/FornecedorModal";
import { HistoricoComprasModal } from "@/components/compras/HistoricoComprasModal";
import { FornecedorMobileCard } from "@/components/fornecedores/FornecedorMobileCard";
import { CategoriasDialog } from "@/components/fornecedores/CategoriasDialog";
import { AISupplierSuggestion } from "@/components/compras/AISupplierSuggestion";
import { SupplierRiskAnalysis } from "@/components/compras/SupplierRiskAnalysis";
import { PriceComparator } from "@/components/compras/PriceComparator";
import { RatingStars } from "@/components/ui/indicators/MiscIndicators";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { TableSkeleton, KPICardSkeleton } from "@/components/ui/contextual-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Search, 
  Plus, 
  Star, 
  Plug,
  Users,
  Filter,
  MoreHorizontal,
  Pencil,
  Ban,
  CheckCircle2,
  Building2,
  Network,
  ShieldCheck,
  Zap,
  Tags,
  History
} from "lucide-react";
import { useFornecedores, useFornecedoresKPIs } from "@/hooks/useFornecedores";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useCategorias } from "@/hooks/useCategorias";
import { useFornecedorCategoriaIds, useSalvarFornecedorCategorias } from "@/hooks/useFornecedorCategorias";
import { toast } from "@/lib/feedbackToast";
import { useIsMobile } from "@/hooks/use-mobile";
import { ElitePageWrapper } from "@/components/organisms/ElitePageWrapper";
import { EliteButton } from "@/components/atoms/EliteButton";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { ExecutiveMetricCard } from "@/components/compras/executive/ExecutiveMetricCard";
import { OnboardingTour, useOnboardingTour, fornecedorTourSteps } from "@/components/onboarding/OnboardingTour";

import { 
  type LegacyFornecedor, adaptToLegacy, 
  getTipoLabel, getTipoBadgeColor
} from './fornecedorHelpers';

const Fornecedores = () => {
  const { isOpen: tourAberto, complete: concluirTour, skip: pularTour } = useOnboardingTour('fornecedores');
  const isMobile = useIsMobile();
  // Deep link: /fornecedores?busca=<nome> (usado pelo menu do chat do
  // fornecedor, que antes tinha item "Ver perfil completo" sem acao nenhuma).
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("busca") ?? "");
  const [tipoFilter, setTipoFilter] = useState<string>("todos");
  // "todos" e o padrao porque a tela NUNCA passou filtro de status: trocar para
  // 'ativo' esconderia linhas que o usuario ve hoje.
  const [statusFilter, setStatusFilter] = useState<string>(STATUS_FILTRO_TODOS);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFornecedor, setSelectedFornecedor] = useState<LegacyFornecedor | null>(null);
  // `HistoricoComprasModal` existia desde antes, completo, mas nenhuma tela o abria.
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [fornecedorDoHistorico, setFornecedorDoHistorico] = useState<LegacyFornecedor | null>(null);
  const [desbloqueioPedido, setDesbloqueioPedido] = useState<{ fornecedor: LegacyFornecedor; destino: StatusFornecedor } | null>(null);

  // O rótulo legado da tela não é o valor da coluna: `adaptToLegacy` traduz
  // internacional→IMPORTADORA, local→DISTRIBUIDORA, o resto→FABRICANTE.
  const tipoServidor = tipoFilter === "IMPORTADORA" ? "internacional"
    : tipoFilter === "DISTRIBUIDORA" ? "local"
    : tipoFilter === "FABRICANTE" ? "nacional"
    : undefined;

  const [alternandoId, setAlternandoId] = useState<string | null>(null);
  // Sem o debounce a tela disparava uma consulta por tecla digitada.
  const searchDebounced = useDebouncedValue(search, 300);
  const { fornecedores: dbFornecedores, totalCount, loading, createFornecedor, updateFornecedor } = useFornecedores({
    search: searchDebounced || undefined,
    tipo: tipoServidor,
    status: statusParaConsulta(statusFilter),
    page,
    pageSize,
  });
  const { kpis } = useFornecedoresKPIs();
  const [categoriasOpen, setCategoriasOpen] = useState(false);
  const { categorias } = useCategorias();
  const categoriasAtivas = useMemo(
    () => categorias.filter((c) => c.ativo !== false).map(({ id, nome }) => ({ id, nome })),
    [categorias],
  );
  const salvarCategoriasDoFornecedor = useSalvarFornecedorCategorias();
  const { categoriaIds: categoriaIdsDoFornecedor, loading: carregandoVinculos } = useFornecedorCategoriaIds(
    modalOpen ? selectedFornecedor?.id : null,
  );

  // Fornecedor existente cujos vinculos nao carregaram: esconde o bloco (e nao grava), senao
  // salvar mandaria "nenhuma categoria" e apagaria os vinculos que o banco tem.
  const vinculosIndisponiveis = !!selectedFornecedor && !carregandoVinculos && categoriaIdsDoFornecedor === undefined;

  useEffect(() => { setPage(1); }, [searchDebounced, tipoFilter, statusFilter]);

  const fornecedores = useMemo(() => dbFornecedores.map(adaptToLegacy), [dbFornecedores]);

  // Busca e tipo já vão no SQL (com a mesma cobertura de campos), então a lista
  // recebida é a página final — filtrar de novo aqui mostraria só um subconjunto
  // da página e deixaria registros inalcançáveis.
  const filteredFornecedores = fornecedores;

  const totalFornecedores = totalCount;
  const totalPages = Math.max(1, Math.ceil(totalFornecedores / pageSize));

  const handleOpenModal = (fornecedor?: LegacyFornecedor) => {
    setSelectedFornecedor(fornecedor || null);
    setModalOpen(true);
  };

  /**
   * Grava o status escolhido no menu (os 4 valores do CHECK, nao mais um
   * alterna ativo/inativo). `updateFornecedor` ja devolve `false` quando a RLS
   * barra a gravacao (0 linhas) e mostra o toast de erro, entao aqui nao se
   * repete a mensagem.
   */
  const gravarStatus = async (fornecedor: LegacyFornecedor, destino: StatusFornecedor) => {
    setAlternandoId(fornecedor.id);
    try {
      await updateFornecedor(fornecedor.id, { status: destino });
    } finally {
      setAlternandoId(null);
    }
  };

  /** Tirar o bloqueio passa por confirmacao; o resto grava direto. */
  const handleMudarStatus = async (fornecedor: LegacyFornecedor, destino: StatusFornecedor) => {
    if (exigeConfirmacao(fornecedor.status, destino)) {
      setDesbloqueioPedido({ fornecedor, destino });
      return;
    }
    await gravarStatus(fornecedor, destino);
  };

  const confirmarDesbloqueio = async () => {
    if (!desbloqueioPedido) return;
    const { fornecedor, destino } = desbloqueioPedido;
    setDesbloqueioPedido(null);
    await gravarStatus(fornecedor, destino);
  };

  const handleSaveFornecedor = async (data: Partial<LegacyFornecedor>, categoriaIds?: string[]) => {
    // `createFornecedor` devolve o registro (ou null) e `updateFornecedor` devolve boolean;
    // os dois ja avisam o erro do cadastro, entao so grava o vinculo se o cadastro passou.
    let fornecedorId: string | null = null;
    if (selectedFornecedor) {
      const dbRecord = dbFornecedores.find(f => f.id === selectedFornecedor.id);
      if (dbRecord) {
        const ok = await updateFornecedor(dbRecord.id, {
          razao_social: data.razao_social || dbRecord.razao_social,
          nome_fantasia: data.nome_fantasia,
          cnpj: data.cnpj,
          email: data.email,
          telefone: data.telefone,
          tipo: data.tipo === 'IMPORTADORA' ? 'internacional' : 
                data.tipo === 'DISTRIBUIDORA' ? 'local' : 'nacional',
          segmento: data.ramos?.[0],
        });
        if (ok) fornecedorId = dbRecord.id;
      }
    } else {
      const criado = await createFornecedor({
        razao_social: data.razao_social || 'Novo Fornecedor',
        nome_fantasia: data.nome_fantasia,
        cnpj: data.cnpj,
        email: data.email,
        telefone: data.telefone,
        tipo: data.tipo === 'IMPORTADORA' ? 'internacional' : 
              data.tipo === 'DISTRIBUIDORA' ? 'local' : 'nacional',
        segmento: data.ramos?.[0],
      });
      fornecedorId = criado?.id ?? null;
    }
    if (fornecedorId && categoriaIds) {
      try {
        await salvarCategoriasDoFornecedor(fornecedorId, categoriaIds);
      } catch (err: unknown) {
        toast.error(
          'Fornecedor salvo, mas as categorias não foram gravadas: ' +
            (err instanceof Error ? err.message : 'erro desconhecido'),
        );
      }
    }
    setModalOpen(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <KPICardSkeleton />
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }

  return (
    <ModuleErrorBoundary module="fornecedores">
      <ElitePageWrapper>
        <div className="space-y-10 pb-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8" data-tour="fornecedor-header">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-emerald-500/10 rounded-[2rem] flex items-center justify-center text-emerald-400 shadow-inner">
                <Network className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-4xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Rede de Parceiros</h1>
                <div className="flex items-center gap-3 mt-3">
                   <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-emerald-500/30 text-emerald-400 px-3 py-1">{totalFornecedores} Parceiros Ativos</Badge>
                   <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest opacity-50">• Ecossistema de Fornecedores</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <AISupplierSuggestion />
              <Button variant="outline" onClick={() => setCategoriasOpen(true)} className="h-11 px-6 rounded-xl font-black text-[10px] tracking-widest uppercase">
                <Tags className="w-4 h-4 mr-2" /> Categorias
              </Button>
              <EliteButton onClick={() => handleOpenModal()} className="h-11 px-8 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none shadow-lg shadow-violet-500/20 font-black text-[10px] tracking-widest uppercase">
                <Plus className="w-4 h-4 mr-2" /> NOVO PARCEIRO
              </EliteButton>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-tour="fornecedor-kpis">
            <ExecutiveMetricCard
              title="Total de Fornecedores"
              value={kpis.total}
              icon={Users}
              delay={0}
            />
            <ExecutiveMetricCard
              title="Integrações Cloud"
              value={kpis.integradosApi}
              icon={Plug}
              delay={1}
            />
            <ExecutiveMetricCard
              title="Avaliação Média"
              value={kpis.mediaAvaliacao}
              icon={Star}
              format="number"
              delay={2}
              subtitle="Score de Performance"
            />
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/[0.02] p-8 rounded-[2.5rem] border border-white/5 backdrop-blur-2xl shadow-2xl"
            data-tour="fornecedor-filtros"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div className="md:col-span-2 relative group">
                <Label htmlFor="campo-fornecedores-descoberta-de-parceiros" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Descoberta de Parceiros</Label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-emerald-400 transition-colors" />
                  <Input id="campo-fornecedores-descoberta-de-parceiros" 
                    placeholder="Buscar por nome, CNPJ ou segmento..." 
                    value={search} 
                    onChange={(e) => setSearch(e.target.value)} 
                    className="pl-12 bg-white/[0.03] border-white/10 h-12 rounded-xl focus:bg-white/[0.05] transition-all text-white font-bold" 
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="campo-fornecedores-categoria-de-suprimentos" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Categoria de Suprimentos</Label>
                <Select value={tipoFilter} onValueChange={setTipoFilter}>
                  <SelectTrigger id="campo-fornecedores-categoria-de-suprimentos" className="bg-white/[0.03] h-12 border-white/10 rounded-xl text-zinc-200 font-bold">
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-emerald-400" />
                      <SelectValue placeholder="Tipo de Empresa" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="bg-[#0a0a0f] border-white/10 backdrop-blur-3xl rounded-2xl">
                    <SelectItem value="todos" className="text-xs font-bold py-2.5">Todas as Categorias</SelectItem>
                    <SelectItem value="IMPORTADORA" className="text-xs font-bold py-2.5">Importadora</SelectItem>
                    <SelectItem value="FABRICANTE" className="text-xs font-bold py-2.5">Fabricante</SelectItem>
                    <SelectItem value="DISTRIBUIDORA" className="text-xs font-bold py-2.5">Distribuidora</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="campo-fornecedores-status" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="campo-fornecedores-status" className="bg-white/[0.03] h-12 border-white/10 rounded-xl text-zinc-200 font-bold">
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-emerald-400" />
                      <SelectValue placeholder="Status" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="bg-[#0a0a0f] border-white/10 backdrop-blur-3xl rounded-2xl">
                    <SelectItem value={STATUS_FILTRO_TODOS} className="text-xs font-bold py-2.5">Todos os status</SelectItem>
                    {STATUS_FORNECEDOR.map((s) => (
                      <SelectItem key={s} value={s} className="text-xs font-bold py-2.5">{ROTULO_STATUS_FORNECEDOR[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end gap-3">
                <SupplierRiskAnalysis />
                <PriceComparator />
              </div>
            </div>
          </motion.div>

          <Card className="rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-3xl overflow-hidden shadow-2xl" data-tour="fornecedor-tabela">
            <CardContent className="p-0">
              {isMobile ? (
                <div className="p-5 space-y-5">
                  {filteredFornecedores.length === 0 ? (
                    <p className="text-center text-sm text-zinc-500 py-8">Nenhum fornecedor encontrado</p>
                  ) : filteredFornecedores.map((fornecedor) => (
                    <FornecedorMobileCard
                      key={fornecedor.id}
                      fornecedor={fornecedor}
                      onEdit={() => handleOpenModal(fornecedor)}
                    />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-white/[0.02]">
                    <TableRow className="hover:bg-transparent border-white/5">
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 py-6 pl-10">Entidade / Razão Social</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Tipo de Operação</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-center">Status</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-center">Rating de Confiança</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-center">Integrações</TableHead>
                      <TableHead className="w-20 pr-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <AnimatePresence mode="popLayout">
                      {filteredFornecedores.map((fornecedor, index) => (
                        <motion.tr
                          key={fornecedor.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                          className="group border-white/5 hover:bg-white/[0.02] transition-all cursor-pointer"
                          onClick={() => handleOpenModal(fornecedor)}
                        >
                          <TableCell className="pl-10">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center font-black text-emerald-400 text-xs shadow-inner border border-emerald-500/10 transition-transform group-hover:scale-110">
                                {fornecedor.nome_fantasia.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-bold text-white leading-tight group-hover:text-emerald-400 transition-colors uppercase tracking-tight">{fornecedor.nome_fantasia}</p>
                                <p className="text-[10px] text-zinc-500 mt-1.5 font-black uppercase tracking-widest">{fornecedor.cnpj || 'ENTIDADE INDIVIDUAL'}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={cn("rounded-full px-4 py-1.5 border-none font-black text-[10px] uppercase tracking-widest gap-2 shadow-lg", getTipoBadgeColor(fornecedor.tipo))}>
                              {getTipoLabel(fornecedor.tipo)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <FornecedorStatusBadge status={fornecedor.status} />
                          </TableCell>
                          <TableCell className="text-center">
                             {/* O `Math.round` do adaptador apagava a fração — 4.1 virava 4 e
                                 4.7 virava 5, justo os dois limites que o cartão mobile usa
                                 para escolher a cor. `RatingStars` mostra o número exato ao
                                 lado das estrelas, como o cartão já fazia. */}
                             <div className="flex items-center justify-center">
                               <RatingStars rating={fornecedor.rating} showValue size="sm" />
                             </div>
                          </TableCell>
                          <TableCell className="text-center">
                             {fornecedor.apiIntegrada ? (
                               <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 text-emerald-400 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-500/20">
                                 <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.5)]" /> CLOUD ACTIVE
                               </div>
                             ) : (
                               <span className="text-[9px] font-black text-zinc-600 uppercase tracking-[0.2em] opacity-60">Legado / Manual</span>
                             )}
                          </TableCell>
                          <TableCell className="pr-10">
                             {/* QA L03: o botao de 3 pontos nao tinha acao nenhuma -- a tela
                                 oferecia um menu que nao existia. As duas acoes que o hook ja
                                 sabe fazer (editar e alternar o status) passam a ficar aqui;
                                 editar e' o MESMO dialog que o cartao mobile ja abria. */}
                             <div className="flex justify-end opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-all">
                               <DropdownMenu>
                                 <DropdownMenuTrigger asChild>
                                   <Button
                                     variant="ghost"
                                     size="icon"
                                     aria-label={`Ações de ${fornecedor.razaoSocial}`}
                                     className="h-10 w-10 rounded-xl hover:bg-white/5 text-zinc-500 hover:text-white"
                                   >
                                     <MoreHorizontal className="w-4 h-4" />
                                   </Button>
                                 </DropdownMenuTrigger>
                                 <DropdownMenuContent align="end" className="w-52">
                                   <DropdownMenuItem
                                     onClick={() => {
                                       setFornecedorDoHistorico(fornecedor);
                                       setHistoricoAberto(true);
                                     }}
                                   >
                                     <History className="w-3.5 h-3.5 mr-2" /> Histórico de compras
                                   </DropdownMenuItem>
                                   <DropdownMenuItem onClick={() => handleOpenModal(fornecedor)}>
                                     <Pencil className="w-3.5 h-3.5 mr-2" /> Editar cadastro
                                   </DropdownMenuItem>
                                   {/* Um item por destino do CHECK: antes o menu so
                                       alternava ativo/inativo, entao um fornecedor
                                       BLOQUEADO virava 'ativo' num clique e nao havia
                                       como bloquear ou marcar como pendente pela tela. */}
                                   {destinosDeStatus(fornecedor.status).map((destino) => (
                                     <DropdownMenuItem
                                       key={destino}
                                       onClick={() => { void handleMudarStatus(fornecedor, destino); }}
                                       disabled={alternandoId === fornecedor.id}
                                     >
                                       {destino === 'ativo' ? <CheckCircle2 className="w-3.5 h-3.5 mr-2" /> : <Ban className="w-3.5 h-3.5 mr-2" />}
                                       {ACAO_PARA_STATUS[destino]}
                                     </DropdownMenuItem>
                                   ))}
                                 </DropdownMenuContent>
                               </DropdownMenu>
                             </div>
                          </TableCell>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </TableBody>
                </Table>
              )}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 sm:px-10 py-5 border-t border-white/5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                    Mostrando {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalFornecedores)} de {totalFornecedores}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPage(page - 1)}
                      disabled={page <= 1}
                      className="rounded-xl text-[10px] font-black uppercase tracking-widest text-zinc-300 hover:bg-white/5 disabled:opacity-30"
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPage(page + 1)}
                      disabled={page >= totalPages}
                      className="rounded-xl text-[10px] font-black uppercase tracking-widest text-zinc-300 hover:bg-white/5 disabled:opacity-30"
                    >
                      Próximo
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </ElitePageWrapper>

      <FornecedorModal 
        open={modalOpen} 
        onOpenChange={setModalOpen} 
        fornecedor={selectedFornecedor}
        onSave={handleSaveFornecedor}
        categorias={vinculosIndisponiveis ? undefined : categoriasAtivas}
        categoriaIdsIniciais={categoriaIdsDoFornecedor}
        categoriasCarregando={carregandoVinculos}
      />
      <AlertDialog
        open={desbloqueioPedido !== null}
        onOpenChange={(aberto) => { if (!aberto) setDesbloqueioPedido(null); }}
      >
        <AlertDialogContent data-testid="confirmacao-desbloqueio">
          <AlertDialogHeader>
            <AlertDialogTitle>Tirar o bloqueio deste fornecedor?</AlertDialogTitle>
            <AlertDialogDescription>
              {desbloqueioPedido
                ? avisoDeDesbloqueio(desbloqueioPedido.fornecedor.razaoSocial, desbloqueioPedido.destino)
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void confirmarDesbloqueio(); }}>
              {desbloqueioPedido ? ROTULO_STATUS_FORNECEDOR[desbloqueioPedido.destino] : ''}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CategoriasDialog open={categoriasOpen} onOpenChange={setCategoriasOpen} />
      <HistoricoComprasModal
        open={historicoAberto}
        onOpenChange={setHistoricoAberto}
        fornecedor={fornecedorDoHistorico}
      />
      <OnboardingTour
        steps={fornecedorTourSteps}
        isOpen={tourAberto}
        onComplete={concluirTour}
        onSkip={pularTour}
      />
    </ModuleErrorBoundary>
  );
};

export default Fornecedores;
