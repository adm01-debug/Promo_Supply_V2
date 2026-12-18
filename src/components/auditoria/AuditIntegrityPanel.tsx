import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FileCheck2, FileWarning, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export interface AuditIntegrityResult {
  situacao: string;
  total_registros: number;
  verificados_ate: number;
  primeiro_divergente: string | null;
  sequencia_divergente: number | null;
  detalhe: string;
}

export const verificarIntegridadeAuditoria = async (): Promise<AuditIntegrityResult> => {
  const { data, error } = await supabase.rpc("verificar_integridade_audit_logs");
  if (error) throw new Error(error.message);
  const linha = (data as AuditIntegrityResult[] | null)?.[0];
  if (!linha) throw new Error("A verificação não devolveu resultado.");
  return linha;
};

export const AuditIntegrityPanel = () => {
  const { mutate, data, isPending, isError, error } = useMutation({
    mutationFn: verificarIntegridadeAuditoria,
  });

  const adulterado = data?.situacao === "ADULTERADO";

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            {adulterado ? (
              <FileWarning className="h-5 w-5 text-destructive" />
            ) : (
              <FileCheck2 className="h-5 w-5 text-green-500" />
            )}
            Integridade da trilha de auditoria
          </CardTitle>
          <CardDescription>
            Recalcula o encadeamento de hashes registro a registro para provar que nenhum
            lançamento foi apagado, reordenado ou editado.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isPending}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isPending ? "animate-spin" : ""}`} />
          Verificar agora
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isPending && <Skeleton className="h-16 w-full" />}

        {!isPending && isError && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível verificar</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : String(error)}
            </AlertDescription>
          </Alert>
        )}

        {!isPending && !isError && !data && (
          <p className="text-sm text-muted-foreground">
            Nenhuma verificação nesta sessão. Use &quot;Verificar agora&quot; para conferir a cadeia completa.
          </p>
        )}

        {!isPending && !isError && data && (
          <Alert variant={adulterado ? "destructive" : "default"}>
            <AlertTitle className="flex items-center gap-2">
              <Badge variant={adulterado ? "destructive" : "secondary"}>{data.situacao}</Badge>
              {data.verificados_ate} de {data.total_registros} registro(s) conferido(s)
            </AlertTitle>
            <AlertDescription className="space-y-1">
              <p>{data.detalhe}</p>
              {adulterado && data.sequencia_divergente !== null && (
                <p className="font-mono text-xs">
                  Primeiro registro divergente: sequência {data.sequencia_divergente}
                  {data.primeiro_divergente ? ` · id ${data.primeiro_divergente}` : ""}
                </p>
              )}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};
