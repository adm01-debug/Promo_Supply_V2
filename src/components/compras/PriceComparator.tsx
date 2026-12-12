import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logger } from '@/lib/logger';
import { Scale, Search, TrendingDown, ArrowRight, Star, Clock, Truck, CheckCircle2, Loader2, Send, ListChecks, Brain } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { motion, AnimatePresence } from 'framer-motion';
import { toast as sonnerToast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn, formatCurrency, formatCurrencyCompact } from '@/lib/utils';
import { inicioDaJanelaAnalitica } from '@/lib/janelaAnalitica';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

import { type PriceQuote, type ComparisonResult, generateQuotesFromSuppliers } from './price-comparator/priceComparatorHelpers';
import { StrategicQuoteTable } from './StrategicQuoteTable';
import { useCatalogoPim, invokeBridgeSelect, type PimProdutoCatalogo } from '@/hooks/useCatalogoPim';

const normalizarNome = (valor: string) =>
  valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function PriceComparator() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [productName, setProductName] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('100');
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [selectedQuotes, setSelectedQuotes] = useState<string[]>([]);
  const [pimProduto, setPimProduto] = useState<PimProdutoCatalogo | null>(null);

  const { data: fornecedores = [] } = useQuery({
    queryKey: ['price-comparator-fornecedores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, avaliacao, prazo_medio_entrega, condicoes_pagamento')
        .eq('status', 'ativo');
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });

  // Correspondencia SKU do PIM -> produto local. `solicitacoes` e
  // `produto_fornecedores` ainda referenciam `produtos.id`, e as cotacoes so
  // chegam por esse caminho -- por isso a tabela continua sendo lida, mas
  // apenas como mapa de vinculo, nao como fonte de catalogo.
  const { data: produtosLocais = [] } = useQuery({
    queryKey: ['price-comparator-produtos-locais'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('produtos')
        .select('id, nome, codigo');
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });

  const { buscarProdutos, error: erroPim } = useCatalogoPim();

  // A view do PIM tem uma linha por variante e o custo pode divergir entre elas
  // (medido no PIM: 3366 dos 7994 produtos tem mais de uma variante). Comparar
  // preco com a variante que a API devolveu primeiro compararia o produto
  // errado; o comparador usa a variante mais barata com custo conhecido.
  const buscarVarianteMaisBarata = async (pimProductId: string): Promise<PimProdutoCatalogo | null> => {
    try {
      const linhas = await invokeBridgeSelect<PimProdutoCatalogo>('v_compras_catalogo', {
        filters: { pim_product_id: pimProductId },
        limit: 500,
      });
      if (linhas.length === 0) return null;
      const comCusto = linhas.filter((l) => l.cost_price !== null);
      if (comCusto.length === 0) return linhas[0];
      return comCusto.reduce((a, b) => ((b.cost_price ?? Infinity) < (a.cost_price ?? Infinity) ? b : a));
    } catch (err) {
      logger.error('Erro ao carregar variantes do produto no PIM', { error: err });
      return null;
    }
  };

  // Catalogo canonico: PIM (Promo Gifts V4). A tabela `produtos` local tem 12
  // linhas residuais e nao pode ser uma segunda verdade sobre o mesmo produto.
  const { data: catalogoPim = [], isLoading: carregandoCatalogo } = useQuery({
    queryKey: ['price-comparator-catalogo-pim'],
    queryFn: () => buscarProdutos({ limit: 300 }),
    staleTime: 5 * 60_000,
  });

  type OpcaoProduto = {
    id: string;
    nome: string;
    codigo: string;
    localId: string | null;
    doPim: boolean;
  };

  const opcoes: OpcaoProduto[] = (() => {
    if (catalogoPim.length === 0) {
      // Ponte indisponivel: mantem a lista local para a tela nao ficar vazia,
      // marcando que a fonte nao e o catalogo canonico.
      return produtosLocais.map((p) => ({
        id: p.id,
        nome: p.nome,
        codigo: p.codigo,
        localId: p.id,
        doPim: false,
      }));
    }
    const vistos = new Set<string>();
    const lista: OpcaoProduto[] = [];
    for (const p of catalogoPim) {
      if (vistos.has(p.pim_product_id)) continue;
      vistos.add(p.pim_product_id);
      const local = p.sku_promo ? produtosLocais.find((l) => l.codigo === p.sku_promo) : undefined;
      lista.push({
        id: p.pim_product_id,
        nome: p.color_name ? `${p.name} - ${p.color_name}` : p.name,
        codigo: p.sku_promo || p.sku,
        localId: local?.id ?? null,
        doPim: true,
      });
    }
    return lista;
  })();

  const handleCompare = async () => {
    if (!productName.trim() && !selectedProductId) {
      toast({
        title: 'Produto necessário',
        description: 'Por favor, selecione ou informe o nome do produto.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    setComparison(null);
    setSelectedQuotes([]);

    try {
      let linkedData: { fornecedor_id: string; preco_custo?: number | null; lead_time_estimado?: number | null }[] = [];
      let quotedPrices: { fornecedor_id: string; valor_unitario?: number | null; prazo_entrega?: number | string | null; created_at: string }[] = [];

      const opcao = opcoes.find((p) => p.id === selectedProductId) ?? null;
      const produtoLocalId = opcao?.localId ?? null;
      let pimSelecionado: PimProdutoCatalogo | null = null;
      let fornecedoresEfetivos = fornecedores;

      if (selectedProductId) {
        if (opcao?.doPim) {
          pimSelecionado = await buscarVarianteMaisBarata(selectedProductId);
          setPimProduto(pimSelecionado);
        } else {
          setPimProduto(null);
        }

        if (produtoLocalId) {
          const { data, error } = await supabase
            .from('produto_fornecedores')
            .select('*')
            .eq('produto_id', produtoLocalId);

          if (error) {
            logger.error('Erro ao carregar precos contratados', { error });
          } else if (data) {
            linkedData = data;
          }

          // Cotacoes ja registradas viram fonte de preco real do produto.
          // cotacoes nao tem produto_id: o vinculo e solicitacoes.produto_id.
          const { data: solicitacoes, error: solicitacoesError } = await supabase
            .from('solicitacoes')
            .select('id')
            .eq('produto_id', produtoLocalId);

          if (solicitacoesError) {
            logger.error('Erro ao carregar solicitacoes do produto', { error: solicitacoesError });
          }

          const solicitacaoIds = (solicitacoes ?? []).map(s => s.id);
          const { data: cotacoes, error: cotacoesError } = solicitacaoIds.length === 0
            ? { data: [] as never[], error: null }
            : await supabase
                .from('cotacoes')
                .select('fornecedor_id, valor_unitario, prazo_entrega, created_at')
                .in('solicitacao_id', solicitacaoIds)
                // Etapa 216: preco de dois anos atras nao e referencia de comparacao.
                .gte('created_at', inicioDaJanelaAnalitica())
                .not('valor_unitario', 'is', null);

          if (cotacoesError) {
            logger.error('Erro ao carregar cotacoes registradas', { error: cotacoesError });
          } else if (cotacoes) {
            quotedPrices = cotacoes
              .filter(c => c.fornecedor_id !== null)
              .map(c => ({
                fornecedor_id: c.fornecedor_id as string,
                valor_unitario: c.valor_unitario,
                prazo_entrega: c.prazo_entrega,
                created_at: c.created_at,
              }));
          }
        }
      }

      // Preco de custo do catalogo canonico entra como fonte do fornecedor dono
      // do produto. Fornecedor do PIM sem cadastro local vira linha propria na
      // comparacao, para o preco nao desaparecer por falta de cadastro.
      if (pimSelecionado && pimSelecionado.cost_price !== null) {
        const nomePim = pimSelecionado.supplier_name || 'Fornecedor do catalogo';
        const chavePim = normalizarNome(nomePim);
        const local = fornecedores.find(
          (f) =>
            normalizarNome(f.nome_fantasia || '') === chavePim ||
            normalizarNome(f.razao_social) === chavePim,
        );
        const idFornecedor = local?.id ?? `pim:${pimSelecionado.supplier_id}`;
        if (!local && !fornecedoresEfetivos.some((f) => f.id === idFornecedor)) {
          fornecedoresEfetivos = [
            ...fornecedoresEfetivos,
            {
              id: idFornecedor,
              razao_social: nomePim,
              nome_fantasia: nomePim,
              prazo_medio_entrega: pimSelecionado.lead_time_days,
              condicoes_pagamento: null,
              avaliacao: null,
            },
          ];
        }
        linkedData = [
          ...linkedData,
          {
            fornecedor_id: idFornecedor,
            preco_custo: pimSelecionado.cost_price,
            lead_time_estimado: pimSelecionado.lead_time_days,
          },
        ];
      }

      const qty = parseInt(quantity, 10);
      if (!qty || qty <= 0) {
        toast({ title: 'Quantidade inválida', description: 'Informe uma quantidade > 0', variant: 'destructive' });
        return;
      }
      const displayProductName = selectedProductId 
        ? opcoes.find(p => p.id === selectedProductId)?.nome || productName 
        : productName;

      const result = generateQuotesFromSuppliers(fornecedoresEfetivos, displayProductName, qty, linkedData, quotedPrices);
      setComparison(result);
      toast({
        title: 'Comparação concluída',
        description: result.coverage.withPrice === 0
          ? `Nenhum dos ${result.quotes.length} fornecedores tem preco registrado para "${displayProductName}"`
          : `${result.coverage.withPrice} de ${result.quotes.length} fornecedores com preco registrado`,
      });
    } catch (error) {
      logger.error('Error comparing prices', { error });
      toast({
        title: 'Erro na comparação',
        description: 'Não foi possível comparar os preços. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // QA J2-15: os cards de sugestao so tinham efeito no fluxo de cotacao; aqui
  // eles gravam a vencedora em cotacoes e sincronizam a selecao do comparador.
  const handleSelecionarEstrategia = (cotacaoId: string, justificativa?: string) => {
    setSelectedQuotes([cotacaoId]);
    toast({
      title: 'Estrategia escolhida',
      description: justificativa
        ? `${justificativa} - fornecedor marcado no comparador.`
        : 'Fornecedor marcado no comparador.',
    });
  };

  const chartData = comparison?.quotes
    .filter((q): q is typeof q & { totalPrice: number } => q.totalPrice !== null)
    .map(q => ({
      name: q.supplierName.substring(0, 12),
      price: q.totalPrice,
      recommended: q.recommended,
    })) || [];

  const strategicData = comparison
    ? comparison.quotes
        .filter((q): q is typeof q & { totalPrice: number } => q.totalPrice !== null)
        .map(q => ({
          id: q.supplierId,
          fornecedor: q.supplierName,
          total: q.totalPrice,
          lead_time: q.deliveryDays,
          rating: q.rating,
        }))
    : [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Scale className="h-4 w-4" />
          Comparar Preços
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="dialog-desc" className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-primary" />
            Comparador de Preços
          </DialogTitle>
          <DialogDescription id="dialog-desc">
            Compare preços e condições de múltiplos fornecedores
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {/* Search Form */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <Label htmlFor="product">Produto Base</Label>
              <Select 
                value={selectedProductId || ""} 
                onValueChange={(v) => {
                  setSelectedProductId(v);
                  const p = opcoes.find(prod => prod.id === v);
                  if (p) setProductName(p.nome);
                }}
              >
                <SelectTrigger id="product" className="mt-1">
                  <SelectValue placeholder={carregandoCatalogo ? "Carregando catálogo..." : "Selecione um produto do catálogo..."} />
                </SelectTrigger>
                <SelectContent>
                  {opcoes.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.codigo ? `${p.nome} (${p.codigo})` : p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {erroPim && catalogoPim.length === 0 && (
                <p className="mt-1 text-[10px] text-amber-500">
                  Catálogo do PIM indisponível — exibindo a lista local.
                </p>
              )}
            </div>
            <div className="md:col-span-3">
              <Label htmlFor="manual-product">Ou busca manual</Label>
              <Input
                id="manual-product"
                placeholder="Nome do produto..."
                value={productName}
                onChange={(e) => {
                  setProductName(e.target.value);
                  if (selectedProductId) setSelectedProductId(null);
                }}
                className="mt-1"
              />
            </div>
            <div className="w-32">
              <Label htmlFor="qty">Quantidade</Label>
              <Input
                id="qty"
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleCompare} disabled={loading} aria-label="Executar comparação">
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Results */}
          {comparison && (
            <ScrollArea className="flex-1">
              <div className="space-y-6 pr-4">
                {/* Catalogo canonico do produto (PIM / Promo Gifts V4) */}
                {pimProduto && (
                  <Card className="border-primary/25 bg-primary/[0.03]">
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <ListChecks className="h-4 w-4 text-primary" />
                        Catálogo Promo Gifts V4
                        <Badge variant="outline" className="text-[9px] font-mono">{pimProduto.sku}</Badge>
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {pimProduto.supplier_name}
                        {pimProduto.price_updated_at
                          ? ` · preço atualizado em ${new Date(pimProduto.price_updated_at).toLocaleDateString('pt-BR')}`
                          : ''}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Custo unitário</span>
                        <p className="font-semibold">
                          {pimProduto.cost_price === null ? 'sem dado' : formatCurrency(pimProduto.cost_price)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Lead time</span>
                        <p className="font-semibold">
                          {pimProduto.lead_time_days === null ? 'sem dado' : `${pimProduto.lead_time_days} dias`}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Estoque</span>
                        <p className="font-semibold">
                          {pimProduto.is_stockout ? 'sem estoque' : (pimProduto.stock_quantity ?? 'sem dado')}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Pedido mínimo</span>
                        <p className="font-semibold">
                          {pimProduto.min_order_quantity ?? pimProduto.min_quantity ?? 'sem dado'}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Strategic Planning Console */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <Label className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em]">Análise Estratégica de Aquisição</Label>
                    <Badge variant="outline" className="text-[8px] font-black uppercase border-violet-500/30 text-violet-400 gap-1.5 px-3 py-1 bg-violet-500/5">
                      <Brain className="w-3 h-3" /> IA Advisor Ativo
                    </Badge>
                  </div>
                  <StrategicQuoteTable
                    cotacoes={strategicData as unknown as Parameters<typeof StrategicQuoteTable>[0]['cotacoes']}
                    quantidade={parseInt(quantity, 10) || 100}
                    onSelecionar={handleSelecionarEstrategia}
                  />
                </div>

                {selectedQuotes.length >= 2 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-6 rounded-[2rem] bg-gradient-to-br from-violet-600/20 via-violet-600/5 to-transparent border border-violet-500/20 backdrop-blur-3xl shadow-2xl relative overflow-hidden group"
                  >
                    <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-[0.1] transition-opacity">
                      <ListChecks className="w-32 h-32 text-violet-400" />
                    </div>
                    
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center shadow-lg">
                          <Brain className="w-7 h-7 text-violet-400" />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-white uppercase tracking-tighter">Planejamento de Aquisição em Lote</h3>
                          <p className="text-[10px] text-zinc-400 font-bold mt-1 uppercase leading-tight tracking-widest">
                            Consolidando {selectedQuotes.length} fornecedores para otimização de custos e prazos
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Média do Lote</p>
                          <p className="text-xl font-black text-white tracking-tight">
                            {selectedQuotes.length ? (
                              formatCurrency(comparison.quotes.filter(q => selectedQuotes.includes(q.supplierId)).reduce((sum, q) => sum + (q.totalPrice ?? 0), 0) / selectedQuotes.length)
                            ) : '—'}
                          </p>
                        </div>
                        <Separator orientation="vertical" className="h-10 bg-white/10" />
                        <Button 
                          className="h-12 px-6 rounded-xl bg-white text-black hover:bg-zinc-200 font-black text-[10px] uppercase tracking-widest gap-2 shadow-xl shadow-white/10"
                          onClick={() => {
                            sonnerToast.success("Plano de Compra Gerado", {
                              description: "A IA está consolidando os dados para a diretoria.",
                            });
                          }}
                        >
                          Gerar Plano Final
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}

                <Separator className="bg-white/5" />

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Card className="bg-success/5 dark:bg-success/15 border-success/20 dark:border-success/30">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-success dark:text-success mb-1">
                        <TrendingDown className="h-4 w-4" />
                        <span className="text-xs font-medium">Melhor Preço</span>
                      </div>
                      <p className="font-semibold truncate">{comparison.bestPrice ?? '—'}</p>
                      <p className="text-sm text-muted-foreground">
                        {comparison.priceRange
                          ? formatCurrency(comparison.priceRange.min)
                          : 'Sem preco registrado'}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-info/5 dark:bg-blue-900/20 border-info/20 dark:border-info/30">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-info dark:text-info mb-1">
                        <Truck className="h-4 w-4" />
                        <span className="text-xs font-medium">Entrega Mais Rápida</span>
                      </div>
                      <p className="font-semibold truncate">{comparison.bestDelivery ?? '—'}</p>
                      <p className="text-sm text-muted-foreground">
                        {(() => {
                          const d = comparison.quotes.find(q => q.supplierName === comparison.bestDelivery)?.deliveryDays;
                          return d === null || d === undefined ? 'Prazo nao cadastrado' : `${d} dias`;
                        })()}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 mb-1">
                        <Star className="h-4 w-4" />
                        <span className="text-xs font-medium">Melhor Custo-Benefício</span>
                      </div>
                      <p className="font-semibold truncate">{comparison.bestOverall ?? '—'}</p>
                      <p className="text-sm text-muted-foreground">Recomendado</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Price Chart */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Comparativo de Preços</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[180px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis type="number" tickFormatter={(v) => formatCurrencyCompact(Number(v))} className="text-xs" />
                          <YAxis dataKey="name" type="category" width={100} className="text-xs" />
                          <Tooltip
                            formatter={(value) => [formatCurrency(Number(value)), 'Total']}
                            contentStyle={{
                              backgroundColor: 'hsl(var(--card))',
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '8px',
                            }}
                          />
                          <Bar dataKey="price" radius={[0, 4, 4, 0]}>
                            {chartData.map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={entry.recommended ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.3)'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Quotes Table */}
                <Card className="border-white/5 bg-white/[0.02]">
                  <CardHeader className="pb-4 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-sm">Cotações Detalhadas</CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold tracking-widest mt-1">
                        Selecione fornecedores para disparar cotações em massa via IA
                      </CardDescription>
                    </div>
                    {selectedQuotes.length > 0 && (
                      <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-2">
                        <Button 
                          size="sm" 
                          variant="secondary" 
                          className="h-8 rounded-lg bg-violet-600 text-white hover:bg-violet-500 font-bold text-[10px] uppercase tracking-widest gap-2"
                          onClick={() => {
                            // AUD-07: aqui só saía um toast dizendo que as cotações tinham
                            // sido disparadas — nenhuma linha era gravada. Agora leva o RFx
                            // para o wizard com produto, quantidade e fornecedores
                            // selecionados pré-preenchidos.
                            const nomeProduto = selectedProductId
                              ? opcoes.find(p => p.id === selectedProductId)?.nome || productName
                              : productName;
                            const params = new URLSearchParams({
                              fornecedores: selectedQuotes.join(','),
                              produto: nomeProduto,
                              quantidade: String(parseInt(quantity, 10) || ''),
                            });
                            navigate(`/sourcing/novo?${params.toString()}`);
                          }}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Disparar RFQ ({selectedQuotes.length})
                        </Button>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table aria-label="Tabela de dados">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-white/5">
                          <TableHead className="w-[50px]">
                            <Checkbox 
                              checked={selectedQuotes.length === comparison.quotes.length}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedQuotes(comparison.quotes.map(q => q.supplierId));
                                } else {
                                  setSelectedQuotes([]);
                                }
                              }}
                            />
                          </TableHead>
                          <TableHead>Fornecedor</TableHead>
                          <TableHead className="text-right">Preço Unit.</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-center">Entrega</TableHead>
                          <TableHead>Pagamento</TableHead>
                          <TableHead className="text-center">Rating</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {comparison.quotes.map((quote, index) => (
                          <TableRow key={quote.supplierId} className={cn(quote.recommended ? 'bg-primary/5' : '', "border-white/5 hover:bg-white/[0.03]")}>
                            <TableCell>
                              <Checkbox 
                                checked={selectedQuotes.includes(quote.supplierId)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setSelectedQuotes(prev => [...prev, quote.supplierId]);
                                  } else {
                                    setSelectedQuotes(prev => prev.filter(id => id !== quote.supplierId));
                                  }
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {quote.recommended && (
                                  <Badge variant="default" className="text-[10px] px-1">
                                    Melhor
                                  </Badge>
                                )}
                                <span className="font-medium">{quote.supplierName}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              {quote.unitPrice === null ? <span className="text-muted-foreground">—</span> : formatCurrency(quote.unitPrice)}
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                              {quote.totalPrice === null ? (
                                <span className="text-xs text-muted-foreground">Sem preco</span>
                              ) : (
                                <>
                                  {quote.savings !== null && quote.savings > 0 ? (
                                    <span className="text-xs text-destructive block">
                                      +{formatCurrency(quote.savings)}
                                    </span>
                                  ) : null}
                                  {formatCurrency(quote.totalPrice)}
                                </>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                <Clock className="h-3 w-3 text-muted-foreground" />
                                {quote.deliveryDays === null ? '—' : `${quote.deliveryDays}d`}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{quote.paymentTerms ?? '—'}</TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                <Star className="h-3 w-3 text-warning fill-amber-500" />
                                {quote.rating === null ? '—' : quote.rating}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {/* Insights */}
                {comparison.insights?.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Insights</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-1">
                        {comparison.insights.map((insight, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                            {insight}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>
          )}

          {!comparison && !loading && (
            <div className="text-center py-12 text-muted-foreground">
              <Scale className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Pesquise um produto para comparar preços</p>
              <p className="text-sm">entre todos os fornecedores cadastrados</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
