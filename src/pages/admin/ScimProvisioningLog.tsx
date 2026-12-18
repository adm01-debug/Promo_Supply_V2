import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ScrollText, Shield } from "lucide-react";
import { useAuth } from "@/features/auth";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  FILTRO_TODOS,
  FILTROS_VAZIOS,
  OPERACOES,
  STATUS_LOG,
  intervaloInvertido,
  limitesDoIntervalo,
  operacaoDestrutiva,
  resumoScimLog,
  rotuloOperacao,
  rotuloStatus,
  type ScimLogFiltros,
  type ScimLogRow,
} from "./scimProvisioningLog";

const LIMITE_LINHAS = 200;

export const fetchScimLog = async (tenantId: string, filtros: ScimLogFiltros): Promise<ScimLogRow[]> => {
  const { desde, ateIso } = limitesDoIntervalo(filtros.de, filtros.ate);
  let q = supabase
    .from("scim_provisioning_log")
    .select("id, operation, target_email, status, error_message, payload, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(LIMITE_LINHAS);
  if (desde) q = q.gte("created_at", desde);
  if (ateIso) q = q.lte("created_at", ateIso);
  if (filtros.operacao !== FILTRO_TODOS) q = q.eq("operation", filtros.operacao);
  if (filtros.status !== FILTRO_TODOS) q = q.eq("status", filtros.status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
};

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });

export default function ScimProvisioningLog() {
  const { tenantId, isAdmin } = useAuth();
  const [filtros, setFiltros] = useState<ScimLogFiltros>(FILTROS_VAZIOS);
  const invertido = intervaloInvertido(filtros.de, filtros.ate);

  const log = useQuery({
    queryKey: ["scim-provisioning-log", tenantId, filtros],
    queryFn: () => fetchScimLog(tenantId as string, filtros),
    enabled: !!tenantId && isAdmin && !invertido,
    staleTime: 30 * 1000,
  });

  const linhas = useMemo(() => (Array.isArray(log.data) ? log.data : []), [log.data]);
  const resumo = useMemo(() => resumoScimLog(linhas), [linhas]);
  const filtrado =
    filtros.de !== "" || filtros.ate !== "" || filtros.operacao !== FILTRO_TODOS || filtros.status !== FILTRO_TODOS;

  if (!isAdmin) {
    return (
      <div className="p-8 text-center">
        <Shield className="mx-auto mb-4 h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-xl font-bold">Acesso Restrito</h1>
        <p className="text-muted-foreground">Apenas administradores veem o histórico de provisionamento.</p>
      </div>
    );
  }

  const mudar = (parcial: Partial<ScimLogFiltros>) => setFiltros((f) => ({ ...f, ...parcial }));

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <ScrollText className="h-6 w-6 text-primary" aria-hidden="true" />
          Histórico de provisionamento SCIM
        </h1>
        <p className="text-muted-foreground">
          Cada criação, atualização, desativação ou exclusão de usuário que o provedor de identidade
          (IdP) faz na sua empresa. Somente leitura.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>Registros</CardTitle>
            <CardDescription>Os {LIMITE_LINHAS} mais recentes que batem com os filtros.</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => void log.refetch()} disabled={log.isFetching || invertido}>
            <RefreshCw className={`mr-2 h-4 w-4 ${log.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Atualizar
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label htmlFor="scim-de">De</Label>
              <Input id="scim-de" type="date" value={filtros.de} max={filtros.ate || undefined}
                onChange={(e) => mudar({ de: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="scim-ate">Até</Label>
              <Input id="scim-ate" type="date" value={filtros.ate} min={filtros.de || undefined}
                onChange={(e) => mudar({ ate: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="scim-operacao">Operação</Label>
              <Select value={filtros.operacao} onValueChange={(v) => mudar({ operacao: v })}>
                <SelectTrigger id="scim-operacao" aria-label="Filtrar por operação"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTRO_TODOS}>Todas</SelectItem>
                  {OPERACOES.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.rotulo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="scim-status">Status</Label>
              <Select value={filtros.status} onValueChange={(v) => mudar({ status: v })}>
                <SelectTrigger id="scim-status" aria-label="Filtrar por status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
                  {STATUS_LOG.map((s) => <SelectItem key={s.valor} value={s.valor}>{s.rotulo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="ghost" onClick={() => setFiltros(FILTROS_VAZIOS)} disabled={!filtrado}>
                Limpar filtros
              </Button>
            </div>
          </div>

          {invertido ? (
            <Alert variant="destructive">
              <AlertTitle>Período inválido</AlertTitle>
              <AlertDescription>A data inicial é depois da data final.</AlertDescription>
            </Alert>
          ) : log.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : log.isError ? (
            <Alert variant="destructive">
              <AlertTitle>Histórico indisponível</AlertTitle>
              <AlertDescription>
                {log.error instanceof Error ? log.error.message : "Erro desconhecido ao ler o histórico."}
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {resumo.total} registro(s): {resumo.sucesso} com sucesso, {resumo.erro} com erro
                {resumo.destrutivas > 0 ? `, ${resumo.destrutivas} desativação(ões) ou exclusão(ões) concluída(s)` : ""}.
              </p>
              {linhas.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {filtrado
                    ? "Nenhum registro bate com os filtros."
                    : "Nenhum provisionamento registrado até agora."}
                </p>
              ) : (
                <div className="max-h-[520px] overflow-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Quando</TableHead>
                        <TableHead>Operação</TableHead>
                        <TableHead>E-mail do usuário</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Erro</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {linhas.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell className="whitespace-nowrap">{dataHora(l.created_at)}</TableCell>
                          <TableCell>
                            <Badge variant={operacaoDestrutiva(l.operation) ? "outline" : "secondary"}>
                              {rotuloOperacao(l.operation)}
                            </Badge>
                          </TableCell>
                          <TableCell>{l.target_email ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={l.status === "error" ? "destructive" : "secondary"}>
                              {rotuloStatus(l.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-muted-foreground" title={l.error_message ?? undefined}>
                            {l.error_message ?? "—"}
                          </TableCell>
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
    </div>
  );
}
