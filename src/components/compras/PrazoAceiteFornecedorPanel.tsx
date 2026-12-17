import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/utils";
import {
  AMOSTRAS_MINIMAS,
  HORAS_ATENCAO,
  fornecedoresPorPrazo,
  horasLegiveis,
  resumoPrazos,
  type LinhaPrazoAceite,
  type Nivel,
} from "./prazoAceiteFornecedor";

export const fetchPrazoAceite = async (): Promise<LinhaPrazoAceite[]> => {
  const { data, error } = await supabase
    .from("prazo_aceite_por_fornecedor")
    .select(
      "fornecedor_id, fornecedor_nome, amostras, aceite_medio_horas, aceite_mediano_horas, aceite_minimo_horas, aceite_maximo_horas, primeiro_aceite_em, ultimo_aceite_em",
    )
    .order("aceite_mediano_horas", { ascending: false, nullsFirst: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
};

const COR: Record<Nivel, string> = {
  ok: "border-success/40 text-success",
  atencao: "border-warning/40 text-warning",
  critico: "border-destructive/40 text-destructive",
};

export function PrazoAceiteFornecedorPanel() {
  const q = useQuery({ queryKey: ["prazo-aceite-fornecedor"], queryFn: fetchPrazoAceite, staleTime: 300_000 });

  const lista = useMemo(() => fornecedoresPorPrazo(q.data), [q.data]);
  const resumo = useMemo(() => resumoPrazos(lista), [lista]);

  return (
    <Card data-testid="prazo-aceite-fornecedor">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Prazo de aceite por fornecedor
          </CardTitle>
          <CardDescription>
            Quanto cada fornecedor demora para aceitar o pedido, da triagem até o início de produção, em horas
            corridas. O número em destaque é a <strong>mediana</strong>: uma única espera fora da curva joga a média
            para cima e esconde o comportamento normal. Abaixo de {AMOSTRAS_MINIMAS} aceites a amostra é pequena
            demais para virar cobrança, e a linha fica marcada.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={`h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {q.isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}

        {!q.isLoading && q.error && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler os prazos de aceite</AlertTitle>
            <AlertDescription>
              {q.error instanceof Error ? q.error.message : "Erro desconhecido"}
            </AlertDescription>
          </Alert>
        )}

        {!q.isLoading && !q.error && lista.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum pedido com aceite registrado pelo fornecedor ainda. A medida só existe quando o início de produção
            vem do aceite do fornecedor.
          </p>
        )}

        {!q.isLoading && !q.error && lista.length > 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Mediana geral</p>
                <p className="mt-1 text-xl font-bold">{horasLegiveis(resumo.medianaGeralHoras)}</p>
                <p className="text-xs text-muted-foreground">
                  entre {resumo.confiaveis} fornecedor(es) com amostra suficiente
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Acima de {HORAS_ATENCAO} h</p>
                <p className="mt-1 text-xl font-bold">{resumo.acimaDoLimite}</p>
                <p className="text-xs text-muted-foreground">fornecedor(es) com amostra suficiente</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Aceites medidos</p>
                <p className="mt-1 text-xl font-bold">{resumo.aceites.toLocaleString("pt-BR")}</p>
                <p className="text-xs text-muted-foreground">em {resumo.fornecedores} fornecedor(es)</p>
              </div>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="text-right">Mediana</TableHead>
                    <TableHead className="text-right">Média</TableHead>
                    <TableHead className="text-right">Mín. / Máx.</TableHead>
                    <TableHead className="text-right">Aceites</TableHead>
                    <TableHead>Último aceite</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lista.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">
                        <span className="flex flex-wrap items-center gap-2">
                          {f.nome}
                          {f.poucasAmostras && (
                            <Badge variant="outline" className="text-[10px]">
                              poucas amostras
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline" className={COR[f.nivel]}>
                          {horasLegiveis(f.medianaHoras)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">{horasLegiveis(f.mediaHoras)}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {horasLegiveis(f.minimoHoras)} / {horasLegiveis(f.maximoHoras)}
                      </TableCell>
                      <TableCell className="text-right">{f.amostras}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {f.ultimoAceiteEm ? formatDateTime(f.ultimoAceiteEm) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default PrazoAceiteFornecedorPanel;
