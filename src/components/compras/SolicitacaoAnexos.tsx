/**
 * Lista os anexos de uma solicitação e abre cada um.
 *
 * Até a migration `20261220140000` o anexo subia e nunca mais era visto: nenhuma
 * tela lia o prefixo `documentos/.../solicitacoes/<id>/` e o papel `buyer` nem
 * tinha SELECT em `storage.objects` para ele. Quem ia cotar não via a arte.
 *
 * Carrega sob demanda (`enabled` só quando aberto) para não disparar uma consulta
 * por cartão na lista de solicitações.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileText, Loader2, Paperclip } from "lucide-react";

import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";
import { toast } from "@/lib/feedbackToast";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import {
  buscarAnexosDaSolicitacao, envioLegivel, nomeLegivelDoAnexo, resumoDosAnexos, tamanhoLegivel,
} from "@/features/solicitacoes/anexos";

interface SolicitacaoAnexosProps {
  solicitacaoId: string;
}

export const SolicitacaoAnexos = ({ solicitacaoId }: SolicitacaoAnexosProps) => {
  const [aberto, setAberto] = useState(false);
  const [abrindo, setAbrindo] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["solicitacao-anexos", solicitacaoId],
    queryFn: () => buscarAnexosDaSolicitacao(solicitacaoId),
    enabled: aberto,
    staleTime: 60_000,
  });

  const anexos = data ?? [];

  const abrir = async (caminho: string) => {
    setAbrindo(caminho);
    try {
      const url = await resolveStoredFileUrl("documentos", caminho);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      logger.error("Erro ao abrir anexo da solicitacao", { err, caminho });
      toast.error("Não foi possível abrir o anexo.");
    } finally {
      setAbrindo(null);
    }
  };

  return (
    <div className="space-y-2" data-testid="solicitacao-anexos">
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-[11px] text-zinc-400 hover:text-zinc-100"
        onClick={() => setAberto((a) => !a)}
        data-testid="alternar-anexos"
        aria-expanded={aberto}
      >
        <Paperclip className="h-3.5 w-3.5 mr-1.5" />
        {aberto ? "Ocultar anexos" : "Ver anexos"}
      </Button>

      {aberto && (
        <div className="rounded-md border border-zinc-800 bg-zinc-950/40 p-2 space-y-1.5">
          {isLoading && (
            <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin" />
              Carregando anexos…
            </p>
          )}

          {/* Falha de leitura nao pode aparecer como "nenhum anexo": a tela
              afirmaria que a solicitacao veio sem arte quando pode ter vindo com. */}
          {!isLoading && error && (
            <p className="text-[11px] text-rose-400" data-testid="anexos-erro">
              Não foi possível ler os anexos desta solicitação.
            </p>
          )}

          {!isLoading && !error && anexos.length === 0 && (
            <p className="text-[11px] text-zinc-500" data-testid="anexos-vazio">
              {resumoDosAnexos(0)} nesta solicitação.
            </p>
          )}

          {!isLoading && !error && anexos.length > 0 && (
            <>
              <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">
                {resumoDosAnexos(anexos.length)}
              </p>
              <ul className="space-y-1">
                {anexos.map((anexo) => (
                  <li key={anexo.caminho} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate text-[11px] text-zinc-200" title={nomeLegivelDoAnexo(anexo.nome)}>
                        {nomeLegivelDoAnexo(anexo.nome)}
                      </span>
                      <span className="shrink-0 text-[10px] text-zinc-500">
                        {tamanhoLegivel(anexo.tamanho_bytes)} · {envioLegivel(anexo.enviado_em)}
                      </span>
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-[10px] shrink-0"
                      disabled={abrindo === anexo.caminho}
                      onClick={() => void abrir(anexo.caminho)}
                    >
                      {abrindo === anexo.caminho
                        ? <Loader2 className="h-3 w-3 animate-spin" />
                        : <Download className="h-3 w-3" />}
                      <span className="ml-1">Abrir</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SolicitacaoAnexos;
