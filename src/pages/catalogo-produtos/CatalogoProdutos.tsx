import { useState, useEffect } from "react";
import { EliteImage } from "@/components/atoms/EliteImage";
import {
  Package, Search, Tag, Building2, DollarSign,
  TrendingUp, TrendingDown, Grid3X3, List, ImageIcon, Eye,
  ChevronLeft, ChevronRight, RefreshCw, AlertTriangle
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useProdutos, type Produto } from "@/hooks/useProdutos";
import {
  POR_PAGINA_PADRAO,
  numeroOuTraco,
  paginaValida,
  precoMedioLegivel,
  textoDaPagina,
  totalDePaginas,
} from "@/hooks/catalogoPaginacao";
import { ProductSupplierManager } from "@/components/compras/ProductSupplierManager";
import { ProdutoPersonalizacoes } from "@/components/compras/ProdutoPersonalizacoes";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/ui/page-header";
import { estadoDoEspelho, rotuloDaIdade, idadeEmHoras, rotuloDaOrigem } from "./espelhoDoGifts";

const formatCurrency = (v: number | null) =>
  v != null ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—";

const CatalogoProdutos = () => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selected, setSelected] = useState<Produto | null>(null);

  const [pagina, setPagina] = useState(1);

  // A busca vai ao servidor: espera o usuario parar de digitar para nao disparar
  // uma consulta por tecla.
  const [buscaAplicada, setBuscaAplicada] = useState("");
  // Trocar de filtro volta para a primeira pagina: senao a pessoa fica numa
  // pagina que o novo filtro nem tem.
  useEffect(() => {
    const id = setTimeout(() => {
      setBuscaAplicada(search);
      setPagina(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const {
    produtos,
    isLoading,
    isFetching,
    categorias,
    totalFiltrado,
    resumo,
  } = useProdutos({
    busca: buscaAplicada,
    categoriaId: categoryFilter,
    pagina,
    porPagina: POR_PAGINA_PADRAO,
  });

  // A pagina ja vem filtrada e recortada pelo servidor.
  const filtered = produtos;
  const ultimaPagina = totalDePaginas(totalFiltrado, POR_PAGINA_PADRAO);
  const irPara = (destino: number) =>
    setPagina(paginaValida(destino, totalFiltrado, POR_PAGINA_PADRAO));

  const openDetails = (p: Produto) => {
    setSelected(p);
    setDetailsOpen(true);
  };

  // `resumo` vem de `catalogo_produtos_resumo`, que calcula sobre o catalogo
  // INTEIRO: a pagina de 20 produtos nao serviria para medir a idade da copia.
  const espelho = estadoDoEspelho(resumo, new Date());

  const priceVariation = (p: Produto) => {
    if (!p.preco_referencia || !p.ultimo_preco || p.preco_referencia === 0) return null;
    return ((p.ultimo_preco - p.preco_referencia) / p.preco_referencia) * 100;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Package}
        title={t("catalog.title")}
        description={t("catalog.subtitle")}
      />

      <Card className="p-3 text-sm text-muted-foreground">
        Cadastro e edição de produtos são feitos no PIM (Promo Gifts V4). Esta tela é
        somente leitura; o vínculo com fornecedores segue editável em "Detalhes".
      </Card>

      {/* Idade da cópia local. O cron `sincronizar-produtos-gifts` roda uma vez por
          dia; se parar, o comprador cotaria sobre custo velho sem nenhum aviso. */}
      {espelho.situacao !== "sem-espelho" && (
        <Card
          className={cn(
            "p-3 text-sm flex items-start gap-2",
            espelho.situacao === "em-dia"
              ? "text-muted-foreground"
              : "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400",
          )}
          data-testid="espelho-do-gifts"
        >
          {espelho.situacao === "em-dia"
            ? <RefreshCw className="h-4 w-4 mt-0.5 shrink-0" />
            : <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />}
          <div>
            <p>{espelho.texto}</p>
            {espelho.detalhe && <p className="text-xs opacity-80">{espelho.detalhe}</p>}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-2xl font-bold">{numeroOuTraco(resumo?.total)}</p>
            </div>
            <Package className="h-5 w-5 text-muted-foreground" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Ativos</p>
              <p className="text-2xl font-bold">{numeroOuTraco(resumo?.ativos)}</p>
            </div>
            <Tag className="h-5 w-5 text-muted-foreground" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Com preço ref.</p>
              <p className="text-2xl font-bold">{numeroOuTraco(resumo?.com_referencia)}</p>
            </div>
            <DollarSign className="h-5 w-5 text-muted-foreground" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Preço médio</p>
              <p className="text-2xl font-bold">{precoMedioLegivel(resumo?.preco_medio)}</p>
            </div>
            <Building2 className="h-5 w-5 text-muted-foreground" />
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, código ou descrição..."
              className="pl-9"
              aria-label="Buscar produtos"
            />
          </div>
          <Select
            value={categoryFilter}
            onValueChange={(v) => {
              setCategoryFilter(v);
              setPagina(1);
            }}
          >
            <SelectTrigger className="w-full md:w-56" aria-label="Filtrar por categoria">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as categorias</SelectItem>
              {categorias.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <Button
              variant={viewMode === "grid" ? "default" : "outline"}
              size="icon"
              onClick={() => setViewMode("grid")}
              aria-label="Visualizar em grade"
            >
              <Grid3X3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "outline"}
              size="icon"
              onClick={() => setViewMode("list")}
              aria-label="Visualizar em lista"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          Nenhum produto encontrado.
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const variation = priceVariation(p);
            return (
              <Card key={p.id} className="p-0 overflow-hidden group hover:border-primary/50 transition-colors">
                {p.imagem_url ? (
                  <div className="aspect-video w-full relative overflow-hidden bg-muted">
                    <EliteImage
                      src={p.imagem_url}
                      alt={p.nome}
                      containerClassName="absolute inset-0"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      fallback={<ImageIcon className="w-8 h-8 text-muted-foreground/30" />}
                    />
                  </div>
                ) : (
                  <div className="aspect-video w-full flex items-center justify-center bg-muted/30">
                    <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
                  </div>
                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{p.nome}</p>
                      <p className="text-xs text-muted-foreground">{p.codigo}</p>
                    </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDetails(p)}
                    aria-label={`Detalhes de ${p.nome}`}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
                {p.descricao && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{p.descricao}</p>
                )}
                <Separator />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Ref:</span>
                  <span className="font-medium">{formatCurrency(p.preco_referencia)}</span>
                </div>
                {variation != null && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Último:</span>
                    <span className={cn("flex items-center gap-1 font-medium", variation > 0 ? "text-destructive" : "text-success")}>
                      {variation > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {variation.toFixed(1)}%
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Badge variant={p.ativo ? "default" : "secondary"}>
                    {p.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
              </div>
            </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead className="text-right">Preço Ref.</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.codigo}</TableCell>
                    <TableCell className="font-medium">{p.nome}</TableCell>
                    <TableCell>{p.unidade}</TableCell>
                    <TableCell className="text-right">{formatCurrency(p.preco_referencia)}</TableCell>
                    <TableCell>
                      <Badge variant={p.ativo ? "default" : "secondary"}>
                        {p.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDetails(p)}
                        aria-label={`Detalhes de ${p.nome}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </Card>
      )}

      {/* Rodape honesto: antes a tela dizia que o total era o tamanho da pagina.
          O total vem de `catalogo_produtos_resumo` e o recorte do `count` do
          PostgREST, entao a pessoa ve quanto existe e onde esta. */}
      {!isLoading && totalFiltrado > 0 && (
        <Card className="p-3" data-testid="catalogo-paginacao">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {textoDaPagina(pagina, POR_PAGINA_PADRAO, totalFiltrado, filtered.length)}
              {isFetching && <span className="ml-2 opacity-60">atualizando…</span>}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => irPara(pagina - 1)}
                disabled={pagina <= 1 || isFetching}
                aria-label="Página anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm tabular-nums">
                {pagina} / {ultimaPagina}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => irPara(pagina + 1)}
                disabled={pagina >= ultimaPagina || isFetching}
                aria-label="Próxima página"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.nome ?? "Detalhes do produto"}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-muted-foreground">Código</p>
                  <p className="font-mono">{selected.codigo}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">Unidade</p>
                  <p>{selected.unidade}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">Preço referência</p>
                  <p>{formatCurrency(selected.preco_referencia)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">Status</p>
                  <Badge variant={selected.ativo ? "default" : "secondary"}>
                    {selected.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
                {/* De onde veio esta linha e quando. Produto do PIM com copia
                    velha e custo velho, e so aqui da para saber. */}
                <div className="space-y-1">
                  <p className="text-muted-foreground">Origem</p>
                  <Badge variant={selected.origem === "gifts" ? "default" : "outline"}>
                    {rotuloDaOrigem(selected.origem)}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">Cópia atualizada</p>
                  <p data-testid="produto-sincronizado-em">
                    {selected.origem === "gifts"
                      ? rotuloDaIdade(idadeEmHoras(selected.gifts_sincronizado_em, new Date()))
                      : "—"}
                  </p>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <p className="text-muted-foreground">Descrição</p>
                  <p>{selected.descricao || "—"}</p>
                </div>
              </div>
              <Separator />
              <ProdutoPersonalizacoes produtoId={selected.id} />
              <Separator />
              <ProductSupplierManager
                produtoId={selected.id}
                produtoNome={selected.nome || ""}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailsOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CatalogoProdutos;
