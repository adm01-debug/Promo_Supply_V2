import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAccountFilters } from "@/hooks/useAccountFilters";
import { useClearFiltersFlow } from "@/hooks/useClearFiltersFlow";
import {
  Package, Building2, Search, Calendar,
  DollarSign, BarChart3, FileText, ShoppingCart, Percent,
  X, Download, Truck,
  TrendingUp, TrendingDown, LayoutDashboard, Link2, Sparkles
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns/format";
import { subDays } from "date-fns/subDays";
import { subMonths } from "date-fns/subMonths";
import { subYears } from "date-fns/subYears";
import { differenceInCalendarDays } from "date-fns/differenceInCalendarDays";
import { startOfMonth } from "date-fns/startOfMonth";
import { endOfMonth } from "date-fns/endOfMonth";
import { isWithinInterval } from "date-fns/isWithinInterval";
import { parseISO } from "date-fns/parseISO";
import { ptBR } from "date-fns/locale/pt-BR";
import { cn, formatCurrency , formatCurrencyCompact} from "@/lib/utils";
import { DateRange } from "react-day-picker";
import { exportToCSV } from "@/lib/exportData";
import { toast } from "@/lib/feedbackToast";
import { usePurchaseHistory, type PurchaseRecord } from "@/hooks/usePurchaseHistory";
import { useGlobalUndo } from "@/hooks/useGlobalUndo";

import { HistoricoProdutosTab } from "./HistoricoProdutosTab";
import { HistoricoFornecedoresTab } from "./HistoricoFornecedoresTab";
import { HistoricoRegistrosTab } from "./HistoricoRegistrosTab";
import { HistoricoSourcingTab } from "./HistoricoSourcingTab";
import { HistoricoDrilldownModal } from "./HistoricoDrilldownModal";
import { filterDrilldownByMonth } from "./drilldownFilter";
import { SupplierIntelligenceConsole } from "@/components/compras/SupplierIntelligenceConsole";
import { SourcingHistoryConsole } from "@/components/compras/SourcingHistoryConsole";

interface DrilldownData {
  name?: string; month?: string; category?: string; supplier?: string;
  [key: string]: unknown;
}

const HistoricoCompras = () => {
  const { purchaseRecords, productsHistory, suppliersHistory, productCategories, isLoading } = usePurchaseHistory();
  // Desfazer/refazer global (pilha do undoStore). Antes o botao so dava toast.
  const { undo: undoGlobal, canUndo } = useGlobalUndo();

  const [activeTab, setActiveTab] = useState("sourcing");
  // Deep link: /historico-compras?busca=<nome> (item "Historico de cotacoes" do
  // menu do chat do fornecedor, que antes nao fazia nada).
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("busca") ?? "");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [periodPreset, setPeriodPreset] = useState("all");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [drilldownType, setDrilldownType] = useState<"month" | "category" | "supplier" | null>(null);
  const [drilldownData, setDrilldownData] = useState<DrilldownData | null>(null);
  const [comparisonEnabled, setComparisonEnabled] = useState(false);
  const [comparisonPeriod, setComparisonPeriod] = useState<"previousPeriod" | "lastYear">("previousPeriod");

  const handleDrilldown = (type: "month" | "category" | "supplier", data: DrilldownData) => {
    setDrilldownType(type); setDrilldownData(data); setDrilldownOpen(true);
  };

  // Drill-down do grafico: o mes clicado abre o modal so com as compras daquele mes
  // e daquele produto/fornecedor (antes ia a lista inteira, sem relacao com o clique).
  const [drilldownRecords, setDrilldownRecords] = useState<typeof filteredPurchaseRecords | null>(null);
  const handleDrilldownMonth = (
    mesArquivo: string,
    campo: "productId" | "supplierId",
    id: string,
    nome: string,
  ) => {
    setDrilldownRecords(filterDrilldownByMonth(filteredPurchaseRecords, mesArquivo, campo, id));
    handleDrilldown(campo === "productId" ? "month" : "supplier", {
      month: mesArquivo,
      name: nome,
      supplier: campo === "supplierId" ? nome : undefined,
    });
  };

  const applyPeriodPreset = (preset: string) => {
    setPeriodPreset(preset);
    const today = new Date();
    switch (preset) {
      case "7d": setDateRange({ from: subDays(today, 7), to: today }); break;
      case "30d": setDateRange({ from: subDays(today, 30), to: today }); break;
      case "90d": setDateRange({ from: subDays(today, 90), to: today }); break;
      case "thisMonth": setDateRange({ from: startOfMonth(today), to: endOfMonth(today) }); break;
      case "lastMonth": { const lm = subMonths(today, 1); setDateRange({ from: startOfMonth(lm), to: endOfMonth(lm) }); break; }
      default: setDateRange(undefined); break;
    }
  };

  const hasActiveFilters = !!(searchTerm || categoryFilter !== "all" || statusFilter !== "all" || dateRange);

  // Account-based filter persistence
  const accountDefaults = useMemo(() => ({
    searchTerm: "", categoryFilter: "all", statusFilter: "all",
    dateRangeFrom: null as string | null, dateRangeTo: null as string | null,
    periodPreset: "all",
  }), []);
  const acct = useAccountFilters("historico-compras", accountDefaults);
  const hydratedRef = useRef(false);
  // Latest acct in a ref so E2 below doesn't re-run when the hook returns a new object literal.
  const acctRef = useRef(acct);
  acctRef.current = acct;

  useEffect(() => {
    if (acct.loading || hydratedRef.current) return;
    hydratedRef.current = true;
    setSearchTerm(acct.filters.searchTerm);
    setCategoryFilter(acct.filters.categoryFilter);
    setStatusFilter(acct.filters.statusFilter);
    setPeriodPreset(acct.filters.periodPreset);
    if (acct.filters.dateRangeFrom) {
      setDateRange({
        from: new Date(acct.filters.dateRangeFrom),
        to: acct.filters.dateRangeTo ? new Date(acct.filters.dateRangeTo) : undefined,
      });
    }
  }, [acct.loading, acct.filters]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    acctRef.current.patchFilters({
      searchTerm, categoryFilter, statusFilter, periodPreset,
      dateRangeFrom: dateRange?.from ? dateRange.from.toISOString() : null,
      dateRangeTo: dateRange?.to ? dateRange.to.toISOString() : null,
    });
  }, [searchTerm, categoryFilter, statusFilter, periodPreset, dateRange]);

  // Predicado unico: a lista filtrada e a janela de comparacao usam a mesma regra e
  // so trocam o intervalo de datas. Duplicar a regra fazia a comparacao divergir da tela.
  const passaNosFiltros = useCallback((record: PurchaseRecord, janela?: { from: Date; to?: Date }) => {
    const matchesSearch = record.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.orderNumber.includes(searchTerm) ||
                         record.centroCusto?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.costCenterName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.costCenterCode?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || record.productCategory === categoryFilter;
    const matchesStatus = statusFilter === "all" || record.status === statusFilter;
    const intervalo = janela ?? (dateRange?.from ? { from: dateRange.from, to: dateRange.to } : null);
    const matchesDate = !intervalo || isWithinInterval(parseISO(record.purchaseDate), { start: intervalo.from, end: intervalo.to || intervalo.from });
    return matchesSearch && matchesCategory && matchesStatus && matchesDate;
  }, [searchTerm, categoryFilter, statusFilter, dateRange]);

  const filteredPurchaseRecords = useMemo(() => {
    return purchaseRecords.filter((record) => passaNosFiltros(record));
  }, [purchaseRecords, passaNosFiltros]);

  // Janela de comparacao: mesmo tamanho imediatamente antes do periodo escolhido, ou o
  // mesmo periodo do ano anterior. Sem data escolhida nao ha comparacao possivel.
  const comparisonRange = useMemo(() => {
    if (!comparisonEnabled || !dateRange?.from) return null;
    const from = dateRange.from;
    const to = dateRange.to ?? from;
    if (comparisonPeriod === "lastYear") return { from: subYears(from, 1), to: subYears(to, 1) };
    const dias = Math.max(1, differenceInCalendarDays(to, from) + 1);
    return { from: subDays(from, dias), to: subDays(from, 1) };
  }, [comparisonEnabled, comparisonPeriod, dateRange]);

  const { requestClear, ConfirmDialog } = useClearFiltersFlow({
    scope: "historico-compras",
    screenLabel: "Histórico de Compras",
    // A lista serve para duas coisas: montar o dialogo de confirmacao E decidir se ha algo a
    // limpar (`useClearFiltersFlow.requestClear` faz early-return com lista vazia). Devolver []
    // desligava o proprio botao "Limpar filtros" desta tela.
    describeActiveFilters: () => [
      { key: "searchTerm", label: "Busca", value: searchTerm },
      { key: "categoryFilter", label: "Categoria", value: categoryFilter },
      { key: "statusFilter", label: "Status", value: statusFilter },
      { key: "periodPreset", label: "Período", value: periodPreset },
      {
        key: "dateRange",
        label: "Datas",
        value: dateRange?.from ? dateRange : undefined,
        format: (value) => {
          const range = value as DateRange;
          const from = format(range.from as Date, "P", { locale: ptBR });
          return range.to ? `${from} - ${format(range.to, "P", { locale: ptBR })}` : from;
        },
      },
    ],
    takeSnapshot: () => ({ searchTerm, categoryFilter, statusFilter, dateRange, periodPreset }),
    applySnapshot: (s) => {
      setSearchTerm(s.searchTerm); setCategoryFilter(s.categoryFilter);
      setStatusFilter(s.statusFilter); setDateRange(s.dateRange); setPeriodPreset(s.periodPreset);
    },
    performClear: async () => {
      setSearchTerm(""); setCategoryFilter("all"); setStatusFilter("all");
      setDateRange(undefined); setPeriodPreset("all");
      return acct.clearFilters();
    },
  });

  const filteredProducts = useMemo(() => productsHistory.filter((p) => (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase())) && (categoryFilter === "all" || p.category === categoryFilter)), [productsHistory, searchTerm, categoryFilter]);
  const filteredSuppliers = useMemo(() => suppliersHistory.filter((s) => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.cnpj.includes(searchTerm)), [suppliersHistory, searchTerm]);
  const selectedProduct = useMemo(() => productsHistory.find((p) => p.id === selectedProductId), [productsHistory, selectedProductId]);
  const productPurchases = useMemo(() => purchaseRecords.filter((r) => r.productId === selectedProductId), [purchaseRecords, selectedProductId]);
  const selectedSupplier = useMemo(() => suppliersHistory.find((s) => s.id === selectedSupplierId), [suppliersHistory, selectedSupplierId]);
  const supplierPurchases = useMemo(() => purchaseRecords.filter((r) => r.supplierId === selectedSupplierId), [purchaseRecords, selectedSupplierId]);

  const summaryStats = useMemo(() => {
    const records = filteredPurchaseRecords;
    // SLA so pode ser medido em PEDIDO ENTREGUE que tinha data de previsao: `deliveredOnTime`
    // fica undefined sem previsao (ou sem data de entrega). Antes o denominador era toda
    // entrega, e entrega sem previsao contava como atraso (numero inventado para baixo).
    // O filtro de status continua valendo: `deliveredOnTime` existe para qualquer pedido com as
    // duas datas, inclusive cancelado, e cancelado nao e entrega.
    // Contagem por PEDIDO: `records` tem um registro por linha de item, logo um pedido de
    // 4 itens valeria 4 entregas.
    const slaPorPedido = new Map<string, boolean>();
    records.forEach((r) => {
      if (r.status !== "delivered" || r.deliveredOnTime === undefined) return;
      slaPorPedido.set(r.pedidoId, r.deliveredOnTime);
    });
    const slaSample = slaPorPedido.size;
    const slaNoPrazo = Array.from(slaPorPedido.values()).filter(Boolean).length;
    return {
      totalProducts: new Set(records.map((r) => r.productId)).size,
      totalSuppliers: new Set(records.map((r) => r.supplierId)).size,
      totalOrders: records.length,
      totalSpent: records.reduce((sum, r) => sum + r.totalPrice, 0),
      avgDiscount: records.length > 0 ? records.reduce((sum, r) => sum + r.discount, 0) / records.length : 0,
      slaSample,
      onTimeRate: slaSample > 0 ? (slaNoPrazo / slaSample) * 100 : null,
    };
  }, [filteredPurchaseRecords]);

  const comparisonStats = useMemo(() => {
    if (!comparisonRange) return null;
    const records = purchaseRecords.filter((record) => passaNosFiltros(record, comparisonRange));
    return {
      totalOrders: records.length,
      totalSpent: records.reduce((sum, r) => sum + r.totalPrice, 0),
      avgDiscount: records.length > 0 ? records.reduce((sum, r) => sum + r.discount, 0) / records.length : 0,
    };
  }, [purchaseRecords, comparisonRange, passaNosFiltros]);

  // Variacao percentual so faz sentido com base anterior maior que zero.
  const variacao = (atual: number, anterior: number) => {
    if (!anterior) return null;
    const pct = ((atual - anterior) / anterior) * 100;
    return { pct, alta: pct >= 0 };
  };

  const handleExport = () => {
    if (!filteredPurchaseRecords.length) { toast.error("Sem dados para exportar"); return; }
    const exportData = filteredPurchaseRecords.map((r) => ({ 
      numero: r.orderNumber, 
      produto: r.productName, 
      fornecedor: r.supplierName, 
      cliente: r.centroCusto || r.departamento || "Geral",
      quantidade: r.quantity, 
      preco_unitario: r.unitPrice, 
      total: r.totalPrice, 
      desconto: r.discount, 
      status: r.status, 
      data: r.purchaseDate 
    }));
    exportToCSV(exportData, [
      { key: "numero", label: "Pedido" }, { key: "produto", label: "Produto" }, { key: "fornecedor", label: "Fornecedor" }, { key: "cliente", label: "Cliente/Origem" }, { key: "quantidade", label: "Qtd" },
      { key: "preco_unitario", label: "Preço Unit.", formatter: (v) => formatCurrency(Number(v)) },
      { key: "total", label: "Total", formatter: (v) => formatCurrency(Number(v)) },
      { key: "desconto", label: "Desconto %", formatter: (v) => `${v}%` }, { key: "status", label: "Status" }, { key: "data", label: "Data" },
    ], "historico_compras_sourcing");
    toast.success("Relatório de Sourcing exportado!");
  };

  if (isLoading) {
    return (<div className="space-y-6"><Skeleton className="h-10 w-64" /><div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-20" />)}</div><Skeleton className="h-96" /></div>);
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <LayoutDashboard className="w-8 h-8 text-primary" />
            Histórico de Compras & Sourcing
          </h1>
          {/* div, não p: o Badge renderiza uma div e dentro de <p> quebra o HTML. */}
          <div className="text-muted-foreground flex flex-wrap items-center gap-2">
            <span>Análise estratégica de compras por fornecedor e rastreabilidade de sourcing por cliente.</span>
            <Badge variant="secondary" className="bg-muted text-muted-foreground border-border">
              Calculado dos pedidos registrados
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void undoGlobal()}
            disabled={!canUndo()}
            title={canUndo() ? "Desfaz a última ação registrada" : "Nada para desfazer"}
            className="hover:bg-amber-500/10 hover:text-amber-600 transition-all"
          >
            <X className="w-4 h-4 mr-2" /> Desfazer Global
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} className="hover:bg-primary/5">
            <Download className="w-4 h-4 mr-2" /> Exportar Sourcing
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-primary shadow-sm hover:shadow-md transition-shadow cursor-default">
          <Package className="w-5 h-5 text-primary mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">Produtos</p>
          <p className="text-2xl font-bold">{summaryStats.totalProducts}</p>
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-emerald-500 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <Building2 className="w-5 h-5 text-emerald-500 mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">Fornecedores</p>
          <p className="text-2xl font-bold">{summaryStats.totalSuppliers}</p>
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-amber-500 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <ShoppingCart className="w-5 h-5 text-amber-500 mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">Pedidos</p>
          <p className="text-2xl font-bold">{summaryStats.totalOrders}</p>
          {comparisonStats && (() => { const v = variacao(summaryStats.totalOrders, comparisonStats.totalOrders); return v ? (
            <p className="text-[10px] font-semibold mt-1 flex items-center gap-1 text-muted-foreground">
              {v.alta ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {Math.abs(v.pct).toFixed(1)}% vs comparacao
            </p>) : null; })()}
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-purple-500 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <DollarSign className="w-5 h-5 text-purple-500 mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">Total Investido</p>
          <p className="text-xl font-bold">{formatCurrencyCompact(summaryStats.totalSpent)}</p>
          {comparisonStats && (() => { const v = variacao(summaryStats.totalSpent, comparisonStats.totalSpent); return v ? (
            <p className={cn("text-[10px] font-semibold mt-1 flex items-center gap-1", v.alta ? "text-rose-600" : "text-emerald-600")}>
              {v.alta ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {Math.abs(v.pct).toFixed(1)}% vs {formatCurrencyCompact(comparisonStats.totalSpent)}
            </p>) : null; })()}
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-blue-500 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <Percent className="w-5 h-5 text-blue-500 mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">Desconto Médio</p>
          <p className="text-2xl font-bold">{summaryStats.avgDiscount.toFixed(1)}%</p>
          {comparisonStats && (() => { const v = variacao(summaryStats.avgDiscount, comparisonStats.avgDiscount); return v ? (
            <p className={cn("text-[10px] font-semibold mt-1 flex items-center gap-1", v.alta ? "text-emerald-600" : "text-rose-600")}>
              {v.alta ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {Math.abs(v.pct).toFixed(1)}pp
            </p>) : null; })()}
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center border-l-4 border-l-rose-500 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <Truck className="w-5 h-5 text-rose-500 mb-1" />
          <p className="text-xs text-muted-foreground uppercase font-semibold">SLA On-Time</p>
          <p className="text-2xl font-bold">{summaryStats.onTimeRate === null ? "—" : `${summaryStats.onTimeRate.toFixed(1)}%`}</p>
          <p className="text-[10px] text-muted-foreground mt-1 text-center">
            {summaryStats.slaSample > 0
              ? `${summaryStats.slaSample} pedido(s) entregue(s) com previsão e data de entrega`
              : "sem pedido entregue com previsão e data de entrega"}
          </p>
        </Card>
      </div>

      <Card className="p-4 bg-muted/30 border-dashed">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex-1 min-w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por produto, fornecedor, pedido ou centro de custo..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="pl-10 bg-background/50 focus:bg-background transition-all"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-40 bg-background/50">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Categorias</SelectItem>
                {productCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 bg-background/50" aria-label="Filtrar por status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos Status</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="shipped">Enviado</SelectItem>
                <SelectItem value="delivered">Entregue</SelectItem>
                <SelectItem value="returned">Devolvido</SelectItem>
              </SelectContent>
            </Select>

            <Select value={periodPreset} onValueChange={applyPeriodPreset}>
              <SelectTrigger className="w-40 bg-background/50" aria-label="Filtrar por periodo">
                <SelectValue placeholder="Periodo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo o periodo</SelectItem>
                <SelectItem value="7d">Ultimos 7 dias</SelectItem>
                <SelectItem value="30d">Ultimos 30 dias</SelectItem>
                <SelectItem value="90d">Ultimos 90 dias</SelectItem>
                <SelectItem value="thisMonth">Este mes</SelectItem>
                <SelectItem value="lastMonth">Mes passado</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={comparisonEnabled ? comparisonPeriod : "off"}
              onValueChange={(v) => {
                if (v === "off") setComparisonEnabled(false);
                else { setComparisonPeriod(v as "previousPeriod" | "lastYear"); setComparisonEnabled(true); }
              }}
            >
              <SelectTrigger className="w-[220px] bg-background/50" aria-label="Comparar com">
                <SelectValue placeholder="Comparar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Sem comparacao</SelectItem>
                <SelectItem value="previousPeriod">Periodo anterior</SelectItem>
                <SelectItem value="lastYear">Mesmo periodo do ano passado</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[240px] justify-start text-left font-normal bg-background/50", !dateRange && "text-muted-foreground")}>
                  <Calendar className="mr-2 h-4 w-4" />
                  {dateRange?.from ? (dateRange.to ? `${format(dateRange.from, "P", { locale: ptBR })} - ${format(dateRange.to, "P", { locale: ptBR })}` : format(dateRange.from, "P", { locale: ptBR })) : "Filtrar por período"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <CalendarComponent autoFocus mode="range" selected={dateRange} onSelect={setDateRange} numberOfMonths={2} locale={ptBR} />
              </PopoverContent>
            </Popover>

            <Button variant="ghost" size="icon" onClick={() => requestClear()} className="text-muted-foreground hover:text-destructive">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
        {comparisonRange && (
          <p className="text-xs text-muted-foreground">
            Comparando com {format(comparisonRange.from, "P", { locale: ptBR })}
            {comparisonRange.to ? ` - ${format(comparisonRange.to, "P", { locale: ptBR })}` : ""}
            {" "}usando os mesmos filtros de busca, categoria e status.
          </p>
        )}
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-6 mb-8 bg-muted/20 p-1">
          <TabsTrigger value="sourcing" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Link2 className="w-4 h-4 mr-2" /> Sourcing
          </TabsTrigger>
          <TabsTrigger value="produtos" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Package className="w-4 h-4 mr-2" /> Produtos
          </TabsTrigger>
          <TabsTrigger value="fornecedores" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Building2 className="w-4 h-4 mr-2" /> Fornecedores
          </TabsTrigger>
          <TabsTrigger value="registros" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <FileText className="w-4 h-4 mr-2" /> Registros
          </TabsTrigger>
          <TabsTrigger value="analytics" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <BarChart3 className="w-4 h-4 mr-2" /> Analytics
          </TabsTrigger>
          <TabsTrigger value="console" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Sparkles className="w-4 h-4 mr-2" /> Console de Sourcing
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sourcing" className="mt-0">
          <HistoricoSourcingTab purchaseRecords={filteredPurchaseRecords} searchTerm={searchTerm} />
        </TabsContent>

        <TabsContent value="produtos" className="mt-0">
          <HistoricoProdutosTab 
            filteredProducts={filteredProducts} 
            selectedProductId={selectedProductId} 
            onSelectProduct={setSelectedProductId} 
            selectedProduct={selectedProduct} 
            productPurchases={productPurchases} 
            onDrilldownMonth={(mes, id) =>
              handleDrilldownMonth(mes, "productId", id, selectedProduct?.name ?? "")
            }
          />
        </TabsContent>

        <TabsContent value="fornecedores" className="mt-0">
          <HistoricoFornecedoresTab 
            filteredSuppliers={filteredSuppliers} 
            selectedSupplierId={selectedSupplierId} 
            onSelectSupplier={setSelectedSupplierId} 
            selectedSupplier={selectedSupplier} 
            supplierPurchases={supplierPurchases} 
            onDrilldownMonth={(mes, id) =>
              handleDrilldownMonth(mes, "supplierId", id, selectedSupplier?.name ?? "")
            }
          />
        </TabsContent>

        <TabsContent value="registros" className="mt-0">
          <HistoricoRegistrosTab 
            filteredRecords={filteredPurchaseRecords} 
            totalRecords={purchaseRecords.length} 
            hasActiveFilters={hasActiveFilters} 
          />
        </TabsContent>

        <TabsContent value="analytics" className="mt-0 space-y-6">
          <SupplierIntelligenceConsole suppliers={suppliersHistory} />
          
          <Card className="p-12 text-center text-muted-foreground border-dashed">
            <div className="flex flex-col items-center">
              <BarChart3 className="w-12 h-12 mb-4 opacity-20" />
              <p>Previsão de demanda indisponível: não há modelo de previsão neste sistema.</p>
              <Button variant="link" onClick={() => setActiveTab("produtos")}>Ver evolução detalhada por produto</Button>
            </div>
          </Card>
        </TabsContent>
        <TabsContent value="console" className="mt-0">
          <SourcingHistoryConsole />
        </TabsContent>
      </Tabs>
      
      {ConfirmDialog}
      <HistoricoDrilldownModal open={drilldownOpen} onOpenChange={setDrilldownOpen} drilldownType={drilldownType} drilldownData={drilldownData} drilldownRecords={drilldownRecords ?? filteredPurchaseRecords} />
    </div>
  );
};

export default HistoricoCompras;
