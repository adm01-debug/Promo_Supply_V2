import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlarmClock, RefreshCw, Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import ManutencaoParticoesCard from "./ManutencaoParticoesCard";
import {
  contagemEstados,
  filtrarRotinas,
  idadeCurta,
  resumoRotinas,
  type CronAlertRow,
  type CronHeartbeatRow,
  type EstadoRotina,
} from "./cronHeartbeats";

export const fetchHeartbeats = async (): Promise<CronHeartbeatRow[]> => {
  const { data, error } = await supabase
    .from("cron_heartbeats")
    .select("job_name, last_run_at, last_status, last_error, run_count, success_count, error_count")
    .order("last_run_at", { ascending: false, nullsFirst: true });
  if (error) throw new Error(error.message);
  return data ?? [];
};

// Os dois alert_type que o cron_watchdog usa para atraso de rotina. O julgamento
// de atraso e' dele (compara o schedule do job com a ultima execucao); a tela
// so mostra o que ele abriu.
export const fetchAlertasAtraso = async (): Promise<CronAlertRow[]> => {
  const { data, error } = await supabase
    .from("system_alerts")
    .select("alert_type, severity, created_at, resolved_at")
    .or("alert_type.like.cron_heartbeat.stale.%,alert_type.like.cron_watchdog.stalled.%")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
};

const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

const selo = (estado: EstadoRotina) => {
  if (estado === "alerta") return <Badge variant="destructive">atrasada</Badge>;
  if (estado === "atencao") return <Badge variant="outline">atenção</Badge>;
  return <Badge variant="secondary">em dia</Badge>;
};

const CronHeartbeatsPanel = () => {
  const [busca, setBusca] = useState("");

  const batimentos = useQuery({
    queryKey: ["cron-heartbeats-painel"],
    queryFn: fetchHeartbeats,
    staleTime: 60 * 1000,
  });

  const alertas = useQuery({
    queryKey: ["cron-heartbeats-alertas"],
    queryFn: fetchAlertasAtraso,
    staleTime: 60 * 1000,
  });

  // Guardas de lista: o painel vive dentro do HealthDashboard e nao pode
  // derrubar a pagina se a consulta devolver algo que nao seja lista.
  const linhas = useMemo(() => (Array.isArray(batimentos.data) ? batimentos.data : []), [batimentos.data]);
  const avisos = useMemo(() => (Array.isArray(alertas.data) ? alertas.data : []), [alertas.data]);
  const rotinas = useMemo(() => resumoRotinas(linhas, avisos), [linhas, avisos]);
  const resumo = useMemo(() => contagemEstados(rotinas), [rotinas]);
  const visiveis = useMemo(() => filtrarRotinas(rotinas, busca), [rotinas, busca]);

  const recarregar = () => {
    void batimentos.refetch();
    void alertas.refetch();
  };

  const cabecalho = (
    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
      <div>
        <CardTitle className="flex items-center gap-2">
          <AlarmClock className="h-5 w-5 text-primary" aria-hidden="true" />
          Rotinas automáticas
        </CardTitle>
        <CardDescription>
          Último batimento de cada rotina agendada no banco (alertas, SLA, outbox, relatórios).
          Quem marca atraso é o vigia do banco, não esta tela.
        </CardDescription>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={recarregar}
        disabled={batimentos.isRefetching || alertas.isRefetching}
      >
        <RefreshCw
          className={`mr-2 h-4 w-4 ${batimentos.isRefetching || alertas.isRefetching ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        Atualizar
      </Button>
    </CardHeader>
  );

  if (batimentos.isLoading) {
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

  if (batimentos.isError) {
    return (
      <Card>
        {cabecalho}
        <CardContent>
          <Alert variant="destructive">
            <AlertTitle>Batimentos indisponíveis</AlertTitle>
            <AlertDescription>
              {batimentos.error instanceof Error
                ? batimentos.error.message
                : "Erro desconhecido ao ler os batimentos das rotinas."}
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
        {alertas.isError ? (
          <Alert variant="destructive">
            <AlertTitle>Sem o histórico de atrasos</AlertTitle>
            <AlertDescription>
              As rotinas abaixo aparecem com o último batimento, mas o histórico de atraso do vigia
              não pôde ser lido:{" "}
              {alertas.error instanceof Error ? alertas.error.message : "erro desconhecido"}.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Rotinas monitoradas</p>
            <p className="text-2xl font-semibold">{resumo.total}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.ok} em dia · {resumo.atencao} em atenção
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Atrasadas agora</p>
            <p className={`text-2xl font-semibold ${resumo.alerta > 0 ? "text-destructive" : ""}`}>
              {resumo.alerta}
            </p>
            <p className="text-xs text-muted-foreground">
              {resumo.alerta > 0 ? "com alerta aberto ou última execução com erro" : "nenhuma rotina parada"}
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Há mais tempo sem rodar</p>
            <p className="text-2xl font-semibold">{idadeCurta(resumo.maisAntiga?.minutosAtras ?? null)}</p>
            <p className="truncate text-xs text-muted-foreground">
              {resumo.maisAntiga?.job ?? "—"}
            </p>
          </div>
        </div>

        <ManutencaoParticoesCard />

        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar rotina, status ou erro"
            className="pl-8"
            aria-label="Buscar rotina automática"
          />
        </div>

        {rotinas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma rotina automática registrou batimento até agora.
          </p>
        ) : visiveis.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma rotina bate com "{busca}".
          </p>
        ) : (
          <div className="max-h-[420px] overflow-auto rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rotina</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Última execução</TableHead>
                  <TableHead className="text-right">Sem rodar</TableHead>
                  <TableHead className="text-right">Execuções</TableHead>
                  <TableHead className="text-right">Erros</TableHead>
                  <TableHead>Último erro</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((r) => (
                  <TableRow key={r.job}>
                    <TableCell className="font-mono text-xs">{r.job}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {selo(r.estado)}
                        {r.alertasAtraso > 0 ? (
                          <span className="text-xs text-muted-foreground">
                            {r.alertasAtraso} atraso(s) registrado(s) · último {dataHora(r.ultimoAlertaEm)}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {dataHora(r.ultimaExecucao)}
                      <span className="block text-muted-foreground">{r.status ?? "sem status"}</span>
                    </TableCell>
                    <TableCell className="text-right text-xs">{idadeCurta(r.minutosAtras)}</TableCell>
                    <TableCell className="text-right text-xs">{r.execucoes.toLocaleString("pt-BR")}</TableCell>
                    <TableCell className={`text-right text-xs ${r.erros > 0 ? "font-semibold text-destructive" : ""}`}>
                      {r.erros.toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate text-xs text-muted-foreground">
                      {r.ultimoErro ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CronHeartbeatsPanel;
