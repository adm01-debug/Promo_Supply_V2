import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Database, ExternalLink, RefreshCw } from "lucide-react";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { STATUS_CONFIG, openExternalSpotUrl } from "./spotHelpers";
import { comRastreio, ultimaSincronizacao, type SpotPedidoEspelhoRow } from "./spotPedidosEspelho";

const LIMITE = 200;

export const fetchSpotPedidosEspelho = async (): Promise<SpotPedidoEspelhoRow[]> => {
  const { data, error } = await supabase
    .from("spot_pedidos")
    .select(
      "id, spot_order_id, status, data_pedido, valor_total, transportadora, codigo_rastreamento, " +
        "estimated_ship_date, detalhes_url, last_synced_at",
    )
    .order("data_pedido", { ascending: false, nullsFirst: false })
    .limit(LIMITE);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as SpotPedidoEspelhoRow[];
};

/**
 * Somente leitura. Mostra o espelho de pedidos que o cron spot-api-sync-orders-30min
 * grava em spot_pedidos (status, rastreio e previsão de envio), sem ir ao portal SPOT.
 */
export const SpotPedidosEspelhoPanel = () => {
  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["spot-pedidos-espelho"],
    queryFn: fetchSpotPedidosEspelho,
    staleTime: 60 * 1000,
  });

  const pedidos = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const ultima = useMemo(() => ultimaSincronizacao(pedidos), [pedidos]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" aria-hidden="true" />
            Espelho de pedidos sincronizado
          </CardTitle>
          <CardDescription>
            Cópia dos pedidos da conta SPOT atualizada a cada 30 minutos (últimos {LIMITE}). Somente leitura.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading || isRefetching}
          aria-label="Recarregar espelho de pedidos SPOT"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Recarregar
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler o espelho</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : pedidos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sem pedidos no espelho. A sincronização ainda não trouxe pedidos da conta SPOT.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground" data-testid="spot-espelho-resumo">
              {pedidos.length} pedido(s), {comRastreio(pedidos)} com código de rastreio. Última sincronização:{" "}
              {ultima ? formatDateTime(ultima) : "—"}.
            </p>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Pedido SPOT</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Transportadora</TableHead>
                    <TableHead>Rastreio</TableHead>
                    <TableHead>Previsão de envio</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pedidos.map((p) => {
                    const cfg = STATUS_CONFIG[p.status] || { variant: "outline" as const, label: p.status };
                    return (
                      <TableRow key={p.id}>
                        <TableCell><Badge variant={cfg.variant}>{cfg.label}</Badge></TableCell>
                        <TableCell className="font-mono font-medium">{p.spot_order_id}</TableCell>
                        <TableCell className="text-sm">{p.data_pedido ? formatDate(p.data_pedido) : "—"}</TableCell>
                        <TableCell className="text-right font-medium">
                          {p.valor_total && p.valor_total > 0 ? formatCurrency(p.valor_total) : "—"}
                        </TableCell>
                        <TableCell className="text-sm">{p.transportadora || "—"}</TableCell>
                        <TableCell>
                          {p.codigo_rastreamento
                            ? <Badge variant="outline" className="font-mono text-xs">{p.codigo_rastreamento}</Badge>
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {p.estimated_ship_date ? formatDate(p.estimated_ship_date) : "—"}
                        </TableCell>
                        <TableCell>
                          {p.detalhes_url ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openExternalSpotUrl(p.detalhes_url as string)}
                              aria-label="Abrir pedido no portal SPOT"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default SpotPedidosEspelhoPanel;
