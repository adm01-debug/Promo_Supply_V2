import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlugZap, RefreshCw } from "lucide-react";
import {
  filtrarEventos, fonteBase, resumoPorFonte, severidadeEvento,
  type FiltroEvento, type WebhookEventRow,
} from "./webhookEvents";

export const fetchWebhookEvents = async (): Promise<WebhookEventRow[]> => {
  const { data, error } = await supabase
    .from("webhook_events")
    .select("id, source, status, error_message, idempotency_key, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  return data ?? [];
};

const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

const selo = (status: string | null) => {
  const sev = severidadeEvento(status);
  if (sev === "falha") return <Badge variant="destructive">{status ?? "failed"}</Badge>;
  if (sev === "pendente") return <Badge variant="outline">{status ?? "pendente"}</Badge>;
  return <Badge variant="secondary">{status ?? "processed"}</Badge>;
};

const WebhookEventsPanel = () => {
  const [filtro, setFiltro] = useState<FiltroEvento>("todos");

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["webhook-events-painel"],
    queryFn: fetchWebhookEvents,
    staleTime: 60 * 1000,
  });

  // Guarda de lista: o painel vive dentro do HealthDashboard e nao pode derrubar a
  // pagina se a consulta devolver algo que nao seja lista de eventos.
  const eventos = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const fontes = useMemo(() => resumoPorFonte(eventos), [eventos]);
  const visiveis = useMemo(() => filtrarEventos(eventos, filtro), [eventos, filtro]);
  const falhas = useMemo(() => eventos.filter((e) => severidadeEvento(e.status) === "falha").length, [eventos]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <PlugZap className="h-5 w-5" aria-hidden="true" />
            Integrações recebidas
          </CardTitle>
          <CardDescription>
            Chamadas que entraram no sistema (punchout, sincronização de OS, fiscal) e o que cada
            uma devolveu. Só administradores leem esta tabela.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading || isRefetching}
          aria-label="Recarregar eventos de integração"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Recarregar
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler os eventos</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : eventos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma chamada de integração registrada.
          </p>
        ) : (
          <>
            {falhas > 0 ? (
              <Alert variant="destructive">
                <AlertTitle>{falhas} chamada(s) falharam</AlertTitle>
                <AlertDescription>
                  A integração que falhou não processou o que foi enviado. Veja a mensagem na
                  tabela abaixo.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Origem</TableHead>
                    <TableHead>Chamadas</TableHead>
                    <TableHead>Falhas</TableHead>
                    <TableHead>Pendentes</TableHead>
                    <TableHead>Última</TableHead>
                    <TableHead>Último erro</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fontes.map((f) => (
                    <TableRow key={f.fonte}>
                      <TableCell className="font-medium">{f.fonte}</TableCell>
                      <TableCell>{f.total}</TableCell>
                      <TableCell>
                        {f.falhas > 0 ? <Badge variant="destructive">{f.falhas}</Badge> : "0"}
                      </TableCell>
                      <TableCell>{f.pendentes}</TableCell>
                      <TableCell>{dataHora(f.ultimo)}</TableCell>
                      <TableCell className="max-w-[20rem] truncate text-xs">{f.ultimoErro ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex gap-2">
              {(["todos", "falha", "pendente"] as FiltroEvento[]).map((f) => (
                <Button
                  key={f}
                  variant={filtro === f ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltro(f)}
                >
                  {f === "todos" ? "Todas" : f === "falha" ? "Falhas" : "Pendentes"}
                </Button>
              ))}
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Origem</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Chave de idempotência</TableHead>
                    <TableHead>Mensagem</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiveis.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                        Nenhuma chamada nesta situação.
                      </TableCell>
                    </TableRow>
                  ) : visiveis.slice(0, 50).map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{dataHora(e.created_at)}</TableCell>
                      <TableCell>{fonteBase(e.source)}</TableCell>
                      <TableCell>{selo(e.status)}</TableCell>
                      <TableCell className="max-w-[14rem] truncate font-mono text-xs">
                        {e.idempotency_key ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-[20rem] truncate text-xs">{e.error_message ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {visiveis.length > 50 ? (
              <p className="text-xs text-muted-foreground">
                Mostrando as 50 chamadas mais recentes de {visiveis.length}.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default WebhookEventsPanel;
