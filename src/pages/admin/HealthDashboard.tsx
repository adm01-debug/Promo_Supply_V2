import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { abrirCanalPostgres } from "@/lib/realtime";
import { formatDateBR } from "@/lib/dateUtils";
import { escapeCSV } from "@/lib/exportData";
import type { Tables } from "@/integrations/supabase/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Activity, TrendingUp, Check, Download, Filter } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { toast } from "sonner";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import AlertSubscriptionsPanel from "./AlertSubscriptionsPanel";
import ScanRunsSlaCard from "./ScanRunsSlaCard";
import WebhookEventsPanel from "./WebhookEventsPanel";
import CronHeartbeatsPanel from "./CronHeartbeatsPanel";
import FilaEventosPanel from "./FilaEventosPanel";
import DbHealthPanel from "./DbHealthPanel";
import HistoricoSaudeBancoPanel from "./HistoricoSaudeBancoPanel";




type SeverityCounts = Record<string, number>;

interface OverviewRow {
  alert_type: string;
  severity: string;
  open_count: number;
  last_1h: number;
  last_24h: number;
  oldest_open_at: string | null;
  newest_open_at: string | null;
}

interface RunRow {
  id: string;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  ok_count: number;
  failed_count: number;
  results: unknown;
}

interface TimeseriesRow {
  day: string;
  EMERGENCY?: number;
  CRITICAL?: number;
  HIGH?: number;
  MEDIUM?: number;
  LOW?: number;
  INFO?: number;
}

interface MttrRow {
  alert_type: string;
  severity: string;
  resolved_count: number;
  avg_minutes: number | null;
  p50_minutes: number | null;
  p95_minutes: number | null;
  max_minutes: number | null;
}

interface NoisyRow {
  alert_type: string;
  total: number;
  unresolved: number;
  distinct_severities: number;
  first_seen: string;
  last_seen: string;
}

type OpenAlertRow = Pick<
  Tables<"system_alerts">,
  "id" | "alert_type" | "severity" | "message" | "created_at" | "metadata" | "dispatch_status"
>;

interface DashboardResponse {
  generated_at: string;
  open_alerts_by_type: OverviewRow[];
  last_runs: RunRow[];
  severity_counts_24h: SeverityCounts;
  severity_timeseries_7d?: TimeseriesRow[];
  mttr_by_type_7d?: MttrRow[];
  noisy_scanners_24h?: NoisyRow[];
  open_alerts?: OpenAlertRow[];
}

const severityColors: Record<string, string> = {
  EMERGENCY: "hsl(var(--destructive))",
  CRITICAL: "#dc2626",
  HIGH: "#f97316",
  MEDIUM: "#eab308",
  LOW: "#3b82f6",
  INFO: "hsl(var(--muted-foreground))",
};

const severityStyles: Record<string, string> = {
  EMERGENCY: "bg-destructive text-destructive-foreground",
  CRITICAL: "bg-destructive/90 text-destructive-foreground",
  HIGH: "bg-orange-500 text-white",
  MEDIUM: "bg-yellow-500 text-black",
  LOW: "bg-blue-500 text-white",
  INFO: "bg-muted text-muted-foreground",
};

function SeverityBadge({ severity }: { severity: string }) {
  const cls = severityStyles[severity] ?? "bg-muted text-muted-foreground";
  return <Badge className={cls}>{severity}</Badge>;
}

// 188: o alerta pode estar aberto sem que ninguem tenha recebido nada; o dono
// precisa ver isso na lista, nao so o `dispatched_at` no banco.
const dispatchLabels: Record<string, string> = {
  delivered: "entregue",
  partial: "entrega parcial",
  failed: "falhou (reprocessa)",
  exhausted: "desistiu apos tentativas",
  no_subscribers: "sem assinante",
  suppressed_dedup: "adiado (janela)",
  auto_resolved: "auto-resolvido",
};

function DispatchBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-muted-foreground">—</span>;
  const cls =
    status === "delivered"
      ? "bg-green-600 text-white"
      : status === "partial" || status === "suppressed_dedup"
        ? "bg-yellow-500 text-black"
        : status === "auto_resolved"
          ? "bg-muted text-muted-foreground"
          : "bg-destructive text-destructive-foreground";
  return <Badge className={cls}>{dispatchLabels[status] ?? status}</Badge>;
}

