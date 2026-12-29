import { useState, useMemo, useCallback, useEffect } from "react";
import { cn, formatCurrency } from "@/lib/utils";
import { formatDateBR } from "@/lib/dateUtils";
import {
  FileText, Search, Download, Building2, Calendar, Clock,
  CheckCircle2, Truck, Package, X, ArrowUpDown, ChevronDown, RefreshCw, Trash2, BarChart3,
  Filter, MoreHorizontal, Copy, List, Zap, Activity, AlertTriangle, type LucideIcon
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TableSkeleton, KPICardSkeleton } from "@/components/ui/contextual-skeletons";
import { IllustratedEmptyState } from "@/components/ui/illustrated-empty-state";
import { PedidoMobileCard } from "@/components/pedidos/PedidoMobileCard";
import { PedidosKPIs } from "@/pages/pedidos/PedidosKPIs";
import { PedidoDetailsDialog } from "@/pages/pedidos/PedidoDetailsDialog";
import { EnhancedBulkActionsBar, defaultBulkActions } from "@/components/compras/EnhancedBulkActionsBar";
import { type BulkItem, type BulkAction } from "@/components/compras/BulkOperationsPreview";
import { toast } from "@/lib/feedbackToast";
import { saudeDoPrazo } from "@/pages/pedidos/pedidosHelpers";
import { selecaoTemExclusaoBloqueada } from "@/features/pedidos/exclusaoPedido";
import { format } from "date-fns/format";
import { usePedidos, usePedidosKPIs, type Pedido } from "@/features/pedidos";
import { useSearchParams, useNavigate } from "react-router-dom";
import { idsDoMesmoCaminho } from "@/features/layout/destinoNotificacao";
import { useEmpresaFilter } from "@/features/empresas/hooks/useEmpresaFilter";
import { useFornecedores } from "@/hooks/useFornecedores";
import { useIsMobile } from "@/hooks/use-mobile";
import { exportToCSV, pedidoColumns } from "@/lib/exportData";
import { ElitePageWrapper } from "@/components/organisms/ElitePageWrapper";
import { EliteButton } from "@/components/atoms/EliteButton";
import { OnboardingTour, useOnboardingTour, pedidosTourSteps } from "@/components/onboarding/OnboardingTour";
import { motion, AnimatePresence } from "framer-motion";
import { PRIMEIRA_PAGINA, mostrarPaginador, paginaAnterior, proximaPagina, temPaginaAnterior, temProximaPagina } from '@/lib/paginacao';

const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  pendente: { label: 'PENDENTE', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: Clock },
  aprovado: { label: 'APROVADO', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: CheckCircle2 },
  enviado: { label: 'ENVIADO', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: FileText },
  em_transito: { label: 'EM TRÂNSITO', color: 'bg-violet-500/10 text-violet-400 border-violet-500/20', icon: Truck },
  entregue: { label: 'ENTREGUE', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: CheckCircle2 },
  parcial: { label: 'ENTREGA PARCIAL', color: 'bg-orange-500/10 text-orange-400 border-orange-500/20', icon: AlertTriangle },
  cancelado: { label: 'CANCELADO', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: X },
};

// Tamanho da pagina da listagem: mantem o default do hook (usePedidos),
// explicito aqui para o paginador saber quando ha uma proxima pagina.
const PEDIDOS_PAGE_SIZE = 50;

