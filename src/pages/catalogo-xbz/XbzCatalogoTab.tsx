import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCw, Search, ShoppingCart, WifiOff } from 'lucide-react';
import { useXbzIntegration } from '@/hooks/useXbzIntegration';
import { invokeBridgeSelect } from '@/hooks/useCatalogoPim';
import { formatBRL, isBuscaValida, XBZ_BUSCA_MIN } from './xbzHelpers';
import { lerCatalogoXbzNoPim, XBZ_PIM_LIMITE, type XbzProdutoPim } from './xbzCatalogoPim';

interface XbzCatalogoTabProps {
  canAddToCart: boolean;
  showPrices: boolean;
  onCartChanged?: () => void;
}

export function XbzCatalogoTab({ canAddToCart, showPrices, onCartChanged }: XbzCatalogoTabProps) {
  // Etapa 166: o catalogo vem do PIM (view v_compras_catalogo via
  // external-db-bridge), nao mais dos endpoints de catalogo da XBZ -- o AGENTS.md
  // proibe raspar catalogo de fornecedor. O que continua na API da XBZ e so
  // transacao: `adicionarItem` (carrinho), pedido, portador e status.
  const { loading: carrinhoOcupado, adicionarItem } = useXbzIntegration();
  const [term, setTerm] = useState('');
  /** Termo efetivamente consultado -- muda so no clique/Enter, nao a cada tecla. */
  const [termoBuscado, setTermoBuscado] = useState<string | null>(null);

  const buscaValida = isBuscaValida(term);

  const consulta = useQuery({
    queryKey: ['xbz-catalogo-pim', termoBuscado],
    enabled: termoBuscado !== null,
    staleTime: 5 * 60 * 1000,
    queryFn: () => lerCatalogoXbzNoPim(termoBuscado ?? '', invokeBridgeSelect),
  });

  const produtos: XbzProdutoPim[] = consulta.data ?? [];
  const searched = termoBuscado !== null && !consulta.isFetching;
  const loading = consulta.isFetching;
  const erroPim = consulta.isError;

  const handleSearch = useCallback(() => {
    if (!isBuscaValida(term)) return;
    setTermoBuscado(term.trim());
    void consulta.refetch();
  }, [term, consulta]);

  const handleAdd = useCallback(async (produto: XbzProdutoPim) => {
    if (!produto.podeComprar) return;
    const added = await adicionarItem(produto.id, produto.vendaMinima);
    if (added !== null) onCartChanged?.();
  }, [adicionarItem, onCartChanged]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Catálogo XBZ</CardTitle>
        <CardDescription>
          Busca com ao menos {XBZ_BUSCA_MIN} caracteres, por nome <strong>ou código</strong>.
          O catálogo vem do PIM (Promo Gifts V4), não do portal da XBZ. Resultados
          limitados a {XBZ_PIM_LIMITE}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-4">
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void handleSearch(); }}
            placeholder="Buscar por nome ou código amigável (ex.: caneta, 12487)"
            aria-label="Buscar produtos na XBZ"
          />
          <Button onClick={handleSearch} disabled={loading || !buscaValida}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="mr-2 h-4 w-4" aria-hidden="true" />}
            Buscar
          </Button>
        </div>

        {erroPim ? (
          <div
            role="status"
            className="flex items-start gap-4 rounded-md border border-warning/40 bg-warning/10 p-4"
          >
            <WifiOff className="mt-1 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div className="flex-1 text-sm">
              <Badge variant="outline" className="mr-4 border-warning/50 text-warning">
                Catálogo indisponível
              </Badge>
              <span className="text-muted-foreground">
                Não foi possível ler o catálogo no PIM agora. Nada é exibido de propósito:
                preço e estoque vencidos em tela de compras viram pedido errado.
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSearch}
              disabled={loading}
              aria-label="Tentar ler o catálogo novamente"
            >
              <RefreshCw className={loading ? 'mr-2 h-4 w-4 animate-spin' : 'mr-2 h-4 w-4'} aria-hidden="true" />
              Tentar novamente
            </Button>
          </div>
        ) : null}




        {searched && produtos.length === 0 && !loading ? (
          <p className="text-sm text-muted-foreground">
            Nenhum produto encontrado no catálogo do PIM para este termo — tente o nome ou o código do produto.
          </p>
        ) : null}

        {produtos.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Cor</TableHead>
                {showPrices ? <TableHead className="text-right">Preço</TableHead> : null}
                <TableHead className="text-right">Estoque</TableHead>
                <TableHead className="text-right">Mín. / Múltiplo</TableHead>
                <TableHead>Disponibilidade</TableHead>
                {canAddToCart ? <TableHead className="w-24" /> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {produtos.map((v) => (
                <TableRow key={`${v.id}-${v.sku}-${v.cor ?? ''}`}>
                  <TableCell>
                    <span className="font-medium">{v.nome}</span>
                    <span className="block text-xs text-muted-foreground">{v.sku}</span>
                  </TableCell>
                  <TableCell>{v.cor ?? '—'}</TableCell>
                  {showPrices ? (
                    <TableCell className="text-right">{formatBRL(v.preco)}</TableCell>
                  ) : null}
                  <TableCell className="text-right">
                    {v.quantidade === null ? '—' : v.quantidade.toLocaleString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-right">
                    {v.vendaMinima} / {v.multiplos}
                  </TableCell>
                  <TableCell>
                    <Badge variant={v.disponivel.toUpperCase() === 'SIM' ? 'default' : 'secondary'}>
                      {v.disponivel}
                    </Badge>
                  </TableCell>
                  {canAddToCart ? (
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAdd(v)}
                        disabled={carrinhoOcupado || !v.podeComprar}
                        title={v.podeComprar ? undefined : 'O PIM não tem o código da XBZ para este item, então o carrinho da XBZ não o aceita'}
                        aria-label={`Adicionar ${v.nome} ao carrinho XBZ`}
                      >
                        <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </CardContent>
    </Card>
  );
}
