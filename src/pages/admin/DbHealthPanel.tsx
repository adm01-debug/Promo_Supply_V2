import { useQuery } from "@tanstack/react-query";
import { Database, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/utils";
import {
  cronsComFalha,
  nivelCacheHit,
  nivelConexoes,
  nivelGeral,
  nivelIdleEmTransacao,
  nivelWraparound,
  percentualConexoes,
  type DbHealthSnapshot,
  type Nivel,
} from "./dbHealthSnapshot";

export const fetchDbHealthSnapshot = async (): Promise<DbHealthSnapshot> => {
  const { data, error } = await supabase.rpc("get_db_health_snapshot");
  if (error) throw new Error(error.message);
  return data as unknown as DbHealthSnapshot;
};

const COR: Record<Nivel, string> = {
  ok: "border-success/40 text-success",
  atencao: "border-warning/40 text-warning",
  critico: "border-destructive/40 text-destructive",
};
const ROTULO: Record<Nivel, string> = { ok: "OK", atencao: "Atenção", critico: "Crítico" };

const Metrica = ({ titulo, valor, detalhe, nivel }: { titulo: string; valor: string; detalhe?: string; nivel: Nivel }) => (
  <div className="rounded-lg border p-3">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <Badge variant="outline" className={COR[nivel]}>{ROTULO[nivel]}</Badge>
    </div>
    <p className="mt-1 text-xl font-bold">{valor}</p>
    {detalhe && <p className="text-xs text-muted-foreground">{detalhe}</p>}
  </div>
);

export default function DbHealthPanel() {
  const q = useQuery({ queryKey: ["db-health-snapshot"], queryFn: fetchDbHealthSnapshot, staleTime: 60_000 });

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Saúde do Banco de Dados
          </CardTitle>
          <CardDescription>
            Tamanho, conexões, cache, risco de travar por wraparound de transação e crons de monitoramento.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {q.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : q.isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler a saúde do banco</AlertTitle>
            <AlertDescription>{(q.error as Error).message}</AlertDescription>
          </Alert>
        ) : !q.data?.database ? (
          <p className="py-6 text-center text-sm text-muted-foreground">O banco não devolveu métricas.</p>
        ) : (
          <Corpo snap={q.data} />
        )}
      </CardContent>
    </Card>
  );
}

function Corpo({ snap }: { snap: DbHealthSnapshot }) {
  const d = snap.database!;
  const pctConexoes = percentualConexoes(d);
  const geral = nivelGeral(d);
  const falhas = cronsComFalha(snap.monitoring_jobs);

  return (
    <>
      <div className="flex items-center gap-2 text-sm">
        <Badge variant="outline" className={COR[geral]}>{ROTULO[geral]}</Badge>
        <span className="text-muted-foreground">
          {d.name} · medido em {formatDateTime(snap.generated_at)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metrica titulo="Tamanho do banco" valor={d.size_pretty} nivel="ok" />
        <Metrica
          titulo="Conexões em uso"
          valor={`${pctConexoes}%`}
          detalhe={`${d.connections_active} ativas · ${d.connections_idle} ociosas · máx. ${d.max_connections}`}
          nivel={nivelConexoes(pctConexoes)}
        />
        <Metrica
          titulo="Cache hit"
          valor={d.cache_hit_ratio == null ? "—" : `${d.cache_hit_ratio}%`}
          detalhe="Abaixo de 95% o banco lê muito do disco"
          nivel={nivelCacheHit(d.cache_hit_ratio)}
        />
        <Metrica
          titulo="Risco de wraparound"
          valor={d.txid_pct_used == null ? "—" : `${d.txid_pct_used}%`}
          detalhe="100% = banco para de aceitar escrita"
          nivel={nivelWraparound(d.txid_pct_used)}
        />
        <Metrica
          titulo="Sessões presas em transação"
          valor={String(d.connections_idle_in_transaction)}
          nivel={nivelIdleEmTransacao(d.connections_idle_in_transaction)}
        />
        <Metrica titulo="Deadlocks (acumulado)" valor={String(d.deadlocks)} nivel="ok" />
        <Metrica titulo="Transações revertidas" valor={d.rolled_back.toLocaleString("pt-BR")} nivel="ok" />
        <Metrica
          titulo="Alertas ativos (24h)"
          valor={String(snap.alerts_24h?.active ?? 0)}
          detalhe={`${snap.alerts_24h?.total ?? 0} no total`}
          nivel={(snap.alerts_24h?.active ?? 0) > 0 ? "atencao" : "ok"}
        />
      </div>

      {falhas.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>{falhas.length} cron(s) de monitoramento com a última execução sem sucesso</AlertTitle>
          <AlertDescription>
            {falhas.map((j) => `${j.jobname} (${j.last_status ?? "nunca rodou"})`).join(" · ")}
          </AlertDescription>
        </Alert>
      )}

      {(snap.recent_scans ?? []).length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">Últimas varreduras de saúde</p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {(snap.recent_scans ?? []).map((s) => (
              <li key={s.id}>
                {formatDateTime(s.started_at)} · {s.scan_type} · {s.status} · {s.findings_count ?? 0} achado(s)
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