const Pedidos = () => {
  const { isOpen: tourAberto, complete: concluirTour, skip: pularTour } = useOnboardingTour('pedidos');
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fornecedorFilter, setFornecedorFilter] = useState("all");
  const [sortField, setSortField] = useState<'data_emissao' | 'valor_total' | 'data_previsao'>('data_emissao');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [selectedPedido, setSelectedPedido] = useState<Pedido | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Deep link das notificações (`/pedidos?id=<uuid>`): 90 das 253 notificações de
  // produção apontam para um pedido específico. O filtro no banco evita que o
  // pedido deixe de aparecer por estar fora da primeira página.
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  // Ao voltar de outra tela o navegador restaura o estado do centro de notificacoes,
  // e `action_url` dos pedidos pode vir absoluta (`https://host/pedidos?id=`). Sem
  // `idsDoMesmoCaminho` o `get('id')` de uma URL absoluta devolvia o id errado e o
  // deep link abria o pedido de outra notificacao. O helper so aceita o caminho da
  // propria tela, no host do app, e descarta host externo.
  const idsDoLink = useMemo(
    () => idsDoMesmoCaminho(
      [`${window.location.pathname}${window.location.search}`],
      '/pedidos',
      { hostDoApp: window.location.host },
    ),
    [searchParams],
  );
  const pedidoIdDoLink = idsDoLink?.[0] ?? null;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // Pagina atual, 1-indexada: e o contrato dos hooks de listagem, que calculam
  // a fatia como `(page - 1) * pageSize`. Comecar em 0 fazia `page || 1` virar 1
  // e as duas primeiras paginas pediam a MESMA faixa (ver src/lib/paginacao.ts).
  const [page, setPage] = useState(PRIMEIRA_PAGINA);

  const isMobile = useIsMobile();
  const { empresaIds } = useEmpresaFilter();
  // Status e fornecedor vao ao servidor: filtrados em JS eles so' recortavam a
    // pagina ja' baixada, entao escolher "Entregue" com 3 paginas mostrava apenas
    // os entregues que coubessem na pagina atual. `search` segue local porque o
    // termo tambem casa com a razao social do fornecedor, que o `.or` do hook nao
    // consulta (so' `numero`).
    const { pedidos, totalCount, loading, error, refetch, bulkUpdateStatus, bulkDelete } = usePedidos({
    empresaIds,
    page,
    pageSize: PEDIDOS_PAGE_SIZE,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      fornecedor_id: fornecedorFilter !== 'all' ? fornecedorFilter : undefined,
      ids: pedidoIdDoLink ? [pedidoIdDoLink] : undefined,
  });

  // Trocar de filtro com uma pagina adiante aberta levava a uma tela vazia: a
  // fatia pedida ao banco nao existe mais depois do recorte.
  useEffect(() => {
    setPage(PRIMEIRA_PAGINA);
  }, [search, statusFilter, fornecedorFilter, empresaIds, pedidoIdDoLink]);
  const { kpis } = usePedidosKPIs();
  const { fornecedores } = useFornecedores();

  const bulkItems = useMemo((): BulkItem[] => {
    return pedidos
      .filter(p => selectedIds.includes(p.id))
      .map(p => ({
        id: p.id,
        title: p.numero,
        subtitle: p.fornecedor?.razao_social || 'REDACTED',
        status: p.status,
        value: p.valor_total
      }));
  }, [pedidos, selectedIds]);

  const acoesPedido = useMemo(() => {
    const acoes = defaultBulkActions.pedidos ?? [];
    return selecaoTemExclusaoBloqueada(bulkItems) ? acoes.filter(a => a.id !== 'delete') : acoes;
  }, [bulkItems]);

  const handleBulkExecute = async (action: BulkAction, itemIds: string[], options?: Record<string, unknown>) => {
    if (action.id === 'change-status' || action.targetStatus) {
      const targetStatus = (options?.['targetStatus'] as Pedido['status']) || action.targetStatus as Pedido['status'];
      if (targetStatus) {
        const motivo = options?.['motivoCancelamento'] as string | undefined;
        const success = await bulkUpdateStatus(itemIds, targetStatus, motivo);
        if (success) setSelectedIds([]);
        return success;
      }
    }
    if (action.id === 'delete') {
      const success = await bulkDelete(itemIds);
      if (success) setSelectedIds([]);
      return success;
    }
    return false;
  };

  const filteredPedidos = useMemo(() => {
    const result = pedidos.filter(pedido => {
      const matchSearch = pedido.numero.toLowerCase().includes(search.toLowerCase()) ||
        (pedido.fornecedor?.razao_social?.toLowerCase().includes(search.toLowerCase()) ?? false);
      const matchStatus = statusFilter === 'all' || pedido.status === statusFilter;
      const matchFornecedor = fornecedorFilter === 'all' || pedido.fornecedor_id === fornecedorFilter;
      // O pedido aberto por notificação não pode desaparecer por causa de um filtro
      // que ficou gravado na URL anterior.
      if (pedido.id === pedidoIdDoLink) return true;
      return matchSearch && matchStatus && matchFornecedor;
    });
    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'data_emissao') comparison = new Date(a.data_emissao).getTime() - new Date(b.data_emissao).getTime();
      else if (sortField === 'valor_total') comparison = a.valor_total - b.valor_total;
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return result;
  }, [pedidos, search, statusFilter, fornecedorFilter, sortField, sortDirection, pedidoIdDoLink]);

  const handleSelectAll = useCallback(() => {
    setSelectedIds(selectedIds.length === filteredPedidos.length ? [] : filteredPedidos.map(p => p.id));
  }, [selectedIds.length, filteredPedidos]);

  // A lista vazia tinha corpo de tabela sem nenhuma linha: nada dizia ao usuario se
  // o recorte nao casou ou se nao ha pedido nenhum. `IllustratedEmptyState` ja estava
  // importado e nunca era montado.
  const temFiltroAtivo = search.trim() !== "" || statusFilter !== "all" || fornecedorFilter !== "all";

  const limparFiltrosPedidos = useCallback(() => {
    setSearch("");
    setStatusFilter("all");
    setFornecedorFilter("all");
    setPage(PRIMEIRA_PAGINA);
  }, []);

  const handleSelectOne = useCallback((id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  }, []);

  // Clicar no campo que ja ordena inverte a direcao; em outro campo, comeca decrescente.
  const alternarOrdenacao = useCallback((campo: 'data_emissao' | 'valor_total') => {
    if (campo === sortField) {
      setSortDirection(direcao => (direcao === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(campo);
    setSortDirection('desc');
  }, [sortField]);

  const indicadorOrdenacao = (campo: 'data_emissao' | 'valor_total') => (
    <ChevronDown className={cn('w-3 h-3 transition-transform', sortField === campo ? 'opacity-100' : 'opacity-30', sortField === campo && sortDirection === 'asc' && 'rotate-180')} />
  );

  const handleViewDetails = (pedido: Pedido) => { setSelectedPedido(pedido); setDetailsOpen(true); };

  // Abre o detalhe do pedido do deep link assim que ele chega, e limpa o `id` da
  // URL quando o diálogo fecha — sem isso o pedido reabriria a cada remontagem.
  const pedidoDoLink = useMemo(
    () => (pedidoIdDoLink ? pedidos.find(p => p.id === pedidoIdDoLink) ?? null : null),
    [pedidoIdDoLink, pedidos],
  );
  useEffect(() => {
    if (!pedidoDoLink) return;
    setSelectedPedido(pedidoDoLink);
    setDetailsOpen(true);
  }, [pedidoDoLink]);
  const fecharDetalhes = (aberto: boolean) => {
    setDetailsOpen(aberto);
    if (!aberto && pedidoIdDoLink) {
      const proximos = new URLSearchParams(searchParams);
      proximos.delete('id');
      setSearchParams(proximos, { replace: true });
    }
  };

  const handleExportPDF = () => {
    if (filteredPedidos.length === 0) {
      toast.info("Nenhum pedido para exportar.");
      return;
    }
    const exportData = filteredPedidos.map(p => ({
      numero: p.numero, status: statusConfig[p.status]?.label || p.status,
      fornecedor: p.fornecedor?.razao_social || '', valor_total: p.valor_total,
      data_emissao: p.data_emissao, data_previsao: p.data_previsao, data_entrega: p.data_entrega,
      condicao_pagamento: p.condicao_pagamento, observacoes: p.observacoes,
    }));
    // Sem a lista de colunas o CSV saia so com linhas em branco e o toast anunciava sucesso (QA 104).
    exportToCSV(exportData, pedidoColumns, 'pedidos');
    toast.success(`${exportData.length} pedido(s) exportado(s)`);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <KPICardSkeleton />
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }

  // Falha de carga (RLS, rede, RPC) nao e lista vazia: sem isso a tela mostrava
  // "Nenhum pedido" e o usuario concluia que nao havia nada.
  if (error) {
    return (
      <ModuleErrorBoundary module="pedidos">
        <ElitePageWrapper>
          <Card className="p-10 border-rose-500/20 bg-rose-500/5 rounded-[2.5rem]">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className="w-14 h-14 bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-3">
                <h2 className="text-2xl font-black text-white tracking-tight uppercase">Não foi possível carregar os pedidos</h2>
                <p className="text-sm text-zinc-400">
                  A lista vazia não significa que não há pedidos: a consulta falhou. Nenhum registro foi alterado.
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
    <ModuleErrorBoundary module="pedidos">
      <ElitePageWrapper>
        <div className="space-y-10 pb-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8" data-tour="pedidos-header">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-violet-500/10 rounded-[2rem] flex items-center justify-center text-violet-400 shadow-inner border border-violet-500/10 relative group">
                <FileText className="w-8 h-8" />
                <motion.div 
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute -top-1 -right-1 w-5 h-5 bg-fuchsia-500 rounded-full flex items-center justify-center border-2 border-[#0a0a0f]"
                >
                  <Zap className="w-3 h-3 text-white" />
                </motion.div>
              </div>
              <div>
                <h1 className="text-4xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Central de Pedidos</h1>
                <div className="flex items-center gap-3 mt-3">
                   <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-violet-500/30 text-violet-300 px-3 py-1">{totalCount > filteredPedidos.length ? `${filteredPedidos.length} de ${totalCount}` : filteredPedidos.length} Pedidos Ativos</Badge>
                   <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-fuchsia-500/30 text-fuchsia-300 px-3 py-1 flex gap-2">
                     <Activity className="w-3 h-3" /> {kpis.pendentes} Aguardando Aprovação
                   </Badge>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <EliteButton variant="outline" size="sm" onClick={() => refetch()} className="h-11 px-5 rounded-xl border-white/10 hover:bg-white/5 font-black text-[10px] tracking-widest uppercase text-zinc-400">
                <RefreshCw className="w-4 h-4 mr-2" /> ATUALIZAR
              </EliteButton>
              <EliteButton variant="default" size="sm" onClick={handleExportPDF} className="h-11 px-8 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none shadow-lg shadow-violet-500/20 font-black text-[10px] tracking-widest uppercase">
                <Download className="w-4 h-4 mr-2" /> EXPORTAR DADOS
              </EliteButton>
            </div>
          </div>

          <PedidosKPIs kpis={kpis} />

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/[0.02] p-8 rounded-[2.5rem] border border-white/5 backdrop-blur-2xl shadow-2xl"
            data-tour="pedidos-filtros"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div className="md:col-span-2 relative group">
                <Label htmlFor="pedidos-busca" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Busca Global</Label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-violet-400 transition-colors" />
                  <Input 
                    id="pedidos-busca"
                    placeholder="Buscar por ID ou fornecedor..." 
                    value={search} 
                    onChange={(e) => setSearch(e.target.value)} 
                    className="pl-12 bg-white/[0.03] border-white/10 h-12 rounded-xl focus:bg-white/[0.05] transition-all text-white font-bold" 
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="pedidos-status" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Status do Pedido</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="pedidos-status" className="bg-white/[0.03] h-12 border-white/10 rounded-xl text-zinc-200 font-bold">
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-violet-400" />
                      <SelectValue placeholder="Todos os Status" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="bg-[#0a0a0f] border-white/10 backdrop-blur-3xl rounded-2xl">
                    <SelectItem value="all" className="text-xs font-bold py-2.5">Todos os Pedidos</SelectItem>
                    {Object.entries(statusConfig).map(([key, config]) => (
                      <SelectItem key={key} value={key} className="text-xs font-bold py-2.5">{config.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="pedidos-fornecedor" className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] ml-1 mb-2 block">Entidade Fornecedora</Label>
                <Select value={fornecedorFilter} onValueChange={setFornecedorFilter}>
                  <SelectTrigger id="pedidos-fornecedor" className="bg-white/[0.03] h-12 border-white/10 rounded-xl text-zinc-200 font-bold">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-violet-400" />
                      <SelectValue placeholder="Todos os Fornecedores" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="bg-[#0a0a0f] border-white/10 backdrop-blur-3xl rounded-2xl">
                    <SelectItem value="all" className="text-xs font-bold py-2.5">Todos os Fornecedores</SelectItem>
                    {fornecedores.map(f => (
                      <SelectItem key={f.id} value={f.id} className="text-xs font-bold py-2.5">{f.razao_social}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </motion.div>

          <Card className="rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-3xl overflow-hidden shadow-2xl" data-tour="pedidos-tabela">
            <CardContent className="p-0">
              {filteredPedidos.length === 0 ? (
                <div className="p-6" data-testid="pedidos-vazio">
                  <IllustratedEmptyState
                    type="orders"
                    title={temFiltroAtivo ? "Nenhum pedido neste recorte" : "Nenhum pedido em andamento"}
                    description={
                      temFiltroAtivo
                        ? "Nenhum pedido corresponde a busca e aos filtros aplicados. Limpe os filtros para ver a lista completa."
                        : "Seus pedidos aparecerao aqui depois que uma cotacao for aprovada e o pedido for gerado."
                    }
                    action={
                      temFiltroAtivo
                        ? { label: "Limpar filtros", onClick: limparFiltrosPedidos, variant: "outline" }
                        : { label: "Ver cotacoes", onClick: () => navigate("/cotacao") }
                    }
                  />
                </div>
              ) : isMobile ? (
                <div className="p-5 space-y-5">
                  {filteredPedidos.map((pedido) => (
                    <PedidoMobileCard key={pedido.id} pedido={pedido} onView={handleViewDetails} />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-white/[0.02]">
                    <TableRow className="hover:bg-transparent border-white/5">
                      <TableHead className="w-14 pl-6"><Checkbox checked={selectedIds.length === filteredPedidos.length} onCheckedChange={handleSelectAll} className="border-white/20" /></TableHead>
                      <TableHead aria-sort={sortField === 'data_emissao' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 py-6">
                        <button type="button" onClick={() => alternarOrdenacao('data_emissao')} className="inline-flex items-center gap-2 uppercase tracking-[0.2em] font-black hover:text-zinc-200 transition-colors">
                          Referência {indicadorOrdenacao('data_emissao')}
                        </button>
                      </TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Fornecedor</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Estado Logístico</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Saúde do SLA</TableHead>
                      <TableHead aria-sort={sortField === 'valor_total' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-right pr-10">
                        <button type="button" onClick={() => alternarOrdenacao('valor_total')} className="inline-flex items-center gap-2 uppercase tracking-[0.2em] font-black hover:text-zinc-200 transition-colors">
                          Volume Total {indicadorOrdenacao('valor_total')}
                        </button>
                      </TableHead>
                      <TableHead className="w-20 pr-6"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <AnimatePresence mode="popLayout">
                      {filteredPedidos.map((pedido, index) => {
                        const config = statusConfig[pedido.status] || statusConfig["pendente"];
                        const StatusIcon = config.icon;
                        const sla = saudeDoPrazo(pedido);
                        return (
                          <motion.tr 
                            key={pedido.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.03 }}
                            className="group border-white/5 hover:bg-white/[0.02] transition-all cursor-pointer relative"
                            onClick={() => handleViewDetails(pedido)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleViewDetails(pedido);
                              }
                            }}
                            tabIndex={0}
                            role="button"
                            aria-label={`Ver detalhes do pedido ${pedido.numero}`}
                          >
                            <TableCell className="pl-6" onClick={(e) => e.stopPropagation()}>
                              <Checkbox checked={selectedIds.includes(pedido.id)} onCheckedChange={() => handleSelectOne(pedido.id)} className="border-white/20" />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-black text-violet-400 group-hover:text-violet-300 transition-colors tracking-widest text-sm">#{pedido.numero}</span>
                                <span className="text-[10px] text-zinc-500 font-black uppercase mt-1">{formatDateBR(pedido.data_emissao, 'dd MMM yyyy')}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                               <div className="flex items-center gap-3">
                                 <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[10px] font-black text-zinc-400 uppercase border border-white/5 shadow-inner">
                                   {pedido.fornecedor?.razao_social?.slice(0, 2)}
                                 </div>
                                 <span className="text-sm font-bold text-zinc-200">{pedido.fornecedor?.razao_social}</span>
                               </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={cn("rounded-full px-4 py-1.5 border-none font-black text-[10px] uppercase tracking-widest gap-2 shadow-lg", config.color)}>
                                <StatusIcon className="w-3 h-3" />
                                {config.label}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2" title={sla.detalhe}>
                                <div className="w-24 h-1.5 rounded-full bg-white/5 overflow-hidden">
                                  <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${sla.largura}%` }}
                                    className={cn("h-full rounded-full", sla.barra)} 
                                  />
                                </div>
                                <span className={cn(
                                  "text-[10px] font-black uppercase tracking-tighter",
                                  sla.texto
                                )}>
                                  {sla.rotulo}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right pr-10">
                              <span className="font-black text-white text-base tracking-tighter">
                                {formatCurrency(pedido.valor_total)}
                              </span>
                            </TableCell>
                            <TableCell className="pr-6">
                              <div className="flex justify-end">
                                <Button
                                  aria-label={`Ver pedido ${pedido.numero}`}
                                  variant="ghost"
                                  size="icon"
                                  className="h-10 w-10 rounded-xl hover:bg-white/5 text-zinc-500 hover:text-white"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewDetails(pedido);
                                  }}
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {mostrarPaginador(page, PEDIDOS_PAGE_SIZE, totalCount) && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">
                Mostrando {filteredPedidos.length} de {totalCount} pedidos
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={!temPaginaAnterior(page)} onClick={() => setPage(paginaAnterior)}>
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!temProximaPagina(page, PEDIDOS_PAGE_SIZE, totalCount)}
                  onClick={() => setPage((p) => proximaPagina(p, PEDIDOS_PAGE_SIZE, totalCount))}
                >
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </div>
      </ElitePageWrapper>

      <EnhancedBulkActionsBar
        entityType="pedidos"
        selectedItems={bulkItems}
        totalCount={filteredPedidos.length}
        onSelectAll={handleSelectAll}
        onDeselectAll={() => setSelectedIds([])}
        onExecute={handleBulkExecute}
        availableActions={acoesPedido}
        isAllSelected={selectedIds.length === filteredPedidos.length && filteredPedidos.length > 0}
        statusOptions={Object.entries(statusConfig).map(([val, cfg]) => ({
          value: val,
          label: cfg.label,
          color: cfg.color.split(' ')[0]
        }))}
      />

      <PedidoDetailsDialog open={detailsOpen} onOpenChange={fecharDetalhes} pedido={selectedPedido} />
      <OnboardingTour
        steps={pedidosTourSteps}
        isOpen={tourAberto}
        onComplete={concluirTour}
        onSkip={pularTour}
      />
    </ModuleErrorBoundary>
  );
};

export default Pedidos;
