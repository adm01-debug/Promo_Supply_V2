import { useState, useCallback, useMemo, useEffect, useRef, useReducer } from "react";
import { useAccountFilters } from "@/hooks/useAccountFilters";
import { useClearFiltersFlow } from "@/hooks/useClearFiltersFlow";
import { SavedFiltersMenu } from "@/components/filtros/SavedFiltersMenu";
import { 
  ClipboardList,
  LayoutGrid,
  List,
  Plus,
  Filter,
  BarChart3,
  TrendingUp,
  Package,
  TrendingDown,
  GitBranch,
  AlertTriangle,
  RefreshCw
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatDateBR } from "@/lib/dateUtils";
import { SolicitacaoCard } from "@/components/compras/SolicitacaoCard";
import { SolicitacaoKanban } from "@/components/compras/SolicitacaoKanban";
import { NovaSolicitacaoModal } from "@/components/compras/NovaSolicitacaoModal";
import { IAAdvisor } from "@/components/compras/IAAdvisor";
import { FiltrosAvancados, initialFilters, type AdvancedFilters } from "@/components/compras/FiltrosAvancados";
import { useSearchParams } from "react-router-dom";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { PageHeaderStats } from "@/components/ui/page-header";
import { IllustratedEmptyState } from "@/components/ui/illustrated-empty-state";
import { EnhancedSearch } from "@/components/ui/enhanced-search";
import { KanbanSkeleton } from "@/components/ui/contextual-skeletons";
import { useAuth } from "@/features/auth";
import { useSolicitacoes, useSolicitacoesKPIs } from "@/features/solicitacoes";
import { ehPedidoProprio } from "@/features/aprovacoes/pedidoProprio";
import { toast } from "@/lib/feedbackToast";
import { useFluxosAprovacao } from "@/features/solicitacoes/hooks/useFluxosAprovacao";
import { useEmpresaFilter } from "@/features/empresas/hooks/useEmpresaFilter";
import { EnhancedBulkActionsBar } from "@/components/compras/EnhancedBulkActionsBar";
import { type BulkItem, type BulkAction } from "@/components/compras/BulkOperationsPreview";
import { statusConfig as uiStatusConfig } from "@/lib/solicitacoesHelpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRealtimeSubscription } from "@/hooks/useRealtimeSubscription";
import { mapLegacyStatusToDb, adaptToLegacyFormat, posicoesDaMatriz, resolverEmpresaIds, indicadoresDaLista, indicadoresDoTopo, SEM_GESTOR, GESTOR_SEM_NOME } from "@/lib/solicitacoesHelpers";
import { useNomesDeGestor } from "@/features/solicitacoes/hooks/useNomesDeGestor";
import { ElitePageWrapper } from "@/components/organisms/ElitePageWrapper";
import { EliteButton } from "@/components/atoms/EliteButton";
import { EliteCardGrid } from "@/components/organisms/EliteCardGrid";
import { motion, AnimatePresence } from "framer-motion";
import { ExecutiveMetricCard } from "@/components/compras/executive/ExecutiveMetricCard";
import { DynamicApprovalMatrix } from "@/components/compras/DynamicApprovalMatrix";
import { 
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BulkPlanningConsole } from "@/components/compras/BulkPlanningConsole";
import { montarEmpresas } from "@/features/solicitacoes/pessoasDaEmpresa";
import { OnboardingTour, useOnboardingTour, solicitacoesTourSteps } from "@/components/onboarding/OnboardingTour";
import { PRIMEIRA_PAGINA, mostrarPaginador, paginaAnterior, proximaPagina, temPaginaAnterior, temProximaPagina } from '@/lib/paginacao';

// Tamanho da pagina da listagem: mantem o default do hook (useSolicitacoes),
// explicito aqui para o paginador saber quando ha uma proxima pagina.
const SOLICITACOES_PAGE_SIZE = 100;

