import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  acaoOrcamento, identificacaoOrcamento, mudancasDeValor, resumoAuditoriaOrcamento,
  ROTULO_CAMPO, type BudgetAuditRow,
} from "./budgetAudit";

export const fetchBudgetAudit = async (): Promise<BudgetAuditRow[]> => {
  const { data, error } = await supabase
    .from("budget_audit_logs")
    .select("id, budget_id, user_id, action, old_data, new_data, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as BudgetAuditRow[];
};

const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

const selo = (action: string | null) => {
  const acao = acaoOrcamento(action);
  if (acao === "removido") return <Badge variant="destructive">Removido</Badge>;
  if (acao === "alterado") return <Badge variant="default">Alterado</Badge>;
  if (acao === "criado") return <Badge variant="secondary">Criado</Badge>;
  return <Badge variant="outline">{action ?? "—"}</Badge>;
};

export const BudgetAuditPanel = () => {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["budget-audit-logs"],
    queryFn: fetchBudgetAudit,
    staleTime: 2 * 60 * 1000,
  });

  const linhas = useMemo(() => data ?? [], [data]);
  const resumo = useMemo(() => resumoAuditoriaOrcamento(linhas), [linhas]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="h-5 w-5" aria-hidden="true" />
          Alterações de orçamento
        </CardTitle>
        <CardDescription>
          Toda criação, alteração e remoção de orçamento de departamento, com o valor antes e
          depois. Registro gravado pelo próprio banco; visível apenas para administradores.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler a trilha</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : String(error)} — a leitura é restrita a administradores.
            </AlertDescription>
          </Alert>
        ) : linhas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma alteração de orçamento registrada.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {([
                ["Registros", String(resumo.total)],
                ["Criados", String(resumo.criados)],
                ["Alterados", String(resumo.alterados)],
                ["Aumento de teto", formatCurrency(resumo.aumentoDeTeto)],
                ["Redução de teto", formatCurrency(resumo.reducaoDeTeto)],
              ] as Array<[string, string]>).map(([label, value]) => (
                <div key={label} className="rounded-lg border border-border p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-xl font-semibold">{value}</p>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              Última alteração registrada em {dataHora(resumo.ultimo)}
            </p>

            <div className="rounded-md border">
              <Table aria-label="Alterações de orçamento">
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Orçamento</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>O que mudou</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.slice(0, 50).map((l) => {
                    const mudancas = mudancasDeValor(l);
                    return (
                      <TableRow key={l.id}>
                        <TableCell>{dataHora(l.created_at)}</TableCell>
                        <TableCell className="max-w-[16rem] truncate">{identificacaoOrcamento(l)}</TableCell>
                        <TableCell>{selo(l.action)}</TableCell>
                        <TableCell className="text-xs">
                          {mudancas.length === 0 ? (
                            <span className="text-muted-foreground">Sem mudança de valor</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {mudancas.map((m) => (
                                <li key={m.campo}>
                                  <span className="font-medium">{ROTULO_CAMPO[m.campo]}</span>{": "}
                                  {m.de === null ? "—" : formatCurrency(m.de)}
                                  {" → "}
                                  {m.para === null ? "—" : formatCurrency(m.para)}
                                  {m.delta !== null && m.delta !== 0 ? (
                                    <span className={m.delta > 0 ? "ml-1 text-destructive" : "ml-1 text-green-600"}>
                                      ({m.delta > 0 ? "+" : "−"}{formatCurrency(Math.abs(m.delta))})
                                    </span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {linhas.length > 50 ? (
              <p className="text-xs text-muted-foreground">
                Mostrando os 50 registros mais recentes de {linhas.length}.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
};
