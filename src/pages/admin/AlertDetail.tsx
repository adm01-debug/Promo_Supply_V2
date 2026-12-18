// Onda 40 — Detalhe de um alerta específico com timeline e runbook sugerido.
import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, BookOpen, Clock, Activity, AlertTriangle, Copy, Table2, Terminal, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { getRunbook } from "./alertRunbooks";

interface AlertDetail {
  id: string;
  alert_type: string;
  severity: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}

interface TimelineEvent {
  id: string;
  action: string;
  actor_id: string | null;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

interface Related {
  id: string;
  severity: string;
  created_at: string;
  resolved_at: string | null;
}

interface Payload {
  alert: AlertDetail;
  timeline: TimelineEvent[];
  related_same_type: Related[];
}

const SEV_STYLES: Record<string, string> = {
  EMERGENCY: "bg-destructive text-destructive-foreground",
  CRITICAL: "bg-destructive/90 text-destructive-foreground",
  HIGH: "bg-orange-500 text-white",
  MEDIUM: "bg-yellow-500 text-black",
  LOW: "bg-blue-500 text-white",
  INFO: "bg-muted text-muted-foreground",
};

// O scanner grava no metadata o que a pessoa precisa para agir: `hint` (o que
// fazer), `diagnostic_sql` (a consulta que mostra o problema) e `amostra` (uma
// linha por objeto achado, com o ALTER pronto em `suggested_sql`). Antes isso
// so aparecia dentro do JSON bruto, que ninguem le: o conselho do banco nao
// chegava a tela. Estes tres blocos trazem o payload para cima; o JSON bruto
// continua ali embaixo para quem quiser o resto.
function BotaoCopiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 px-2 text-xs"
      onClick={() => {
        void navigator.clipboard.writeText(texto);
        toast.success(`${rotulo} copiado`);
      }}
    >
      <Copy className="h-3 w-3 mr-1" /> Copiar
    </Button>
  );
}

function textoDoMetadata(metadata: Record<string, unknown>, chave: string): string | null {
  const v = metadata[chave];
  return typeof v === "string" && v.trim().length > 0 ? v : null;
}

function amostraDoMetadata(
  metadata: Record<string, unknown>,
): Record<string, unknown>[] | null {
  const v = metadata.amostra;
  if (!Array.isArray(v) || v.length === 0) return null;
  const itens = v.filter(
    (i): i is Record<string, unknown> =>
      typeof i === "object" && i !== null && !Array.isArray(i),
  );
  return itens.length > 0 ? itens : null;
}

function valorNaCelula(valor: unknown): string {
  if (valor === null || valor === undefined) return "—";
  if (typeof valor === "boolean") return valor ? "sim" : "nao";
  if (typeof valor === "object") return JSON.stringify(valor);
  return String(valor);
}

