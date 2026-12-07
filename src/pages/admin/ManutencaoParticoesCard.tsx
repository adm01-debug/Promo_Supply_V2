import { useState } from "react";
import { DatabaseZap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";
import { resumirManutencao, type LinhaManutencao } from "./manutencaoParticoes";

const ManutencaoParticoesCard = () => {
  const [confirmando, setConfirmando] = useState(false);
  const [rodando, setRodando] = useState(false);
  const [linhas, setLinhas] = useState<LinhaManutencao[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const executar = async () => {
    setConfirmando(false);
    setRodando(true);
    setErro(null);
    setLinhas(null);
    try {
      const { data, error } = await supabase.functions.invoke("maintain-partitions", { method: "POST" });
      if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao rodar a manutenção de partições."));
      const resumo = resumirManutencao(data);
      setLinhas(resumo);
      if (resumo.some((l) => l.situacao === "erro")) toast.error("Manutenção terminou com erro em alguma tabela.");
      else toast.success("Manutenção de partições executada.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Falha ao rodar a manutenção de partições.";
      setErro(msg);
      toast.error(msg);
    } finally {
      setRodando(false);
    }
  };

  return (
    <div className="rounded-lg border border-border p-3 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium">
            <DatabaseZap className="h-4 w-4 text-primary" aria-hidden="true" />
            Manutenção de partições (audit_logs, telemetry_logs)
          </p>
          <p className="text-xs text-muted-foreground">
            Não há agendamento: hoje as duas tabelas não são particionadas por decisão registrada, então
            a execução manual só confirma isso. Quando forem particionadas, ela cria as partições
            futuras e apaga as que passaram da retenção.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setConfirmando(true)} disabled={rodando}>
          {rodando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Rodar manutenção agora
        </Button>
      </div>

      {erro ? (
        <Alert variant="destructive">
          <AlertTitle>Manutenção não executada</AlertTitle>
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      ) : null}

      {linhas !== null ? (
        linhas.length === 0 ? (
          <p className="text-xs text-muted-foreground">A função respondeu sem nenhuma tabela no resultado.</p>
        ) : (
          <ul className="space-y-1 text-xs">
            {linhas.map((l) => (
              <li key={l.tabela} className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{l.tabela}</span>
                <Badge variant={l.situacao === "erro" ? "destructive" : l.situacao === "ok" ? "secondary" : "outline"}>
                  {l.situacao === "erro" ? "erro" : l.situacao === "ok" ? "executada" : "ignorada"}
                </Badge>
                <span className="text-muted-foreground">{l.detalhe}</span>
              </li>
            ))}
          </ul>
        )
      ) : null}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rodar a manutenção de partições?</AlertDialogTitle>
            <AlertDialogDescription>
              Em tabelas particionadas, esta rotina apaga as partições mais antigas que a retenção
              (audit_logs: 24 meses; telemetry_logs: 12 meses), sem volta. Em tabelas não particionadas
              não faz nada. Confirma?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void executar()}>Rodar agora</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ManutencaoParticoesCard;
