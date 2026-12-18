import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio, RefreshCw, RotateCcw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { toast } from "@/lib/feedbackToast";
import {
  estadoDoDestino,
  idadeCurta,
  numero,
  podeReenfileirarEntrega,
  podeReenfileirarLegado,
  resumoFila,
  resumoLegado,
  type EstadoDestino,
  type FilaSaudeRow,
  type FilaTravadaRow,
  type OutboxLegadaRow,
} from "./filaEventos";

type Resposta<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

// `types.ts` é gerado pelo types-sync.yml e só ganha as RPCs depois do apply da migration
// 20261220090000 -- daí os casts, no mesmo padrão do useComprovantesFornecedor.
const chamarRpc = <T,>(fn: string, args: Record<string, unknown> = {}) =>
  (supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): Resposta<T> }).rpc(fn, args);

export const fetchSaudeFila = async (): Promise<FilaSaudeRow[]> => {
  const { data, error } = await chamarRpc<FilaSaudeRow[]>("admin_fila_eventos_saude");
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
};

export const fetchTravadas = async (): Promise<FilaTravadaRow[]> => {
  const { data, error } = await chamarRpc<FilaTravadaRow[]>("admin_fila_eventos_travadas", { p_limite: 50 });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
};

export const fetchOutboxLegada = async (): Promise<OutboxLegadaRow[]> => {
  const { data, error } = await supabase
    .from("integration_outbox")
    .select("id, target, endpoint, status, retries, next_attempt_at, last_error, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as OutboxLegadaRow[];
};

const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

const selo = (estado: EstadoDestino) => {
  if (estado === "alerta") return <Badge variant="destructive">parada</Badge>;
  if (estado === "atencao") return <Badge variant="outline">atenção</Badge>;
  return <Badge variant="secondary">em dia</Badge>;
};

const FilaEventosPanel = () => {
  const queryClient = useQueryClient();
  const [reenfileirando, setReenfileirando] = useState<string | null>(null);

  const saude = useQuery({ queryKey: ["fila-eventos-saude"], queryFn: fetchSaudeFila, staleTime: 60 * 1000 });
  const travadas = useQuery({ queryKey: ["fila-eventos-travadas"], queryFn: fetchTravadas, staleTime: 60 * 1000 });
  const legada = useQuery({ queryKey: ["fila-eventos-legada"], queryFn: fetchOutboxLegada, staleTime: 60 * 1000 });

  const linhasSaude = useMemo(() => (Array.isArray(saude.data) ? saude.data : []), [saude.data]);
  const linhasTravadas = useMemo(() => (Array.isArray(travadas.data) ? travadas.data : []), [travadas.data]);
  const linhasLegada = useMemo(() => (Array.isArray(legada.data) ? legada.data : []), [legada.data]);
  const resumo = useMemo(() => resumoFila(linhasSaude), [linhasSaude]);
  const resumoLeg = useMemo(() => resumoLegado(linhasLegada), [linhasLegada]);
  const mortosLegado = useMemo(() => linhasLegada.filter(podeReenfileirarLegado), [linhasLegada]);

  const recarregar = () => {
    void saude.refetch();
    void travadas.refetch();
    void legada.refetch();
  };

  const reenfileirar = async (chave: string, fn: string, args: Record<string, unknown>) => {
    setReenfileirando(chave);
    try {
      const { data, error } = await chamarRpc<{ reenfileirado: boolean; status_anterior: string }>(fn, args);
      if (error) throw new Error(error.message);
      if (data?.reenfileirado === false) toast.info("Este evento já foi entregue. Nada foi alterado.");
      else toast.success("Evento devolvido para a fila. O worker tenta no próximo ciclo.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["fila-eventos-saude"] }),
        queryClient.invalidateQueries({ queryKey: ["fila-eventos-travadas"] }),
        queryClient.invalidateQueries({ queryKey: ["fila-eventos-legada"] }),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro desconhecido";
      logger.error("Falha ao reenfileirar evento", { fn, args, error: msg });
      toast.error("Não foi possível reenfileirar: " + msg);
    } finally {
      setReenfileirando(null);
    }
  };

  const carregando = saude.isRefetching || travadas.isRefetching || legada.isRefetching;

  const cabecalho = (
    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
      <div>
        <CardTitle className="flex items-center gap-2">
          <Radio className="h-5 w-5 text-primary" aria-hidden="true" />
          Fila de eventos de integração
        </CardTitle>
        <CardDescription>
          Eventos que o Supply publica para os outros sistemas (Champions, Finance, Zapp). Entrega morta
          não é tentada de novo sozinha: só volta para a fila por aqui.
        </CardDescription>
      </div>
      <Button size="sm" variant="outline" onClick={recarregar} disabled={carregando}>
        <RefreshCw className={`mr-2 h-4 w-4 ${carregando ? "animate-spin" : ""}`} aria-hidden="true" />
        Atualizar
      </Button>
    </CardHeader>
  );

  if (saude.isLoading) {
    return (
      <Card>
        {cabecalho}
        <CardContent className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (saude.isError) {
    return (
      <Card>
        {cabecalho}
        <CardContent>
          <Alert variant="destructive">
            <AlertTitle>Fila indisponível</AlertTitle>
            <AlertDescription>
              {saude.error instanceof Error ? saude.error.message : "Erro desconhecido ao ler a fila de eventos."}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {cabecalho}
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Destinos</p>
            <p className="text-2xl font-semibold">{resumo.destinos}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.estados.ok} em dia · {resumo.estados.atencao} em atenção
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Na fila agora</p>
            <p className="text-2xl font-semibold">{resumo.pendentes}</p>
            <p className="text-xs text-muted-foreground">{resumo.comErro} com erro de entrega</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Mortas</p>
            <p className={`text-2xl font-semibold ${resumo.mortos > 0 ? "text-destructive" : ""}`}>
              {resumo.mortos}
            </p>
            <p className="text-xs text-muted-foreground">
              {resumo.mortos > 0 ? "não serão tentadas de novo" : "nenhuma entrega desistida"}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Espera mais antiga</p>
            <p className="text-2xl font-semibold">{idadeCurta(resumo.idadeMaxima)}</p>
            <p className="truncate text-xs text-muted-foreground">{resumo.maisAntigo ?? "fila vazia"}</p>
          </div>
        </div>

        {resumo.semDestino > 0 ? (
          <Alert variant="destructive">
            <AlertTitle>Evento publicado sem destino</AlertTitle>
            <AlertDescription>
              {resumo.semDestino} evento(s) foram publicados sem nenhum destino ativo que os aceitasse. Cadastre o
              destino em <code>evento_destinos</code> antes de reenfileirar.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Barramento por destino</h4>
          {resumo.destinos === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum destino cadastrado em evento_destinos.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Destino</TableHead>
                  <TableHead className="text-right">Na fila</TableHead>
                  <TableHead className="text-right">Com erro</TableHead>
                  <TableHead className="text-right">Mortas</TableHead>
                  <TableHead className="text-right">Espera</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhasSaude.map((row) => (
                  <TableRow key={row.destino}>
                    <TableCell className="font-medium">
                      {row.destino}
                      {row.ativo === false ? (
                        <Badge variant="outline" className="ml-2 text-xs font-normal">
                          desligado
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">{numero(row.pendentes)}</TableCell>
                    <TableCell className="text-right">{numero(row.com_erro)}</TableCell>
                    <TableCell className="text-right">{numero(row.mortos)}</TableCell>
                    <TableCell className="text-right">{idadeCurta(numero(row.idade_minutos))}</TableCell>
                    <TableCell>{selo(estadoDoDestino(row))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Entregas travadas</h4>
          {travadas.isError ? (
            <Alert variant="destructive">
              <AlertTitle>Sem a lista de travadas</AlertTitle>
              <AlertDescription>
                {travadas.error instanceof Error ? travadas.error.message : "erro desconhecido"}
              </AlertDescription>
            </Alert>
          ) : linhasTravadas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma entrega parada, com erro ou morta.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Evento</TableHead>
                  <TableHead>Destino</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Tentativas</TableHead>
                  <TableHead>Último erro</TableHead>
                  <TableHead className="w-32"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhasTravadas.map((row) => {
                  const chave = `${row.evento_id}:${row.destino}`;
                  return (
                    <TableRow key={chave}>
                      <TableCell>
                        <span className="font-medium">{row.tipo ?? "—"}</span>
                        <span className="block text-xs text-muted-foreground">{dataHora(row.ocorrido_em)}</span>
                      </TableCell>
                      <TableCell>{row.destino}</TableCell>
                      <TableCell>
                        <Badge variant={row.status === "morto" ? "destructive" : "outline"}>{row.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{numero(row.tentativas)}</TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                        {row.ultimo_erro ?? "—"}
                      </TableCell>
                      <TableCell>
                        {podeReenfileirarEntrega(row) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={reenfileirando === chave}
                            onClick={() =>
                              void reenfileirar(chave, "admin_fila_eventos_reenfileirar", {
                                p_evento_id: row.evento_id,
                                p_destino: row.destino,
                              })
                            }
                          >
                            <RotateCcw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                            Reenfileirar
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Outbox legada (integration_outbox)</h4>
          {legada.isError ? (
            <Alert variant="destructive">
              <AlertTitle>Sem a outbox legada</AlertTitle>
              <AlertDescription>
                {legada.error instanceof Error ? legada.error.message : "erro desconhecido"}
              </AlertDescription>
            </Alert>
          ) : resumoLeg.total === 0 ? (
            <p className="text-sm text-muted-foreground">Fila legada vazia.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {resumoLeg.total} evento(s): {resumoLeg.pendentes} na fila · {resumoLeg.retentando} retentando ·{" "}
                {resumoLeg.entregues} entregues · {resumoLeg.mortos} mortos.
              </p>
              {mortosLegado.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Destino</TableHead>
                      <TableHead>Criado em</TableHead>
                      <TableHead className="text-right">Tentativas</TableHead>
                      <TableHead>Último erro</TableHead>
                      <TableHead className="w-32"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mortosLegado.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">{row.target ?? "—"}</TableCell>
                        <TableCell>{dataHora(row.created_at)}</TableCell>
                        <TableCell className="text-right">{numero(row.retries)}</TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                          {row.last_error ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={reenfileirando === row.id}
                            onClick={() =>
                              void reenfileirar(row.id, "admin_outbox_reenfileirar", { p_id: row.id })
                            }
                          >
                            <RotateCcw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                            Reenfileirar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default FilaEventosPanel;