function AmostraDoAlerta({ itens }: { itens: Record<string, unknown>[] }) {
  // A ordem das colunas vem do primeiro item; o SQL sugerido sai da tabela e
  // vira uma linha propria, porque e longo e e o que a pessoa copia.
  const colunas = Object.keys(itens[0]).filter((c) => c !== "suggested_sql");
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">
        <Table2 className="h-3.5 w-3.5" /> Objetos encontrados ({itens.length})
      </div>
      <div className="overflow-x-auto rounded border">
        <table className="w-full text-xs">
          <thead className="bg-muted">
            <tr>
              {colunas.map((c) => (
                <th key={c} className="text-left font-medium px-2 py-1 whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {itens.map((item, i) => {
              const sql = typeof item.suggested_sql === "string" ? item.suggested_sql : null;
              return (
                <Fragment key={i}>
                  <tr className="border-t">
                    {colunas.map((c) => (
                      <td key={c} className="px-2 py-1 font-mono whitespace-nowrap">
                        {valorNaCelula(item[c])}
                      </td>
                    ))}
                  </tr>
                  {sql && (
                    <tr className="bg-muted/40">
                      <td colSpan={colunas.length} className="px-2 pb-2" aria-label="SQL sugerido">
                        <div className="flex items-start gap-2">
                          <code className="flex-1 font-mono text-[11px] break-all whitespace-pre-wrap">
                            {sql}
                          </code>
                          <BotaoCopiar texto={sql} rotulo="SQL sugerido" />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PayloadDoAlerta({ metadata }: { metadata: Record<string, unknown> }) {
  const hint = textoDoMetadata(metadata, "hint");
  const diagnostico = textoDoMetadata(metadata, "diagnostic_sql");
  const sugerido = textoDoMetadata(metadata, "suggested_sql");
  const itens = amostraDoMetadata(metadata);
  if (!hint && !diagnostico && !sugerido && !itens) return null;
  return (
    <div className="space-y-4 border-t pt-3">
      {hint && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5" /> O que fazer
          </div>
          <p className="text-foreground">{hint}</p>
        </div>
      )}
      {diagnostico && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">
              <Terminal className="h-3.5 w-3.5" /> Consulta de diagnostico
            </div>
            <BotaoCopiar texto={diagnostico} rotulo="SQL de diagnostico" />
          </div>
          <pre className="p-3 rounded bg-muted text-xs overflow-x-auto whitespace-pre-wrap break-all">
            {diagnostico}
          </pre>
        </div>
      )}
      {sugerido && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">
              <Terminal className="h-3.5 w-3.5" /> Correcao sugerida
            </div>
            <BotaoCopiar texto={sugerido} rotulo="SQL sugerido" />
          </div>
          <pre className="p-3 rounded bg-muted text-xs overflow-x-auto whitespace-pre-wrap break-all">
            {sugerido}
          </pre>
        </div>
      )}
      {itens && <AmostraDoAlerta itens={itens} />}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <Badge className={SEV_STYLES[severity] ?? "bg-muted text-muted-foreground"}>
      {severity}
    </Badge>
  );
}

export default function AlertDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading, error } = useQuery({
    queryKey: ["health-dashboard", "alert", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Payload>(
        `health-dashboard?alert_id=${encodeURIComponent(id!)}`,
        { method: "GET" },
      );
      if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao carregar o detalhe do alerta."));
      if (!data) throw new Error("Sem dados");
      return data;
    },
  });

  const runbook = data ? getRunbook(data.alert.alert_type) : null;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/health")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
        </Button>
        <h1 className="text-2xl font-semibold">Detalhe do alerta</h1>
      </div>

      {isLoading && <Skeleton className="h-64 w-full" />}

      {error && (
        <Card>
          <CardContent className="p-6 text-destructive flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Falha ao carregar detalhe: {String((error as Error).message ?? error)}
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-base">{data.alert.alert_type}</span>
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={data.alert.severity} />
                  {data.alert.resolved_at ? (
                    <Badge variant="outline">Resolvido</Badge>
                  ) : (
                    <Badge variant="destructive">Aberto</Badge>
                  )}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-foreground">{data.alert.message ?? "Sem mensagem."}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-muted-foreground">
                <div>
                  <div className="text-xs uppercase">Criado em</div>
                  <div className="text-foreground">
                    {new Date(data.alert.created_at).toLocaleString("pt-BR")}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase">Resolvido em</div>
                  <div className="text-foreground">
                    {data.alert.resolved_at
                      ? new Date(data.alert.resolved_at).toLocaleString("pt-BR")
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase">Resolvido por</div>
                  <div className="text-foreground font-mono text-xs break-all">
                    {data.alert.resolved_by ?? "—"}
                  </div>
                </div>
              </div>
              {data.alert.metadata && <PayloadDoAlerta metadata={data.alert.metadata} />}
              {data.alert.metadata && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted-foreground">
                    Metadata bruto
                  </summary>
                  <pre className="mt-2 p-3 rounded bg-muted text-xs overflow-x-auto">
                    {JSON.stringify(data.alert.metadata, null, 2)}
                  </pre>
                </details>
              )}
            </CardContent>
          </Card>

          {runbook && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="h-4 w-4" /> Runbook: {runbook.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Sintoma</div>
                  <p>{runbook.symptom}</p>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Impacto</div>
                  <p>{runbook.impact}</p>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Passos sugeridos</div>
                  <ol className="list-decimal list-inside space-y-1 mt-1">
                    {runbook.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4" /> Timeline ({data.timeline.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.timeline.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum evento de auditoria registrado ainda.
                </p>
              ) : (
                <ul className="space-y-3">
                  <li className="flex gap-3">
                    <div className="w-2 h-2 mt-2 rounded-full bg-primary shrink-0" />
                    <div className="text-sm">
                      <div className="font-medium">Alerta criado</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(data.alert.created_at).toLocaleString("pt-BR")}
                      </div>
                    </div>
                  </li>
                  {data.timeline.map((ev) => (
                    <li key={ev.id} className="flex gap-3">
                      <div className="w-2 h-2 mt-2 rounded-full bg-muted-foreground shrink-0" />
                      <div className="text-sm">
                        <div className="font-medium">{ev.action}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(ev.created_at).toLocaleString("pt-BR")}
                          {ev.actor_id ? ` • ${ev.actor_id.slice(0, 8)}…` : ""}
                        </div>
                        {ev.metadata && Object.keys(ev.metadata).length > 0 && (
                          <pre className="mt-1 p-2 rounded bg-muted text-xs overflow-x-auto">
                            {JSON.stringify(ev.metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {data.related_same_type.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4" /> Recentes do mesmo tipo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {data.related_same_type.slice(0, 10).map((r) => (
                    <li key={r.id} className="py-2 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        {new Date(r.created_at).toLocaleString("pt-BR")}
                      </span>
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={r.severity} />
                        {r.resolved_at ? (
                          <Badge variant="outline">Resolvido</Badge>
                        ) : (
                          <Badge variant="destructive">Aberto</Badge>
                        )}
                        <Link
                          to={`/admin/health/alerts/${r.id}`}
                          className="text-primary hover:underline text-xs"
                        >
                          Abrir
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
