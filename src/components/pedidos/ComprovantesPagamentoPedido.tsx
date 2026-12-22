import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { AlertTriangle, FileCheck2, Loader2, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/features/auth";
import { useComprovantesFornecedor, type ComprovanteFornecedor } from "@/hooks/useComprovantesFornecedor";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { formatCurrency } from "@/lib/utils";
import { diferencaDoComprovante, parcelasComDiferenca } from "./diferencaDoComprovante";

const ROTULO: Record<ComprovanteFornecedor["envio_status"], string> = {
  aguardando_arquivo: "Aguardando o arquivo do Financeiro",
  pendente_envio: "Enviar ao fornecedor",
  enviado: "Enviado ao fornecedor",
};

function VerComprovante({ caminho }: { caminho: string }) {
  const { data: href, isError } = useQuery({
    queryKey: ["comprovante-url", caminho],
    queryFn: () => resolveStoredFileUrl("comprovantes", caminho),
  });
  if (isError) return <span className="text-xs text-destructive">Não foi possível abrir o arquivo (ausente ou sem permissão).</span>;
  if (!href) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Abrindo comprovante" />;
  return (
    <Button variant="outline" size="sm" asChild>
      <a href={href} target="_blank" rel="noopener noreferrer">Ver comprovante</a>
    </Button>
  );
}

/**
 * RB-013: comprovantes de pagamento desta OC. O Finance paga e devolve o comprovante; quem o
 * envia ao fornecedor é Compras, pelo Zapp (canal do cadastro), uma vez só (B2). Enquanto o
 * gateway de envio do Zapp não existe, este cartão é a tarefa "Enviar comprovante": mostra o
 * que falta enviar e deixa marcar como enviado (o banco recusa a 2ª marcação).
 */
export function ComprovantesPagamentoPedido({ pedidoId }: { pedidoId: string }) {
  const { hasRole } = useAuth();
  const { data, isLoading, isError, marcarEnviado, marcando } = useComprovantesFornecedor(pedidoId);
  const podeEnviar = hasRole(["buyer", "coordinator", "admin"]);

  return (
    <Card className="p-8 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl" data-testid="comprovantes-pagamento">
      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-2">
        <FileCheck2 className="w-4 h-4 text-emerald-400" />
        Comprovantes de pagamento
      </h3>
      {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Carregando comprovantes" />}
      {isError && <p className="text-sm text-destructive">Não foi possível carregar os comprovantes desta OC.</p>}
      {!isLoading && !isError && (data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum pagamento confirmado pelo Financeiro para esta OC ainda.</p>
      )}
      <ul className="space-y-4">
        {(data ?? []).map((c) => {
          const diferenca = diferencaDoComprovante(c.valor, c.valor_solicitado);
          return (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3" data-testid="comprovante-linha">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                Parcela {c.parcela}/{c.total_parcelas} · {formatCurrency(c.valor)}
              </p>
              {diferenca.texto && (
                <p
                  className="text-xs font-semibold text-amber-300 flex items-center gap-1"
                  data-testid={`comprovante-diferenca-${c.id}`}
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {diferenca.texto}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Pago em {format(parseISO(c.data_pagamento), "dd/MM/yyyy")}
                {c.envio_status === "enviado" && c.enviado_em && ` · enviado ao fornecedor em ${format(parseISO(c.enviado_em), "dd/MM/yyyy HH:mm")}`}
              </p>
              {c.envio_status === "aguardando_arquivo" && c.arquivo_erro && (
                <p className="text-xs text-destructive">O arquivo ainda não foi guardado ({c.arquivo_erro}); o Financeiro reenvia sozinho.</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] uppercase tracking-widest">{ROTULO[c.envio_status]}</Badge>
              {c.arquivo_caminho && <VerComprovante caminho={c.arquivo_caminho} />}
              {podeEnviar && c.envio_status === "pendente_envio" && (
                <Button size="sm" disabled={marcando === c.id} onClick={() => marcarEnviado(c.id)} className="gap-2">
                  <Send className="h-4 w-4" />
                  Marcar como enviado
                </Button>
              )}
            </div>
          </li>
          );
        })}
      </ul>
      {parcelasComDiferenca(data ?? []) > 0 && (
        <p className="mt-6 text-xs text-amber-300" data-testid="comprovantes-com-diferenca">
          {parcelasComDiferenca(data ?? []) === 1
            ? "1 parcela foi paga em valor diferente do pedido nesta OC. Confira com o Financeiro antes de cobrar o fornecedor."
            : `${parcelasComDiferenca(data ?? [])} parcelas foram pagas em valor diferente do pedido nesta OC. Confira com o Financeiro antes de cobrar o fornecedor.`}
        </p>
      )}
      {podeEnviar && (data ?? []).some((c) => c.envio_status === "pendente_envio") && (
        <p className="mt-6 text-xs text-muted-foreground">
          Envie o comprovante pelo Zapp, no canal do cadastro do fornecedor, uma única vez, e marque como enviado.
        </p>
      )}
    </Card>
  );
}