const Solicitacoes = () => {
  const { isOpen: tourAberto, complete: concluirTour, skip: pularTour } = useOnboardingTour('solicitacoes');
  const { user, availableEmpresas } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  // Leitura da query string usada pelos deep links de notificação (`?triagem=...`).
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState("todas");
  const [tipoFilter, setTipoFilter] = useState("todos");
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>(initialFilters);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  /** Pedido sem valor estimado em correcao (abre o modal no modo "informar valor"). */
  const [corrigindoValor, setCorrigindoValor] = useState<{ id: string; valorEstimado: number | null } | null>(null);
  // Fila de triagem, lida da query string (`/solicitacoes?triagem=...`).
  const [triagemDoLink] = useSearchParams();
  const triagem = triagemDoLink.get('triagem');

  const accountDefaults = useMemo(() => ({
    searchTerm: "", statusFilter: "todas", tipoFilter: "todos",
    advancedFilters: initialFilters as AdvancedFilters,
  }), []);
  const acct = useAccountFilters("solicitacoes", accountDefaults);
  const hydratedRef = useRef(false);
  // Latest acct in a ref so E2 below doesn't re-run when the hook returns a new object literal.
  const acctRef = useRef(acct);
  acctRef.current = acct;

  useEffect(() => {
    if (acct.loading || hydratedRef.current) return;
    hydratedRef.current = true;
    setSearchTerm(acct.filters.searchTerm);
    setStatusFilter(acct.filters.statusFilter);
    setTipoFilter(acct.filters.tipoFilter);
    setAdvancedFilters(acct.filters.advancedFilters);
  }, [acct.loading, acct.filters]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    acctRef.current.patchFilters({ searchTerm, statusFilter, tipoFilter, advancedFilters });
  }, [searchTerm, statusFilter, tipoFilter, advancedFilters]);

  // `useClearFiltersFlow` ja estava importado (`:3`) e nunca era montado: a tela nao
  // tinha como limpar os filtros de uma vez, e o atalho global configuravel (evento
  // `request-clear-filters`, disparado por useKeyboardShortcuts e editado em
  // ClearFiltersShortcutEditor) nao fazia nada aqui -- so este hook escuta o evento.
  // `EnhancedSearch` guarda o texto em estado proprio e nao aceita `value`, entao a
  // limpeza remonta o campo pela `key` em vez de mexer no componente compartilhado.
  const [buscaKey, remontarBusca] = useReducer((n: number) => n + 1, 0);

  const filtrosAvancadosAtivos = useMemo(() => {
    const f = advancedFilters;
    return (
      !!f.dateRange?.from || !!f.dateRange?.to ||
      f.valorMin !== initialFilters.valorMin || f.valorMax !== initialFilters.valorMax ||
      (f.empresas?.length ?? 0) > 0 || (f.vendedores?.length ?? 0) > 0 ||
      (f.vendedoresDaVenda?.length ?? 0) > 0 ||
      (f.fornecedores?.length ?? 0) > 0 || (f.tipos?.length ?? 0) > 0 ||
      (f.prioridades?.length ?? 0) > 0 || (f.status?.length ?? 0) > 0
    );
  }, [advancedFilters]);

  const temFiltroAtivo =
    searchTerm.trim() !== "" || statusFilter !== "todas" || tipoFilter !== "todos" || filtrosAvancadosAtivos;

  const { requestClear, ConfirmDialog } = useClearFiltersFlow({
    scope: 'solicitacoes',
    screenLabel: 'Solicitacoes',
    describeActiveFilters: () => [
      { key: 'searchTerm', label: 'Busca', value: searchTerm },
      { key: 'statusFilter', label: 'Status', value: statusFilter },
      { key: 'tipoFilter', label: 'Tipo', value: tipoFilter },
      {
        key: 'advancedFilters',
        label: 'Filtros avancados',
        value: filtrosAvancadosAtivos ? 'ativos' : '',
      },
    ],
    takeSnapshot: () => ({ searchTerm, statusFilter, tipoFilter, advancedFilters }),
    applySnapshot: (snap) => {
      setSearchTerm(snap.searchTerm);
      setStatusFilter(snap.statusFilter);
      setTipoFilter(snap.tipoFilter);
      setAdvancedFilters(snap.advancedFilters);
      remontarBusca();
    },
    performClear: () => {
      setSearchTerm("");
      setStatusFilter("todas");
      setTipoFilter("todos");
      setAdvancedFilters(initialFilters);
      remontarBusca();
      return [];
    },
  });

  const { empresaIds } = useEmpresaFilter();
  // QA-102: o painel de filtro avancado coleta EMPRESAS POR NOME
  // (FiltrosAvancados.tsx:93-96 usa `montarEmpresas(availableEmpresas)`), mas
  // nada consumia `advancedFilters.empresas` -- marcar uma empresa nao mudava a
  // lista. Aqui o nome volta a ser id de tenant e entra na consulta, nao num
  // filtro local: filtrar em JS so recortaria a pagina aberta e o contador de
  // paginas passaria a mentir.
  const empresaIdsEfetivos = useMemo(
    // `availableEmpresas` pode nao ter chegado ainda (ou vir ausente de um
    // consumidor que nao preenche o contexto): `montarEmpresas` itera a lista.
    () => resolverEmpresaIds(advancedFilters.empresas ?? [], montarEmpresas(availableEmpresas ?? []), empresaIds),
    [advancedFilters.empresas, availableEmpresas, empresaIds],
  );
  // Pagina atual, 1-indexada: e o contrato dos hooks de listagem, que calculam
  // a fatia como `(page - 1) * pageSize`. Comecar em 0 fazia `page || 1` virar 1
  // e as duas primeiras paginas pediam a MESMA faixa (ver src/lib/paginacao.ts).
  const [page, setPage] = useState(PRIMEIRA_PAGINA);
  // "Meus Itens" e um recorte por solicitante, nao um status: mandar 'OWN' em
  // `status` fazia a consulta virar status=pendente.
  const apenasMeus = statusFilter === "OWN";
  const { solicitacoes, totalCount, loading, error, updateStatus, bulkArquivar, bulkUpdateStatus, refetch } = useSolicitacoes({
    search: searchTerm || undefined,
    status: statusFilter !== 'todas' && !apenasMeus ? mapLegacyStatusToDb(statusFilter) : undefined,
    solicitanteId: apenasMeus ? user?.id : undefined,
    empresaIds: empresaIdsEfetivos,
    triagem: triagem || undefined,
    page,
    pageSize: SOLICITACOES_PAGE_SIZE,
  });

  // Trocar de filtro com uma pagina adiante aberta levava a uma tela vazia: a
  // fatia pedida ao banco nao existe mais depois do recorte.
  useEffect(() => {
    setPage(PRIMEIRA_PAGINA);
  }, [searchTerm, statusFilter, tipoFilter, advancedFilters, apenasMeus, empresaIdsEfetivos]);

  const solicitantePorId = useMemo(
    () => new Map(solicitacoes.map((s) => [s.id, s.solicitante_id])),
    [solicitacoes],
  );

  // Pedidos do proprio usuario que ainda esperam decisao: so levam o aviso.
  const idsAguardandoOutro = useMemo(
    () => new Set(
      solicitacoes
        .filter((s) => (s.status === 'pendente' || s.status === 'em_cotacao') && ehPedidoProprio(s.solicitante_id, user?.id))
        .map((s) => s.id),
    ),
    [solicitacoes, user?.id],
  );

  useRealtimeSubscription({
    tables: ['solicitacoes'],
    queryKeysToInvalidate: [['solicitacoes']],
    debounceMs: 1500,
  });

  // `aprovador_id` guarda `profiles.user_id`: o nome do gestor vem por id, nao
  // por join (nao ha FK) e nao de `observacoes`.
  const nomesDeGestor = useNomesDeGestor(solicitacoes.map((s) => s.aprovador_id));
  const adaptedSolicitacoes = useMemo(
    () => solicitacoes.map((s) => adaptToLegacyFormat(s, nomesDeGestor)),
    [solicitacoes, nomesDeGestor],
  );

  // E052 (B3-452): opcoes de gestor, vendedor e fornecedor do painel de filtro
  // avancado, tiradas das solicitacoes carregadas -- sao os unicos valores que existem.
  // O gestor e filtrado pelo id do aprovador (`aprovador_id`), nao pelo nome
  // exibido: o mapa de nomes chega depois da lista, dois gestores podem ter o
  // mesmo nome e um perfil sem nome nunca casaria. O nome e' so o rotulo.
  const opcoesDoFiltroAvancado = useMemo(() => {
    const gestores = new Map<string, string>();
    const vendedores = new Map<string, string>();
    const fornecedores = new Set<string>();
    for (const s of adaptedSolicitacoes) {
      const id = (s.aprovadorId ?? '').trim();
      const nome = s.gestorNome;
      if (id && nome && nome !== SEM_GESTOR && nome !== GESTOR_SEM_NOME) {
        gestores.set(id, nome);
      }
      // Linha sem nome usa o e-mail como rotulo: nao sobrescreve um nome ja visto.
      const venda = s.vendedorDaVenda;
      if (venda && (!vendedores.has(venda.id) || venda.nome !== venda.id)) {
        vendedores.set(venda.id, venda.nome);
      }
      if (s.fornecedor) fornecedores.add(s.fornecedor);
    }
    const ordenar = (mapa: Map<string, string>) =>
      [...mapa.entries()]
        .map(([id, nome]) => ({ id, nome }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return {
      gestores: ordenar(gestores),
      vendedores: ordenar(vendedores),
      fornecedores: [...fornecedores].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    };
  }, [adaptedSolicitacoes]);

  // A busca ja' foi resolvida no servidor (titulo/numero/descricao/departamento):
    // refiltra-la aqui por `id`/`empresa`/`produto` descartava linhas legitimas —
    // procurar por numero de solicitacao devolvia zero, porque o numero nao casa
    // com id, e `produto` e' o titulo. Os demais recortes (status, tipo, prazo,
    // valor) seguem locais de proposito: `data_necessidade` e `valor_estimado`
    // estao nulos em 283 e 284 das 292 solicitacoes de producao, entao manda-los
    // ao SQL com `gte/lte` apagaria 97% da lista.
    const filteredSolicitacoes = useMemo(() => {
    // Deep link das notificações (`/solicitacoes?triagem=pedido_externo_sem_valor`):
    // leva direto à fila de triagem, que até então não tinha entrada na tela.
    const triagemDoLink = searchParams.get('triagem');
    return adaptedSolicitacoes.filter(s => {
      if (triagemDoLink && s.triagemMotivo !== triagemDoLink) return false;
      const matchesStatus = apenasMeus
        ? solicitantePorId.get(s.id) === user?.id
        : statusFilter === "todas" || s.status === statusFilter;
      const matchesTipo = tipoFilter === "todos" || s.tipo === tipoFilter;

      // Compara dia com dia (AAAA-MM-DD). Sem prazo, `prazoEntrega` e a criacao, que tem hora: vale o dia local dela.
      const dia = formatDateBR(s.prazoEntrega, 'yyyy-MM-dd', '');
      const matchesDateFrom = !advancedFilters.dateRange.from || dia >= advancedFilters.dateRange.from;
      const matchesDateTo = !advancedFilters.dateRange.to || dia <= advancedFilters.dateRange.to;

      const solicitacaoValor = s.valorTotal || 0;
      const matchesValorMin = solicitacaoValor >= advancedFilters.valorMin;
      const matchesValorMax = solicitacaoValor <= advancedFilters.valorMax || advancedFilters.valorMax === 100000;

      // QA-102: `tipos`, `status` e `prioridades` tambem eram coletados e
      // ignorados. Ficam locais porque os tres sao recortes sobre a pagina ja
      // carregada (o tipo e o status exibidos sao a forma legada, convertida no
      // adaptador) -- diferente de empresa, que vai ao SQL.
      // `?? []` em todos: `useAccountFilters` hidrata estes filtros de um JSON
      // gravado no banco, e um registro salvo antes de o campo existir vem sem a
      // chave -- ler `.length` dele derrubava a pagina inteira.
      const tiposAvancado = advancedFilters.tipos ?? [];
      const statusAvancado = advancedFilters.status ?? [];
      const prioridadesAvancado = advancedFilters.prioridades ?? [];
      const matchesTiposAvancado = tiposAvancado.length === 0 || tiposAvancado.includes(s.tipo);
      const matchesStatusAvancado = statusAvancado.length === 0 || statusAvancado.includes(s.status);
      const matchesPrioridade =
        prioridadesAvancado.length === 0 ||
        (s.prioridade !== null && prioridadesAvancado.includes(s.prioridade));

        // E052: gestor e fornecedor tambem eram coletados no contrato sem
        // campo na interface -- agora tem campo e filtram de verdade.
        const gestoresAvancado = advancedFilters.vendedores ?? [];
        const vendedoresAvancado = advancedFilters.vendedoresDaVenda ?? [];
        const fornecedoresAvancado = advancedFilters.fornecedores ?? [];
        // Compara pelo id de quem responde (`aprovadorId`), nao pelo nome: dois
        // gestores podem ter o mesmo nome e um perfil sem nome nunca casaria.
        const matchesGestor =
          gestoresAvancado.length === 0 ||
          (!!s.aprovadorId && gestoresAvancado.includes(s.aprovadorId));
        const matchesVendedor =
          vendedoresAvancado.length === 0 ||
          (!!s.vendedorDaVenda && vendedoresAvancado.includes(s.vendedorDaVenda.id));
        const matchesFornecedor = fornecedoresAvancado.length === 0 || (!!s.fornecedor && fornecedoresAvancado.includes(s.fornecedor));

        return matchesStatus && matchesTipo && matchesDateFrom && matchesDateTo && matchesValorMin && matchesValorMax
          && matchesTiposAvancado && matchesStatusAvancado && matchesPrioridade
          && matchesGestor && matchesVendedor && matchesFornecedor;
    });
    }, [adaptedSolicitacoes, statusFilter, tipoFilter, advancedFilters, apenasMeus, solicitantePorId, user?.id, searchParams]);

  // A triagem e recortada no banco (useSolicitacoes `triagem`): refiltrar aqui
  // pelo valor da URL apenas repetiria a condicao sobre a mesma pagina.

  const pontosMatriz = useMemo(
    () => posicoesDaMatriz(filteredSolicitacoes.slice(0, 15)),
    [filteredSolicitacoes],
  );

  const idsVisiveis = useMemo(() => filteredSolicitacoes.map((s) => s.id), [filteredSolicitacoes]);
  const {
    fluxos: fluxosAprovacao,
    historicos: historicosAprovacao,
    loading: fluxosLoading,
    erro: fluxosErro,
  } = useFluxosAprovacao(idsVisiveis);

  // QA J1-24: a regra de escopo vive em `indicadoresDaLista` (solicitacoesHelpers),
  // com teste proprio -- a tela so a consome.
  // E051: o numero do topo vem do banco (perdido na #1449, que partiu de antes da #1440).
  const { kpis, loading: kpisCarregando } = useSolicitacoesKPIs();
  const stats = useMemo(
    () => indicadoresDoTopo(indicadoresDaLista(filteredSolicitacoes, totalCount), kpis, kpisCarregando),
    [filteredSolicitacoes, totalCount, kpis, kpisCarregando],
  );
  const escopoDaPagina = stats.escopoDaPagina;

  const handleStatusChange = useCallback(async (id: string, newLegacyStatus: string) => {
    const dbStatus = mapLegacyStatusToDb(newLegacyStatus);
    return updateStatus(id, dbStatus);
  }, [updateStatus]);

  const handleSelectChange = useCallback((id: string, selected: boolean) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (selected) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedIds(new Set(filteredSolicitacoes.map(s => s.id)));
  }, [filteredSolicitacoes]);

  const handleDeselectAll = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  /** Aprovar e rejeitar em lote deixam de fora o que o proprio usuario criou. */
  const executarStatusEmLote = useCallback(async (ids: string[], status: Parameters<typeof bulkUpdateStatus>[1]) => {
    if (status !== 'aprovada' && status !== 'rejeitada') return bulkUpdateStatus(ids, status);
    const alheias = ids.filter((id) => !ehPedidoProprio(solicitantePorId.get(id), user?.id));
    const proprias = ids.length - alheias.length;
    if (proprias > 0) {
      toast.warning(`${proprias} solicitação(ões) criada(s) por você ficaram de fora: outro administrador ou coordenador precisa decidir.`);
    }
    return alheias.length > 0 && bulkUpdateStatus(alheias, status);
  }, [bulkUpdateStatus, solicitantePorId, user?.id]);

  const handleBulkExecute = useCallback(async (action: BulkAction, itemIds: string[], options?: Record<string, unknown>) => {
    // Etapa E181: arquivar em vez de apagar. A solicitacao e a origem de toda
    // compra; apagada, o pedido emitido fica sem rastro de quem pediu e aprovou.
    if (action.id === 'archive') {
      return await bulkArquivar(itemIds);
    }
    const targetStatusOption = options?.['targetStatus'] as string | undefined;
    if (action.id === 'change-status' && targetStatusOption) {
      const dbStatus = mapLegacyStatusToDb(targetStatusOption);
      return await executarStatusEmLote(itemIds, dbStatus);
    }
    if (action.targetStatus) {
      const dbStatus = mapLegacyStatusToDb(action.targetStatus);
      return await executarStatusEmLote(itemIds, dbStatus);
    }
    return false;
  }, [bulkArquivar, executarStatusEmLote]);

  const bulkSelectedItems = useMemo((): BulkItem[] => {
    return filteredSolicitacoes
      .filter(s => selectedIds.has(s.id))
      .map(s => ({
        id: s.id,
        title: s.produto,
        subtitle: s.empresa,
        status: s.status,
        value: s.valorTotal,
      }));
  }, [filteredSolicitacoes, selectedIds]);

  const bulkStatusOptions = useMemo(() => {
    return Object.entries(uiStatusConfig).map(([value, config]) => ({
      value,
      label: config.label,
      color: config.color,
    }));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <KanbanSkeleton columns={6} />
      </div>
    );
  }

  // Falha de carga (RLS, rede, RPC) nao e lista vazia: sem isso a tela mostrava
  // "Nenhum registro encontrado" e o usuario concluia que nao havia nada.
  if (error) {
    return (
      <ModuleErrorBoundary module="solicitacoes">
        <ElitePageWrapper>
          <Card className="p-10 border-rose-500/20 bg-rose-500/5 rounded-[2.5rem]">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className="w-14 h-14 bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-3">
                <h2 className="text-2xl font-black text-white tracking-tight uppercase">Não foi possível carregar as solicitações</h2>
                <p className="text-sm text-zinc-400">
                  A lista vazia não significa que não há solicitações: a consulta falhou. Nenhum registro foi alterado.
                </p>
                <p className="text-xs font-mono text-rose-300 bg-rose-500/10 rounded-xl p-3 break-all">{error}</p>
                <Button variant="outline" className="gap-2" onClick={() => { void refetch(); }}>
                  <RefreshCw className="w-4 h-4" /> Tentar de novo
                </Button>
              </div>
            </div>
          </Card>
        </ElitePageWrapper>
      </ModuleErrorBoundary>
    );
  }

  return (
    <ModuleErrorBoundary module="solicitacoes">
      <ElitePageWrapper>
        <div className="space-y-10 pb-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8" data-tour="solicitacoes-header">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-violet-500/10 rounded-[2rem] flex items-center justify-center text-violet-400 shadow-inner">
                <ClipboardList className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-4xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Fluxo de Compras</h1>
                <div className="flex items-center gap-3 mt-3">
                   <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-violet-500/30 text-violet-300 px-3 py-1">{totalCount > filteredSolicitacoes.length ? `${filteredSolicitacoes.length} de ${totalCount}` : filteredSolicitacoes.length} Registros Ativos</Badge>
                   <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest opacity-50">• Ciclo Total de Suprimentos</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="bg-white/[0.03] p-1 rounded-2xl border border-white/5 flex">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-xl px-5 font-black text-[10px] uppercase tracking-widest h-11 gap-2 text-zinc-400 hover:text-white"
                    >
                      <span className="inline-flex items-center gap-2">
                        <GitBranch className="w-4 h-4" /> REGRAS
                      </span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="sm:max-w-4xl bg-[#0a0a0f] border-white/10 overflow-y-auto">
                    <SheetHeader className="mb-6">
                      <SheetTitle className="text-2xl font-black text-white uppercase tracking-tight">Matriz de Aprovação</SheetTitle>
                      <SheetDescription className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest">
                        Configure as regras e delegações para o fluxo de aprovação
                      </SheetDescription>
                    </SheetHeader>
                    <DynamicApprovalMatrix />
                  </SheetContent>
                </Sheet>

                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setViewMode('kanban')}
                  className={cn(
                    "rounded-xl px-5 font-black text-[10px] uppercase tracking-widest h-11 gap-2",
                    viewMode === 'kanban' ? "bg-violet-500 text-white" : "text-zinc-400 hover:text-white"
                  )}
                >
                  <LayoutGrid className="w-4 h-4" /> KANBAN
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setViewMode('list')}
                  className={cn(
                    "rounded-xl px-5 font-black text-[10px] uppercase tracking-widest h-11 gap-2",
                    viewMode === 'list' ? "bg-violet-500 text-white" : "text-zinc-400 hover:text-white"
                  )}
                >
                  <List className="w-4 h-4" /> LIST
                </Button>
              </div>
              <NovaSolicitacaoModal onSuccess={refetch} solicitacaoParaCorrigir={corrigindoValor} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-tour="solicitacoes-stats">
            <ExecutiveMetricCard
              title="Total de Solicitações"
              value={stats.total}
              icon={Package}
              delay={0}
            />
            <ExecutiveMetricCard
              title="Aguardando Cotação"
              value={stats.pending}
              icon={BarChart3}
              delay={1}
              subtitle={escopoDaPagina}
              urgent={stats.pending > 5 ? stats.pending : 0}
            />
            <ExecutiveMetricCard
              title="Volume Estimado"
              value={stats.value}
              icon={TrendingUp}
              format="currency"
              delay={2}
              subtitle={escopoDaPagina}
            />
          </div>

          <IAAdvisor stats={stats} onVerPendentes={() => setStatusFilter("AGUARDANDO_COTACAO")} />

          <BulkPlanningConsole />

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/[0.02] p-8 rounded-[2.5rem] border border-white/5 backdrop-blur-2xl shadow-2xl"
            data-tour="solicitacoes-busca"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div className="md:col-span-2">
                <span className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Busca Inteligente Global</span>
                <EnhancedSearch
                  key={buscaKey}
                  placeholder="ID, item ou nome da empresa..."
                  onSearch={(q) => setSearchTerm(q)}
                  className="bg-white/[0.03] border-white/10 h-12 rounded-xl text-white font-bold"
                />
              </div>
              <div>
                <Label htmlFor="campo-solicitacoes-filtro-de-status" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Filtro de Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="campo-solicitacoes-filtro-de-status" className="bg-white/[0.03] h-12 border-white/10 rounded-xl text-zinc-200 font-bold">
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-violet-400" />
                      <SelectValue placeholder="Todos os Status" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="bg-[#0a0a0f] border-white/10 backdrop-blur-3xl rounded-2xl">
                    <SelectItem value="todas" className="text-xs font-bold py-2.5">Todas as Solicitações</SelectItem>
                    <SelectItem value="AGUARDANDO_COTACAO" className="text-xs font-bold py-2.5">Pendentes</SelectItem>
                    <SelectItem value="EM_COTACAO" className="text-xs font-bold py-2.5">Em Cotação</SelectItem>
                    <SelectItem value="FORNECEDOR_SELECIONADO" className="text-xs font-bold py-2.5">Aprovadas</SelectItem>
                    <SelectItem value="OWN" className="text-xs font-bold py-2.5 text-violet-400">Minhas Solicitações</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end gap-3">
                 <Button 
                   variant="outline" 
                   onClick={() => setStatusFilter("OWN")}
                   className={cn(
                     "h-12 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 transition-all",
                     statusFilter === "OWN" ? "bg-violet-500 text-white border-none" : "bg-white/[0.03] border-white/10 text-zinc-400"
                   )}
                 >
                   Meus Itens
                 </Button>
                 <FiltrosAvancados
                   filters={advancedFilters}
                   onFiltersChange={setAdvancedFilters}
                   // E052: `onApply` vazio fazia "Aplicar" nao resetar a pagina --
                   // com a pagina 3 aberta, o recorte novo abria numa fatia vazia.
                   onApply={() => setPage(PRIMEIRA_PAGINA)}
                   gestoresDisponiveis={opcoesDoFiltroAvancado.gestores}
                   vendedoresDisponiveis={opcoesDoFiltroAvancado.vendedores}
                   fornecedoresDisponiveis={opcoesDoFiltroAvancado.fornecedores}
                 />
                 <SavedFiltersMenu
                   entityType="solicitacoes"
                   className="h-12 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest bg-white/[0.03] border-white/10 text-zinc-400"
                   takeSnapshot={() => ({ searchTerm, statusFilter, tipoFilter, advancedFilters })}
                   applySnapshot={(snap) => {
                     setSearchTerm(typeof snap.searchTerm === "string" ? snap.searchTerm : "");
                     setStatusFilter(typeof snap.statusFilter === "string" ? snap.statusFilter : "todas");
                     setTipoFilter(typeof snap.tipoFilter === "string" ? snap.tipoFilter : "todos");
                     setAdvancedFilters((snap.advancedFilters as AdvancedFilters | undefined) ?? initialFilters);
                     remontarBusca();
                   }}
                   aplicarPadraoAoAbrir={!acct.loading && !temFiltroAtivo}
                 />
                 {temFiltroAtivo && (
                   <Button
                     variant="ghost"
                     onClick={requestClear}
                     data-testid="solicitacoes-limpar-filtros"
                     className="h-12 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest text-zinc-400 hover:text-white hover:bg-white/5"
                   >
                     Limpar filtros
                   </Button>
                 )}
              </div>
            </div>
          </motion.div>

          <AnimatePresence mode="sync">
            {viewMode === 'kanban' ? (
              <motion.div
                key="kanban"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                data-tour="solicitacoes-kanban"
              >
                <SolicitacaoKanban 
                  solicitacoes={filteredSolicitacoes} 
                  onStatusChange={handleStatusChange} 
                  idsAguardandoOutro={idsAguardandoOutro}
                  selectable
                  selectedIds={selectedIds}
                  onSelectChange={handleSelectChange}
                />
              </motion.div>
            ) : (
              <motion.div
                key="list"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                {/* Step 9: Strategic Priority Matrix Visualization */}
                <Card className="p-8 bg-white/[0.02] border-white/5 rounded-[2.5rem] overflow-hidden relative">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-widest">Matriz de Prioridade Neural</h4>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">Crítico vs Impacto Financeiro</p>
                    </div>
                    <Badge className="bg-violet-500/10 text-violet-400 border-none font-black text-[10px]">IA Analysis</Badge>
                  </div>
                  <div className="h-64 w-full border-l-2 border-b-2 border-white/5 relative bg-gradient-to-tr from-rose-500/5 via-transparent to-emerald-500/5">
                    <div className="absolute left-[-40px] top-1/2 -translate-y-1/2 -rotate-90 text-[8px] font-black uppercase text-zinc-600 tracking-widest">URGÊNCIA NEURAL</div>
                    <div className="absolute bottom-[-25px] left-1/2 -translate-x-1/2 text-[8px] font-black uppercase text-zinc-600 tracking-widest">IMPACTO FINANCEIRO</div>
                    
                    {/* Simplified Scatter Plot Dots */}
                    {pontosMatriz.map((ponto, i) => (
                      <motion.div
                        key={ponto.id}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: i * 0.1 }}
                        className="absolute w-3 h-3 rounded-full bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.5)] cursor-pointer hover:scale-150 transition-transform"
                        title={`${ponto.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} - ${ponto.diasRestantes === null ? 'sem prazo definido' : `${ponto.diasRestantes} dia(s) ate a data necessaria`}`}
                        style={{ left: `${ponto.esquerda}%`, bottom: `${ponto.base}%` }}
                      />
                    ))}
                  </div>
                </Card>

                <EliteCardGrid columns={1}>
                  {filteredSolicitacoes.length > 0 ? (
                    filteredSolicitacoes.map(s => (
                      <SolicitacaoCard 
                        key={s.id} 
                        solicitacao={s} 
                        valorEstimadoAusente={s.triagemMotivo === 'pedido_externo_sem_valor'}
                        onInformarValor={() => setCorrigindoValor({ id: s.id, valorEstimado: s.valorTotal ?? null })}
                        selectable
                        selected={selectedIds.has(s.id)}
                        onSelectChange={(selected) => handleSelectChange(s.id, selected)}
                        onApprove={ehPedidoProprio(solicitantePorId.get(s.id), user?.id) ? undefined : () => { void updateStatus(s.id, 'aprovada'); }}
                        onReject={ehPedidoProprio(solicitantePorId.get(s.id), user?.id) ? undefined : () => { void updateStatus(s.id, 'rejeitada'); }}
                        aguardaOutroAprovador={idsAguardandoOutro.has(s.id)}
                        fluxo={fluxosAprovacao[s.id] ?? null}
                        fluxoLoading={fluxosLoading}
                        fluxoErro={fluxosErro}
                        historicoAprovacao={historicosAprovacao[s.id] ?? []}
                      />
                    ))
                  ) : (
                    <IllustratedEmptyState type="orders" title="Nenhum registro encontrado" description="Ajuste seus filtros para refinar os resultados." />
                  )}
                </EliteCardGrid>

                {mostrarPaginador(page, SOLICITACOES_PAGE_SIZE, totalCount) && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">
                      Mostrando {filteredSolicitacoes.length} de {totalCount} solicitações
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={!temPaginaAnterior(page)} onClick={() => setPage(paginaAnterior)}>
                        Anterior
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!temProximaPagina(page, SOLICITACOES_PAGE_SIZE, totalCount)}
                        onClick={() => setPage((p) => proximaPagina(p, SOLICITACOES_PAGE_SIZE, totalCount))}
                      >
                        Próxima
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
            <EnhancedBulkActionsBar
              entityType="solicitacoes"
              selectedItems={bulkSelectedItems}
              totalCount={filteredSolicitacoes.length}
              onSelectAll={handleSelectAll}
              onDeselectAll={handleDeselectAll}
              onExecute={handleBulkExecute}
              isAllSelected={selectedIds.size === filteredSolicitacoes.length && filteredSolicitacoes.length > 0}
              statusOptions={bulkStatusOptions}
            />
          </AnimatePresence>
          <OnboardingTour
            steps={solicitacoesTourSteps}
            isOpen={tourAberto}
            onComplete={concluirTour}
            onSkip={pularTour}
          />
        </div>
      </ElitePageWrapper>

      {ConfirmDialog}
    </ModuleErrorBoundary>
  );
};

export default Solicitacoes;