// Pivots timeseries rows into the format the chart expects
function pivotTimeseries(rows: Array<{ day: string; severity: string; cnt: number }>): TimeseriesRow[] {
  const tsMap = new Map<string, TimeseriesRow>();
  for (const row of rows) {
    const key = String(row.day);
    const bucket = tsMap.get(key) ?? { day: key };
    switch (row.severity) {
      case "EMERGENCY":
      case "CRITICAL":
      case "HIGH":
      case "MEDIUM":
      case "LOW":
      case "INFO":
        bucket[row.severity] = Number(row.cnt);
        break;
    }
    tsMap.set(key, bucket);
  }
  return Array.from(tsMap.values()).sort((a, b) =>
    String(a.day).localeCompare(String(b.day)),
  );
}

async function fetchHealth(): Promise<DashboardResponse> {
  const [
    overviewRes,
    runsRes,
    sev24hRes,
    tsRes,
    mttrRes,
    noisyRes,
    openRes,
  ] = await Promise.all([
    // v_system_health_overview: open alerts grouped by type (no tenant filter — system-wide)
    supabase
      .from("v_system_health_overview")
      .select("alert_type, severity, total_open, last_24h, last_1h, oldest_open, most_recent")
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return (data ?? []).map((r) => ({
          alert_type: r.alert_type ?? "UNKNOWN",
          severity: r.severity ?? "UNKNOWN",
          open_count: Number(r.total_open),
          last_1h: Number(r.last_1h),
          last_24h: Number(r.last_24h),
          oldest_open_at: r.oldest_open ?? null,
          newest_open_at: r.most_recent ?? null,
        }));
      }),

    // Last 10 health scan runs
    supabase
      .from("health_scan_runs")
      .select("id, started_at, finished_at, duration_ms, ok_count, failed_count, results")
      .order("started_at", { ascending: false })
      .limit(10)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return data ?? [];
      }),

    // Severity counts for last 24h (open alerts created in that window)
    supabase
      .from("system_alerts")
      .select("severity")
      .is("resolved_at", null)
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        const counts: SeverityCounts = {};
        for (const row of data ?? []) {
          const sev = row.severity ?? "UNKNOWN";
          counts[sev] = (counts[sev] ?? 0) + 1;
        }
        return counts;
      }),

    // Timeseries 7d
    supabase.rpc("alerts_severity_timeseries", { days: 7 }).then(({ data, error }) => {
      if (error) throw new Error(error.message);
      return pivotTimeseries(data ?? []);
    }),

    // MTTR 7d
    supabase.rpc("alerts_mttr_by_type", { days: 7 }).then(({ data, error }) => {
      if (error) throw new Error(error.message);
      return data ?? [];
    }),

    // Noisy scanners 24h
    supabase.rpc("alerts_noisy_scanners", { days: 1 }).then(({ data, error }) => {
      if (error) throw new Error(error.message);
      return data ?? [];
    }),

    // Open alerts list (system-wide — no tenant filter)
    supabase
      .from("system_alerts")
      .select("id, alert_type, severity, message, created_at, metadata, dispatch_status")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return data ?? [];
      }),
  ]);

  return {
    generated_at: new Date().toISOString(),
    open_alerts_by_type: overviewRes,
    last_runs: runsRes,
    severity_counts_24h: sev24hRes,
    severity_timeseries_7d: tsRes,
    mttr_by_type_7d: mttrRes,
    noisy_scanners_24h: noisyRes,
    open_alerts: openRes,
  };
}

