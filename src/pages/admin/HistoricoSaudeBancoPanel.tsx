import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/utils";
import {
  bytesLegiveis,
  crescimentoPorTabela,
  nivelDeadlocks,
  nivelSpill,
  piorSpillMbPorHora,
  serieDeDeltas,
  somaDaSerie,
  type LinhaDeadlock,
  type LinhaTamanho,
  type LinhaTemp,
  type Nivel,
} from "./historicoSaudeBanco";

/** Janela lida das três tabelas. 30 dias é a retenção dos cleanups diários. */
const DIAS = 30;
const desde = () => new Date(Date.now() - DIAS * 24 * 3_600_000).toISOString();

export const fetchTamanhos = async (): Promise<LinhaTamanho[]> => {
  const { data, error } = await supabase
    .from("table_size_snapshots")
    .select("schema_name, table_name, total_bytes, table_bytes, index_bytes, row_estimate, captured_at")
    .gte("captured_at", desde())
    .order("captured_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaTamanho[];
};

export const fetchTemporarios = async (): Promise<LinhaTemp[]> => {
  const { data, error } = await supabase
    .from("temp_file_snapshots")
    .select("captured_at, datname, temp_files, temp_bytes, stats_reset")
    .gte("captured_at", desde())
    .order("captured_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaTemp[];
};

export const fetchDeadlocks = async (): Promise<LinhaDeadlock[]> => {
  const { data, error } = await supabase
    .from("deadlock_snapshots")
    .select("captured_at, datname, deadlocks, conflicts, stats_reset")
    .gte("captured_at", desde())
    .order("captured_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaDeadlock[];
};

const COR: Record<Nivel, string> = {
  ok: "border-success/40 text-success",
  atencao: "border-warning/40 text-warning",
  critico: "border-destructive/40 text-destructive",
};
const ROTULO: Record<Nivel, string> = { ok: "OK", atencao: "Atenção", critico: "Crítico" };

const Metrica = ({ titulo, valor, detalhe, nivel }: { titulo: string; valor: string; detalhe: string; nivel: Nivel }) => (
  <div className="rounded-lg border p-3">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <Badge variant="outline" className={COR[nivel]}>
        {ROTULO[nivel]}
      </Badge>
    </div>
    <p className="mt-1 text-xl font-bold">{valor}</p>
    <p className="text-xs text-muted-foreground">{detalhe}</p>
  </div>
);

export default function HistoricoSaudeBancoPanel() {
  const tamanhos = useQuery({ queryKey: ["historico-table-size"], queryFn: fetchTamanhos, staleTime: 300_000 });
  const temporarios = useQuery({ queryKey: ["historico-temp-files"], queryFn: fetchTemporarios, staleTime: 300_000 });
  const deadlocks = useQuery({ queryKey: ["historico-deadlocks"], queryFn: fetchDeadlocks, staleTime: 300_000 });

  const carregando = tamanhos.isLoading || temporarios.isLoading || deadlocks.isLoading;
  const erro = tamanhos.error ?? temporarios.error ?? deadlocks.error;

  const crescimento = useMemo(() => crescimentoPorTabela(tamanhos.data, 10), [tamanhos.data]);
  const serieTemp = useMemo(() => serieDeDeltas(temporarios.data, "temp_bytes", "temp_files"), [temporarios.data]);
  const serieDead = useMemo(() => serieDeDeltas(deadlocks.data, "deadlocks", "conflicts"), [deadlocks.data]);

  const totalTemp = somaDaSerie(serieTemp);
  const totalDead = somaDaSerie(serieDead);
  const spill = piorSpillMbPorHora(serieTemp);

  const recarregar = () => {
    void tamanhos.refetch();
    void temporarios.refetch();
    void deadlocks.refetch();
  };

  return (
    <Card data-testid="historico-saude-banco">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Histórico de Saúde do Banco
          </CardTitle>
          <CardDescription>
            Tendência dos últimos {DIAS} dias: o que mais cresceu, derrame de arquivo temporário e deadlocks. Os
            contadores do Postgres são acumulados — aqui tudo é a diferença entre coletas, e uma janela em que os
            contadores reiniciaram aparece como “—”, não como pico.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={recarregar} disabled={carregando}>
          <RefreshCw className={`h-4 w-4 ${carregando ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {carregando && (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}

        {!carregando && erro && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler o histórico</AlertTitle>
            <AlertDescription>
              {erro instanceof Error ? erro.message : "Erro desconhecido"}. As três tabelas são de leitura
              exclusiva de admin.
            </AlertDescription>
          </Alert>
        )}

        {!carregando && !erro && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Metrica
                titulo="Derrame de temporário (pior hora)"
                valor={`${spill.toFixed(1)} MB/h`}
                detalhe={`${bytesLegiveis(totalTemp.total)} em ${totalTemp.pares} janela(s) · ${totalTemp.secundario} arquivo(s)`}
                nivel={nivelSpill(spill)}
              />
              <Metrica
                titulo="Deadlocks na janela"
                valor={String(totalDead.total)}
                detalhe={`${totalDead.secundario} conflito(s) de réplica · ${totalDead.pares} janela(s) comparada(s)`}
                nivel={nivelDeadlocks(totalDead.total)}
              />
              <Metrica
                titulo="Tabelas em crescimento"
                valor={String(crescimento.filter((c) => c.deltaBytes > 0).length)}
                detalhe={
                  crescimento.length > 0
                    ? `maior: ${crescimento[0].tabela} (+${bytesLegiveis(crescimento[0].deltaBytes)})`
                    : "sem duas coletas da mesma tabela ainda"
                }
                nivel="ok"
              />
            </div>

            {(totalTemp.reinicios > 0 || totalDead.reinicios > 0) && (
              <p className="text-xs text-muted-foreground">
                {totalTemp.reinicios + totalDead.reinicios} janela(s) ignorada(s) porque os contadores do Postgres
                reiniciaram no meio (restart ou <code>pg_stat_reset()</code>).
              </p>
            )}

            {crescimento.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Ainda não há duas coletas da mesma tabela na janela — sem dois pontos não dá para afirmar crescimento.
              </p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tabela</TableHead>
                      <TableHead className="text-right">Agora</TableHead>
                      <TableHead className="text-right">Variação</TableHead>
                      <TableHead className="text-right">Linhas (~)</TableHead>
                      <TableHead>Desde</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {crescimento.map((c) => (
                      <TableRow key={c.chave}>
                        <TableCell className="font-medium">{c.tabela}</TableCell>
                        <TableCell className="text-right">{bytesLegiveis(c.bytesAgora)}</TableCell>
                        <TableCell className="text-right">
                          {c.deltaBytes >= 0 ? "+" : ""}
                          {bytesLegiveis(c.deltaBytes)}
                          {c.percentual !== null && (
                            <span className="ml-1 text-xs text-muted-foreground">
                              ({c.percentual >= 0 ? "+" : ""}
                              {c.percentual.toFixed(1)}%)
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{c.linhasAgora.toLocaleString("pt-BR")}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDateTime(c.de)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
