import { useState, useEffect, useCallback, useRef } from 'react';
import { useSpotIntegration, SpotOrder, SpotCartItem, SpotFinancialDoc, SpotCheckoutInfo } from '@/hooks/useSpotIntegration';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from '@/lib/feedbackToast';
import {
  Search, ShoppingCart, Package, FileText, CreditCard, Loader2, Plug, Trash2, RefreshCw, Minus, Plus,
  ExternalLink, AlertTriangle, CheckCircle2
} from 'lucide-react';

import { STATUS_CONFIG, openExternalSpotUrl, proximaQuantidadeCarrinho } from './spotHelpers';
import { formatCurrency } from "@/lib/utils";
import { SpotFinancialTab } from './SpotFinancialTab';
import { SpotCatalogTab } from './SpotCatalogTab';
import { SpotSyncPanel } from './SpotSyncPanel';
import { SpotPedidosEspelhoPanel } from './SpotPedidosEspelhoPanel';

const CatalogoSpot = () => {
  const { loading, testConnection, getCart, getOrders, getFinancialDocs, addToCart, removeFromCart, updateCartQuantity, getCheckoutInfo } = useSpotIntegration();
  const [activeTab, setActiveTab] = useState('catalogo');
  const [cart, setCart] = useState<{ items: SpotCartItem[]; total: number; itemCount: number } | null>(null);
  const [orders, setOrders] = useState<SpotOrder[]>([]);
  const [financialDocs, setFinancialDocs] = useState<{ documents: SpotFinancialDoc[]; hasOverdue: boolean } | null>(null);
  const [connected, setConnected] = useState(false);
  const [orderYear, setOrderYear] = useState(new Date().getFullYear().toString());
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutInfo, setCheckoutInfo] = useState<SpotCheckoutInfo | null>(null);
  const mountedRef = useRef(true);

  // Track mounted state
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Sem teste de conexao no mount: a acao `login` do spot-proxy depende dos
  // secrets SPOT_USERNAME/SPOT_PASSWORD, que NAO existem no projeto oficial
  // (18 secrets, medidos em 02/12/2026), entao ela lancava "Credenciais SPOT
  // nao configuradas" e o `withLoading` do hook mostrava
  // `toast.error('Erro SPOT: ...')` a CADA carregamento desta tela.
  // O badge nasce "Desconectado", que e a verdade, e quem quiser tentar usa o
  // botao de reconectar (`handleReconnect`). Desligar a via de login do portal
  // e trabalho da rodada D-3, que o dono decidiu adiar
  // (docs/planos/PLANO_PROMO_SUPPLY_SO_COMPRAS_CATALOGO_NO_PROMO_GIFTS.md:156,408).


  const loadCart = useCallback(async () => {
    const data = await getCart();
    if (mountedRef.current && data) setCart(data);
  }, [getCart]);

  const loadOrders = useCallback(async () => {
    const data = await getOrders(orderYear);
    if (mountedRef.current && data) setOrders(data.orders);
  }, [getOrders, orderYear]);

  const loadFinancial = useCallback(async () => {
    const data = await getFinancialDocs();
    if (mountedRef.current && data) setFinancialDocs(data);
  }, [getFinancialDocs]);

  const handleAddToCart = useCallback(async (productId: string, quantity: number) => {
    if (!productId) {
      toast.error('Não foi possível identificar o produto SPOT para adicionar ao carrinho');
      return;
    }

    await addToCart(productId, quantity, '0', '0');
    if (mountedRef.current) void loadCart();
  }, [addToCart, loadCart]);

  const handleRemoveFromCart = useCallback(async (groupId: string) => {
    await removeFromCart(groupId);
    if (mountedRef.current) loadCart();
  }, [removeFromCart, loadCart]);

  // QA-165 / L03: `updateCartQuantity` e a acao `updateCartQty` da edge existiam, mas
  // a aba nao tinha controle nenhum -- para mudar de 1 para 10 era remover e adicionar
  // de novo. A regra fica em `proximaQuantidadeCarrinho`, testada em separado.
  const handleAlterarQuantidade = useCallback(async (item: SpotCartItem, delta: number) => {
    const nova = proximaQuantidadeCarrinho(item.quantity, delta, item.stockAvailable);
    if (nova === null) return;
    const ok = await updateCartQuantity(item.groupId, nova);
    if (!mountedRef.current) return;
    if (!ok) {
      toast.error('Nao foi possivel alterar a quantidade no carrinho SPOT');
      return;
    }
    loadCart();
  }, [updateCartQuantity, loadCart]);

  const handleReconnect = useCallback(async () => {
    const d = await testConnection();
    if (mountedRef.current && d?.success) setConnected(true);
  }, [testConnection]);

  const handleOpenCheckout = useCallback(async () => {
    const data = await getCheckoutInfo();
    if (!mountedRef.current) return;
    if (!data) return; // erro já exibido pelo hook
    setCheckoutInfo(data);
    setCheckoutOpen(true);
  }, [getCheckoutInfo]);

  const handleConfirmCheckout = useCallback(() => {
    if (!checkoutInfo?.checkoutUrl) {
      toast.error('SPOT não retornou a página de finalização do pedido');
      return;
    }
    // O fechamento do pedido acontece no portal do fornecedor: enviamos o usuário
    // para a página de destino com o carrinho já montado no backend.
    openExternalSpotUrl(checkoutInfo.checkoutUrl);
    setCheckoutOpen(false);
    toast.success('Finalize o pedido na página da SPOT que foi aberta');
  }, [checkoutInfo]);

  return (
    
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">SPOT / Stricker</h1>
            <p className="text-muted-foreground mt-1">
              Catálogo de brindes promocionais — Integração direta
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={connected ? 'default' : 'destructive'} className="gap-1.5 py-1.5">
              {connected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {connected ? 'Conectado' : 'Desconectado'}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReconnect}
              disabled={loading}
            >
              <Plug className="w-4 h-4 mr-2" />
              Reconectar
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 max-w-2xl">
            <TabsTrigger value="catalogo" className="gap-2">
              <Search className="w-4 h-4" />
              Catálogo
            </TabsTrigger>
            <TabsTrigger value="carrinho" className="gap-2" onClick={loadCart}>
              <ShoppingCart className="w-4 h-4" />
              Carrinho
              {cart && cart.itemCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{cart.itemCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="pedidos" className="gap-2" onClick={loadOrders}>
              <Package className="w-4 h-4" />
              Pedidos
            </TabsTrigger>
            <TabsTrigger value="financeiro" className="gap-2" onClick={loadFinancial}>
              <CreditCard className="w-4 h-4" />
              Financeiro
            </TabsTrigger>
          </TabsList>

          {/* CATÁLOGO — servido pelo cache da API oficial */}
          <TabsContent value="catalogo" className="space-y-4">
            <SpotSyncPanel />
            <SpotCatalogTab onAddToCart={handleAddToCart} disabled={loading} />
          </TabsContent>


          {/* CARRINHO */}
          <TabsContent value="carrinho" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5" />
                    Carrinho SPOT
                  </CardTitle>
                  <CardDescription>
                    {cart ? `${cart.itemCount} item(s) — Total: ${formatCurrency(cart.total)}` : 'Carregando...'}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={loadCart} disabled={loading}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              </CardHeader>
              <CardContent>
                {loading && !cart ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : cart && cart.items.length > 0 ? (
                  <Table aria-label="Tabela de dados">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Referência</TableHead>
                        <TableHead className="text-center">Quantidade</TableHead>
                        <TableHead className="text-right">Preço Unit.</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cart.items.map((item) => (
                        <TableRow key={item.groupId || item.ref}>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">{item.ref}</Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-7 w-7"
                                aria-label={`Diminuir quantidade de ${item.ref}`}
                                disabled={loading || proximaQuantidadeCarrinho(item.quantity, -1, item.stockAvailable) === null}
                                onClick={() => handleAlterarQuantidade(item, -1)}
                              >
                                <Minus className="w-3 h-3" />
                              </Button>
                              <span className="min-w-8 text-sm font-medium tabular-nums">{item.quantity ?? 1}</span>
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-7 w-7"
                                aria-label={`Aumentar quantidade de ${item.ref}`}
                                disabled={loading || proximaQuantidadeCarrinho(item.quantity, 1, item.stockAvailable) === null}
                                onClick={() => handleAlterarQuantidade(item, 1)}
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(item.unitPrice)}
                          </TableCell>
                          <TableCell className="text-right">{item.stockAvailable}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleRemoveFromCart(item.groupId)}
                              disabled={loading}
                            >
                              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>Carrinho vazio</p>
                    <p className="text-sm mt-1">Busque produtos no catálogo e adicione ao carrinho</p>
                  </div>
                )}

                {cart && cart.items.length > 0 && (
                  <>
                    <Separator className="my-4" />
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold">
                        Total: {formatCurrency(cart.total)}
                      </span>
                      <Button onClick={handleOpenCheckout} disabled={loading}>
                        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CreditCard className="w-4 h-4 mr-2" />}
                        Finalizar Pedido
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* PEDIDOS */}
          <TabsContent value="pedidos" className="space-y-4">
            <SpotPedidosEspelhoPanel />
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="w-5 h-5" />
                    Pedidos SPOT
                  </CardTitle>
                  <CardDescription>
                    Acompanhamento de todos os pedidos da conta
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={orderYear}
                    onChange={e => setOrderYear(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {[2026, 2025, 2024].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading}>
                    <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Sincronizar
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loading && orders.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : orders.length > 0 ? (
                  <Table aria-label="Tabela de dados">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead>Nº</TableHead>
                        <TableHead>Ref. Cliente</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead>Transportadora</TableHead>
                        <TableHead>Rastreio</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.map(order => {
                        const statusCfg = STATUS_CONFIG[order.status] || { variant: 'outline' as const, label: order.status };
                        return (
                          <TableRow key={order.id}>
                            <TableCell>
                              <Badge variant={statusCfg.variant}>
                                {statusCfg.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono font-medium">{order.id}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{order.reference || '—'}</TableCell>
                            <TableCell className="text-sm">
                              {order.date ? new Date(order.date).toLocaleDateString('pt-BR') : '—'}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {order.total > 0 ? formatCurrency(order.total) : '—'}
                            </TableCell>
                            <TableCell className="text-sm">{order.carrier || '—'}</TableCell>
                            <TableCell>
                              {order.tracking ? (
                                <Badge variant="outline" className="font-mono text-xs">{order.tracking}</Badge>
                              ) : '—'}
                            </TableCell>
                            <TableCell>
                              {order.detailsUrl && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openExternalSpotUrl(order.detailsUrl)}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>Nenhum pedido encontrado para {orderYear}</p>
                    <Button variant="outline" className="mt-3" onClick={loadOrders}>
                      Carregar Pedidos
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Status Legend */}
            <Card>
              <CardContent className="pt-4">
                <h4 className="text-sm font-medium mb-3">Legenda de Status</h4>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(STATUS_CONFIG).map(([status, cfg]) => (
                    <Badge key={status} variant={cfg.variant} className="text-xs">
                      {cfg.label}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* FINANCEIRO */}
          <TabsContent value="financeiro">
            <SpotFinancialTab financialDocs={financialDocs} loading={loading} onRefresh={loadFinancial} />
          </TabsContent>
        </Tabs>

        <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Finalizar pedido SPOT</DialogTitle>
              <DialogDescription>
                O carrinho será montado no portal da SPOT. A confirmação final do pedido é feita lá.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="rounded-md border p-3 space-y-1">
                <p className="text-sm text-muted-foreground">Total do carrinho</p>
                <p className="text-xl font-bold">{formatCurrency(cart?.total ?? 0)}</p>
                <p className="text-xs text-muted-foreground">
                  {cart?.itemCount ?? 0} {(cart?.itemCount ?? 0) === 1 ? 'item' : 'itens'}
                </p>
              </div>

              {checkoutInfo && checkoutInfo.addresses.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Endereços cadastrados na SPOT</p>
                  <ul className="space-y-1">
                    {checkoutInfo.addresses.map(addr => (
                      <li key={addr.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{addr.label}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">
                    O endereço de entrega é escolhido na página da SPOT.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>Nenhum endereço de entrega retornado pela SPOT. Confirme no portal.</span>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setCheckoutOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleConfirmCheckout} disabled={!checkoutInfo?.checkoutUrl}>
                <ExternalLink className="w-4 h-4 mr-2" />
                Abrir página da SPOT
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    
  );
};

export default CatalogoSpot;
