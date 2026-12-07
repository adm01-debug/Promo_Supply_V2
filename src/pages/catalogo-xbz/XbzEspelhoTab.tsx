import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Database, History, RefreshCw, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatBRL, formatXbzDate, statusLogisticoLabel } from './xbzHelpers';
import { XbzHistoricoPedidoDialog } from './XbzHistoricoPedidoDialog';
import {
  ESPELHO_HORAS_LIMITE, espelhoDesatualizado, filtrarEspelho, resumoEspelho,
  statusEspelhoLinha, valorEspelho,
  type FiltroPagamentoEspelho, type XbzPedidoEspelho,
} from './xbzEspelho';

export const fetchEspelhoXbz = async (): Promise<XbzPedidoEspelho[]> => {
  const { data, error } = await supabase
    .from('xbz_pedidos')
    .select('pedido_numero, ordem_de_compra, data_emissao, id_status, status_logistico, lote_debito_status_cliente, pago, valor_total, nota_fiscal, entrega_tipo_nome, transportadora_nome, pronto_para_retirada, last_synced_at')
    .order('data_emissao', { ascending: false, nullsFirst: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
};

interface XbzEspelhoTabProps {
  showPrices: boolean;
}

export function XbzEspelhoTab({ showPrices }: XbzEspelhoTabProps) {
  const [busca, setBusca] = useState('');
  const [pagamento, setPagamento] = useState<FiltroPagamentoEspelho>('todos');
  const [historicoDe, setHistoricoDe] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['xbz-pedidos-espelho'],
    queryFn: fetchEspelhoXbz,
    staleTime: 5 * 60 * 1000,
  });

  const pedidos = useMemo(() => data ?? [], [data]);
  const resumo = useMemo(() => resumoEspelho(pedidos), [pedidos]);
  const visiveis = useMemo(() => filtrarEspelho(pedidos, { busca, pagamento }), [pedidos, busca, pagamento]);
  const velho = espelhoDesatualizado(resumo.ultimaSincronizacao);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" aria-hidden="true" />
            Espelho dos pedidos XBZ
          </CardTitle>
          <CardDescription>
            O que a sincronização automática (a cada 30 min) já gravou no banco. Funciona com a
            XBZ fora do ar e mostra nota fiscal, transportadora e retirada — que a consulta ao
            vivo não traz.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading || isRefetching}
          aria-label="Recarregar espelho dos pedidos XBZ"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} aria-hidden="true" />
          Recarregar
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler o espelho</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : pedidos.length === 0 ? (
          <Alert>
            <AlertTitle>Nenhum pedido espelhado</AlertTitle>
            <AlertDescription>
              A sincronização ainda não gravou pedidos desta empresa. Confira a credencial XBZ e
              aguarde o próximo ciclo de 30 minutos.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {velho ? (
              <Alert variant="destructive">
                <AlertTitle>Espelho atrasado</AlertTitle>
                <AlertDescription>
                  Última sincronização em {formatXbzDate(resumo.ultimaSincronizacao)} — mais de{' '}
                  {ESPELHO_HORAS_LIMITE}h. Os números abaixo podem estar velhos.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {([
                ['Pedidos', resumo.total],
                ['Pagos', resumo.pagos],
                ['Pendentes', resumo.pendentes],
                ['Prontos p/ retirada', resumo.prontosParaRetirada],
                ['Com nota fiscal', resumo.comNotaFiscal],
              ] as Array<[string, number]>).map(([label, value]) => (
                <div key={label} className="rounded-lg border border-border p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-2xl font-semibold">{value}</p>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              Sincronizado em {formatXbzDate(resumo.ultimaSincronizacao)}
              {showPrices ? ` · total espelhado ${formatBRL(resumo.valorTotal)}` : ''}
            </p>

            <div className="flex flex-wrap gap-4">
              <div className="relative flex-1 min-w-[16rem]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pedido, ordem de compra ou nota fiscal"
                  className="pl-9"
                  aria-label="Filtrar pedidos espelhados"
                />
              </div>
              <Select value={pagamento} onValueChange={(v) => setPagamento(v as FiltroPagamentoEspelho)}>
                <SelectTrigger className="w-48" aria-label="Filtro de pagamento">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="pago">Pagos</SelectItem>
                  <SelectItem value="pendente">Pendentes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Ordem de compra</TableHead>
                    <TableHead>Emissão</TableHead>
                    <TableHead>Status logístico</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead>Nota fiscal</TableHead>
                    <TableHead>Entrega</TableHead>
                    {showPrices ? <TableHead className="text-right">Total</TableHead> : null}
                    <TableHead className="text-right">Histórico</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiveis.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={showPrices ? 9 : 8} className="py-6 text-center text-sm text-muted-foreground">
                        Nenhum pedido espelhado corresponde aos filtros.
                      </TableCell>
                    </TableRow>
                  ) : visiveis.map((p, i) => (
                    <TableRow key={`${p.pedido_numero ?? 'sem-numero'}-${i}`}>
                      <TableCell className="font-medium">{p.pedido_numero ?? '—'}</TableCell>
                      <TableCell className="max-w-[14rem] truncate">{p.ordem_de_compra ?? '—'}</TableCell>
                      <TableCell>{formatXbzDate(p.data_emissao)}</TableCell>
                      <TableCell>
                        {statusEspelhoLinha(p.status_logistico) || statusLogisticoLabel(p.id_status, null)}
                        {p.pronto_para_retirada ? (
                          <Badge variant="outline" className="ml-2">Pronto p/ retirada</Badge>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.pago === true ? 'default' : 'destructive'}>
                          {p.lote_debito_status_cliente ?? (p.pago === true ? 'PAGO' : 'PENDENTE')}
                        </Badge>
                      </TableCell>
                      <TableCell>{p.nota_fiscal?.trim() || '—'}</TableCell>
                      <TableCell>
                        {p.entrega_tipo_nome ?? '—'}
                        {p.transportadora_nome ? ` · ${p.transportadora_nome}` : ''}
                      </TableCell>
                      {showPrices ? (
                        <TableCell className="text-right">{formatBRL(valorEspelho(p.valor_total))}</TableCell>
                      ) : null}
                      <TableCell className="text-right">
                        {p.pedido_numero ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setHistoricoDe(p.pedido_numero)}
                            aria-label={`Ver histórico de status do pedido ${p.pedido_numero}`}
                          >
                            <History className="mr-2 h-4 w-4" aria-hidden="true" />
                            Ver
                          </Button>
                        ) : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
      <XbzHistoricoPedidoDialog pedidoNumero={historicoDe} onClose={() => setHistoricoDe(null)} />
    </Card>
  );
}