export default function HealthDashboard() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "health-dashboard"],
    queryFn: fetchHealth,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const { refetch } = query;

  const [resolveTarget, setResolveTarget] = useState<OpenAlertRow | null>(null);
  const [resolveNote, setResolveNote] = useState("");

  const resolveMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) => {
      const { error } = await supabase.rpc("resolve_alert", {
        _alert_id: id,
        _note: note.trim() ? note.trim() : undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Alerta resolvido");
      setResolveTarget(null);
      setResolveNote("");
      qc.invalidateQueries({ queryKey: ["admin", "health-dashboard"] });
    },
    onError: (err: Error) => {
      toast.error("Falha ao resolver alerta", { description: err.message });
    },
  });

  const handleRefresh = async () => {
    await query.refetch();
    toast.success("Dashboard atualizado");
  };

  const data = query.data;
  const severities = data?.severity_counts_24h ?? {};
  const totalOpen = data?.open_alerts_by_type.reduce((acc, r) => acc + r.open_count, 0) ?? 0;

  // ---- Filtros dos alertas abertos ----
  const ALL_SEVS = ["EMERGENCY", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const;
  const [sevFilter, setSevFilter] = useState<Set<string>>(new Set(ALL_SEVS));
  const [typeFilter, setTypeFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<"1h" | "24h" | "7d" | "all">("all");

  const toggleSev = (sev: string) => {
    setSevFilter((prev) => {
      const next = new Set(prev);
      if (next.has(sev)) next.delete(sev);
      else next.add(sev);
      return next;
    });
  };

  const filteredAlerts = useMemo(() => {
    const rows = data?.open_alerts ?? [];
    const cutoff =
      periodFilter === "all"
        ? 0
        : Date.now() -
          (periodFilter === "1h" ? 3_600_000 : periodFilter === "24h" ? 86_400_000 : 7 * 86_400_000);
    const needle = typeFilter.trim().toLowerCase();
    return rows.filter((r) => {
      if (!sevFilter.has(r.severity)) return false;
      const createdAt = r.created_at ? Date.parse(r.created_at) : Number.NaN;
      if (cutoff && (!Number.isFinite(createdAt) || createdAt < cutoff)) return false;
      if (needle && !r.alert_type.toLowerCase().includes(needle) && !(r.message ?? "").toLowerCase().includes(needle)) {
        return false;
      }
      return true;
    });
  }, [data?.open_alerts, sevFilter, typeFilter, periodFilter]);

  const exportCsv = () => {
    if (filteredAlerts.length === 0) {
      toast.info("Nada para exportar com os filtros atuais");
      return;
    }
    const header = ["id", "created_at", "alert_type", "severity", "message"];
    const escape = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return escapeCSV(s.replace(/\r?\n/g, " "), ",");
    };
    const lines = [
      header.join(","),
      ...filteredAlerts.map((r) =>
        [r.id, r.created_at, r.alert_type, r.severity, r.message ?? ""].map(escape).join(","),
      ),
    ];
    // UTF-8 BOM para Excel abrir com acentuação correta
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alertas-abertos-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exportados ${filteredAlerts.length} alertas`);
  };



  useEffect(() => {
    document.title = "Saúde do Sistema | Admin";
  }, []);

  // Realtime push para novos alertas críticos
  useEffect(() => {
    const channel = abrirCanalPostgres("system_alerts_admin")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "system_alerts" },
        (payload) => {
          const row = payload.new as { severity?: string; alert_type?: string; message?: string };
          const sev = (row.severity ?? "INFO").toUpperCase();
          if (sev === "CRITICAL" || sev === "EMERGENCY") {
            toast.error(`🚨 ${sev}: ${row.alert_type ?? "alerta"}`, {
              description: row.message ?? "Novo alerta crítico recebido",
              duration: 10_000,
            });
          }
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetch]);

  return (
    <>


      <div className="container mx-auto p-6 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Activity className="h-6 w-6 text-primary" aria-hidden />
              Saúde do Banco de Dados
            </h1>
            <p className="text-sm text-muted-foreground">
              Consolidação em tempo real dos 20+ scanners automatizados.
            </p>
          </div>
          <Button onClick={handleRefresh} disabled={query.isFetching} size="sm" variant="outline" aria-label="Atualizar dashboard">
            <RefreshCw className={`h-4 w-4 mr-2 ${query.isFetching ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </header>

        {query.isError && (
          <Card className="border-destructive">
            <CardContent className="pt-6 text-destructive text-sm">
              Erro ao carregar dashboard: {(query.error as Error).message}
            </CardContent>
          </Card>
        )}

        {/* Severity summary 24h */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {query.isLoading
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)
            : ["EMERGENCY", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"].map((sev) => (
                <Card key={sev}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">{sev} · 24h</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{severities[sev] ?? 0}</div>
                  </CardContent>
                </Card>
              ))}
        </div>

        {/* Timeseries 7 dias */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" aria-hidden />
              Alertas por severidade · últimos 7 dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            {query.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (data?.severity_timeseries_7d?.length ?? 0) === 0 ? (
              <div className="text-sm text-muted-foreground py-8 text-center">Sem dados no período.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.severity_timeseries_7d ?? []} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="day"
                      tickFormatter={(v: string) => formatDateBR(v, "dd/MM")}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                    />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelFormatter={(v) => formatDateBR(String(v))}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {["EMERGENCY", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"].map((sev) => (
                      <Line
                        key={sev}
                        type="monotone"
                        dataKey={sev}
                        stroke={severityColors[sev]}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>



        {/* Alerts by type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" aria-hidden />
              Alertas abertos por tipo ({totalOpen})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {query.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : data?.open_alerts_by_type.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-500" aria-hidden />
                Nenhum alerta aberto no momento.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground border-b">
                    <tr>
                      <th className="py-2 pr-4">Tipo</th>
                      <th className="py-2 pr-4">Severidade</th>
                      <th className="py-2 pr-4 text-right">Abertos</th>
                      <th className="py-2 pr-4 text-right">1h</th>
                      <th className="py-2 pr-4 text-right">24h</th>
                      <th className="py-2 pr-4">Mais antigo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.open_alerts_by_type.map((row, idx) => (
                      <tr key={`${row.alert_type}-${row.severity}-${idx}`} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-mono text-xs">{row.alert_type}</td>
                        <td className="py-2 pr-4"><SeverityBadge severity={row.severity} /></td>
                        <td className="py-2 pr-4 text-right font-semibold">{row.open_count}</td>
                        <td className="py-2 pr-4 text-right">{row.last_1h}</td>
                        <td className="py-2 pr-4 text-right">{row.last_24h}</td>
                        <td className="py-2 pr-4 text-muted-foreground">
                          {row.oldest_open_at ? new Date(row.oldest_open_at).toLocaleString("pt-BR") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* MTTR + Noisy Scanners */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4" aria-hidden />
                MTTR por tipo · últimos 7 dias
              </CardTitle>
            </CardHeader>
            <CardContent>
              {query.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : (data?.mttr_by_type_7d?.length ?? 0) === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">
                  Sem alertas resolvidos no período.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground border-b">
                      <tr>
                        <th className="py-2 pr-3">Tipo</th>
                        <th className="py-2 pr-3">Sev</th>
                        <th className="py-2 pr-3 text-right">#</th>
                        <th className="py-2 pr-3 text-right">Média</th>
                        <th className="py-2 pr-3 text-right">P50</th>
                        <th className="py-2 pr-3 text-right">P95</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.mttr_by_type_7d?.map((row, idx) => (
                        <tr key={`${row.alert_type}-${row.severity}-${idx}`} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-mono text-xs">{row.alert_type}</td>
                          <td className="py-2 pr-3"><SeverityBadge severity={row.severity} /></td>
                          <td className="py-2 pr-3 text-right font-semibold">{row.resolved_count}</td>
                          <td className="py-2 pr-3 text-right">{row.avg_minutes ?? "—"}m</td>
                          <td className="py-2 pr-3 text-right text-muted-foreground">{row.p50_minutes ?? "—"}m</td>
                          <td className="py-2 pr-3 text-right text-muted-foreground">{row.p95_minutes ?? "—"}m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4" aria-hidden />
                Scanners mais barulhentos · últimas 24h
              </CardTitle>
            </CardHeader>
            <CardContent>
              {query.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : (data?.noisy_scanners_24h?.length ?? 0) === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">
                  Nenhum alerta nas últimas 24h.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground border-b">
                      <tr>
                        <th className="py-2 pr-3">Tipo</th>
                        <th className="py-2 pr-3 text-right">Total</th>
                        <th className="py-2 pr-3 text-right">Abertos</th>
                        <th className="py-2 pr-3 text-right">Sev</th>
                        <th className="py-2 pr-3">Último</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.noisy_scanners_24h?.map((row, idx) => (
                        <tr key={`${row.alert_type}-${idx}`} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-mono text-xs">{row.alert_type}</td>
                          <td className="py-2 pr-3 text-right font-semibold">{row.total}</td>
                          <td className={`py-2 pr-3 text-right ${row.unresolved > 0 ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                            {row.unresolved}
                          </td>
                          <td className="py-2 pr-3 text-right">{row.distinct_severities}</td>
                          <td className="py-2 pr-3 text-muted-foreground">
                            {row.last_seen ? new Date(row.last_seen).toLocaleTimeString("pt-BR") : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>


        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" aria-hidden />
              Últimas execuções do orquestrador
            </CardTitle>
          </CardHeader>
          <CardContent>
            {query.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground border-b">
                    <tr>
                      <th className="py-2 pr-4">Início</th>
                      <th className="py-2 pr-4 text-right">Duração</th>
                      <th className="py-2 pr-4 text-right">OK</th>
                      <th className="py-2 pr-4 text-right">Falhas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.last_runs.map((run) => (
                      <tr key={run.id} className="border-b last:border-0">
                        <td className="py-2 pr-4 text-muted-foreground">
                          {new Date(run.started_at).toLocaleString("pt-BR")}
                        </td>
                        <td className="py-2 pr-4 text-right">{run.duration_ms ?? "—"} ms</td>
                        <td className="py-2 pr-4 text-right text-green-600 font-semibold">{run.ok_count}</td>
                        <td className={`py-2 pr-4 text-right font-semibold ${run.failed_count > 0 ? "text-destructive" : ""}`}>
                          {run.failed_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <ScanRunsSlaCard />

        <WebhookEventsPanel />

        <DbHealthPanel />

        <HistoricoSaudeBancoPanel />

        <CronHeartbeatsPanel />

        <FilaEventosPanel />



        {/* Alertas abertos individuais + filtros + export */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" aria-hidden />
              Alertas abertos ({filteredAlerts.length}/{data?.open_alerts?.length ?? 0})
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={exportCsv}
              disabled={query.isLoading}
              aria-label="Exportar alertas filtrados como CSV"
            >
              <Download className="h-4 w-4 mr-2" />
              Exportar CSV
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Filtros */}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Filter className="h-3.5 w-3.5" aria-hidden />
                <span className="text-xs">Filtros:</span>
              </div>
              {ALL_SEVS.map((sev) => {
                const active = sevFilter.has(sev);
                return (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => toggleSev(sev)}
                    className={`px-2 py-0.5 rounded-full text-xs border transition-opacity ${
                      active ? severityStyles[sev] : "bg-muted text-muted-foreground opacity-50"
                    }`}
                    aria-pressed={active}
                    aria-label={`Filtrar severidade ${sev}`}
                  >
                    {sev}
                  </button>
                );
              })}
              <div className="flex items-center gap-1 ml-2">
                {(["1h", "24h", "7d", "all"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriodFilter(p)}
                    className={`px-2 py-0.5 rounded-md text-xs border ${
                      periodFilter === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                    aria-pressed={periodFilter === p}
                    aria-label={`Período ${p}`}
                  >
                    {p === "all" ? "todos" : p}
                  </button>
                ))}
              </div>
              <Input
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                placeholder="Buscar tipo ou mensagem…"
                className="h-8 max-w-xs ml-auto"
                aria-label="Filtrar por tipo ou mensagem"
              />
            </div>

            {query.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : filteredAlerts.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-500" aria-hidden />
                {(data?.open_alerts?.length ?? 0) === 0
                  ? "Nenhum alerta aberto."
                  : "Nenhum alerta corresponde aos filtros atuais."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground border-b">
                    <tr>
                      <th className="py-2 pr-3">Quando</th>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 pr-3">Sev</th>
                      <th className="py-2 pr-3">Entrega</th>
                      <th className="py-2 pr-3">Mensagem</th>
                      <th className="py-2 pr-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAlerts.map((row) => (
                      <tr key={row.id} className="border-b last:border-0 align-top">
                        <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                          {row.created_at ? new Date(row.created_at).toLocaleString("pt-BR") : "—"}
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs">{row.alert_type}</td>
                        <td className="py-2 pr-3"><SeverityBadge severity={row.severity} /></td>
                        <td className="py-2 pr-3"><DispatchBadge status={row.dispatch_status} /></td>
                        <td className="py-2 pr-3 max-w-md truncate" title={row.message ?? ""}>
                          {row.message ?? "—"}
                        </td>
                        <td className="py-2 pr-3 text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="ghost"
                            asChild
                            className="mr-1"
                            aria-label={`Ver detalhes do alerta ${row.alert_type}`}
                          >
                            <a href={`/admin/health/alerts/${row.id}`}>Detalhes</a>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setResolveTarget(row);
                              setResolveNote("");
                            }}
                            aria-label={`Resolver alerta ${row.alert_type}`}
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Resolver
                          </Button>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <AlertSubscriptionsPanel />




        {data?.generated_at && (
          <p className="text-xs text-muted-foreground text-right">
            Gerado em {new Date(data.generated_at).toLocaleString("pt-BR")}
          </p>
        )}
      </div>

      <Dialog
        open={!!resolveTarget}
        onOpenChange={(open) => {
          if (!open) {
            setResolveTarget(null);
            setResolveNote("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolver alerta</DialogTitle>
            <DialogDescription>
              {resolveTarget ? (
                <>
                  <span className="font-mono text-xs">{resolveTarget.alert_type}</span>{" "}
                  · <SeverityBadge severity={resolveTarget.severity} />
                  <div className="mt-2 text-sm text-foreground">{resolveTarget.message ?? "—"}</div>
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={resolveNote}
            onChange={(e) => setResolveNote(e.target.value)}
            placeholder="Nota de resolução (opcional): causa raiz, ação executada, ticket relacionado…"
            rows={4}
            aria-label="Nota de resolução"
          />
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setResolveTarget(null);
                setResolveNote("");
              }}
              disabled={resolveMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              onClick={() =>
                resolveTarget && resolveMutation.mutate({ id: resolveTarget.id, note: resolveNote })
              }
              disabled={resolveMutation.isPending}
            >
              {resolveMutation.isPending ? "Resolvendo…" : "Confirmar resolução"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

}
