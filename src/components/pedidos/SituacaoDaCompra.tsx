import { useState } from "react";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { Loader2, PackageCheck } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { MOTIVO_DO_SALDO_RETIDO } from "@/hooks/usePedidoOcorrencias";
import { useSituacaoDaCompra } from "@/hooks/useSituacaoDaCompra";
import { TriagemRecebimentoCard } from "./TriagemRecebimentoCard";

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Quantas peças o Estoque aprovou, se o saldo do fabricante está retido e por quê, e a saída para
 * quando o fornecedor não vai completar a ordem: Compras encerra e escreve só o motivo.
 */
export function SituacaoDaCompra({
  pedido,
}: {
  pedido: { id: string; triagem_ok_em?: string | null; triagem_resumo?: unknown };
}) {
  const { data, isLoading, isError, encerrar, encerrando } = useSituacaoDaCompra(pedido.id);
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");

  const confirmar = async () => {
    if (await encerrar(motivo)) {
      setAberto(false);
      setMotivo("");
    }
  };

  return (
    <>
      <Card className="p-8 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl space-y-4" data-testid="situacao-da-compra">
        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-sky-400" />
          Peças aprovadas pelo Estoque
        </h3>
        {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Carregando a situação da compra" />}
        {isError && <p className="text-sm text-destructive">Não foi possível carregar a situação desta ordem.</p>}
        {!isLoading && !isError && !data && <p className="text-sm text-muted-foreground">Disponível para Compras e Financeiro.</p>}
        {data && (
          <>
            <p className="text-2xl font-black text-white">
              {data.quantidade_aprovada} de {data.quantidade_total ?? "?"}
            </p>
            {data.encerrada_em ? (
              <p className="text-sm text-zinc-300">
                Ordem encerrada em {format(parseISO(data.encerrada_em), "dd/MM/yyyy HH:mm")} com {data.quantidade_final} peças
                {data.valor_devido !== null && `. Total devido: ${reais.format(data.valor_devido)}`}
                {data.encerramento_motivo && `. Motivo: ${data.encerramento_motivo}`}
              </p>
            ) : (
              data.triagens > 0 && (
                <p className="text-sm text-zinc-300">
                  {data.saldo_retido_por
                    ? `Saldo do fabricante retido: ${MOTIVO_DO_SALDO_RETIDO[data.saldo_retido_por] ?? data.saldo_retido_por}.`
                    : "Quantidade completa: o saldo do fabricante pode sair."}
                </p>
              )
            )}
            {!data.encerrada_em && (data.aguarda_aprovacao_de ?? 0) > 0 && (
              <p className="text-sm text-amber-300">
                Falta o Estoque aprovar as {data.aguarda_aprovacao_de} peças que Compras aceitou. O pedido de nova triagem vai sozinho; sem a
                aprovação, elas não são pagas.
              </p>
            )}
            {data.pode_encerrar && (
              <Button size="sm" variant="outline" onClick={() => setAberto(true)} data-testid="compra-encerrar">
                O fornecedor não vai completar
              </Button>
            )}
          </>
        )}
      </Card>
      <TriagemRecebimentoCard triagemOkEm={pedido.triagem_ok_em} resumo={pedido.triagem_resumo} retidoPor={data?.saldo_retido_por} />

      {data && (
        <AlertDialog open={aberto} onOpenChange={setAberto}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Encerrar a ordem com {data.quantidade_aprovada} de {data.quantidade_total} peças?
              </AlertDialogTitle>
              <AlertDialogDescription>
                A quantidade é a que o Estoque aprovou. O Financeiro paga só essas peças e o Estoque deixa de esperar o resto. Não dá para
                desfazer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              aria-label="Motivo do encerramento"
              placeholder="Por que a ordem fecha com menos peças (sem nome nem telefone de pessoa)"
              data-testid="compra-encerrar-motivo"
            />
            <AlertDialogFooter>
              <AlertDialogCancel disabled={encerrando}>Voltar</AlertDialogCancel>
              <Button disabled={encerrando || motivo.trim().length < 5} onClick={confirmar} data-testid="compra-encerrar-confirmar">
                {encerrando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Encerrar a ordem
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
