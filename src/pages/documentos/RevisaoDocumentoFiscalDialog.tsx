import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ExternalLink, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "@/lib/feedbackToast";
import { logger } from "@/lib/logger";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { validarRevisaoFiscal, type CamposRevisaoFiscal } from "./revisaoFiscal";

type FiscalDocumentRow = Database["public"]["Tables"]["fiscal_documents"]["Row"];

interface Props {
  documento: FiscalDocumentRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRevisado?: () => void;
}

/**
 * QA J7-28: a nota lida pela IA entra como `pendente` e precisa de uma tela para
 * conferir/corrigir o que o modelo leu e decidir entre validar (entra no acervo)
 * ou rejeitar (motivo registrado em `notes`).
 */
/** Cada nota abre um formulario novo: o estado nasce da nota, sem efeito. */
export const RevisaoDocumentoFiscalDialog = (props: Props) =>
  props.documento ? <FormularioRevisao key={props.documento.id} {...props} documento={props.documento} /> : null;

const FormularioRevisao = ({ documento, open, onOpenChange, onRevisado }: Props & {
  documento: FiscalDocumentRow;
}) => {
  const queryClient = useQueryClient();
  const [campos, setCampos] = useState<CamposRevisaoFiscal>(() => ({
    numero_nf: documento.numero_nf ?? "",
    serie: documento.serie ?? "",
    data_emissao: documento.data_emissao ?? "",
    valor_total: String(Number(documento.valor_total)),
  }));
  const [motivoRejeicao, setMotivoRejeicao] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const filePath = documento.file_path;
  const { data: arquivoHref } = useQuery({
    queryKey: ["fiscal-arquivo", filePath],
    queryFn: () => resolveStoredFileUrl("fiscal-documents", filePath as string),
    enabled: !!filePath && open,
    staleTime: 30 * 60 * 1000,
    placeholderData: undefined,
  });

  const fechar = () => {
    queryClient.invalidateQueries({ queryKey: ["fiscal-documents"] });
    onRevisado?.();
    onOpenChange(false);
  };

  const gravar = useMutation({
    mutationFn: async (dados: Database["public"]["Tables"]["fiscal_documents"]["Update"]) => {
      const { data, error } = await supabase
        .from("fiscal_documents")
        .update(dados)
        .eq("id", documento.id)
        .select("id");
      if (error) throw error;
      // RLS devolve 0 linhas sem erro: sem conferir, a tela diria "validada" com
      // a nota ainda pendente no banco.
      if (!data || data.length === 0) {
        throw new Error("Nada foi gravado: sem permissão para alterar esta nota.");
      }
    },
    onSuccess: (_r, dados) => {
      toast.success(
        dados.status === "rejeitada"
          ? `Nota ${documento.numero_nf} rejeitada.`
          : `Nota ${dados.numero_nf ?? documento.numero_nf} validada e liberada para conciliação.`,
      );
      fechar();
    },
    onError: (err: unknown) => {
      logger.error("fiscal_documents.revisao_falhou", { error: err });
      const mensagem = err instanceof Error ? err.message : "Erro desconhecido";
      setErro(mensagem);
      toast.error("Erro ao gravar a revisão: " + mensagem);
    },
  });

  const validar = () => {
    const resultado = validarRevisaoFiscal(campos);
    if (!resultado.ok) {
      setErro(resultado.motivo);
      return;
    }
    setErro(null);
    // Validade: a data informada tem que ser real (2026-02-31 passaria no
    // formato AAAA-MM-DD e viraria 03/03 no banco).
    gravar.mutate({
      ...resultado.campos,
      status: "validada",
    });
  };

  const rejeitar = () => {
    const motivo = motivoRejeicao.trim();
    if (motivo.length < 5) {
      setErro("Descreva o motivo da rejeição (mínimo 5 caracteres).");
      return;
    }
    setErro(null);
    gravar.mutate({
      status: "rejeitada",
      reconciliation_notes: `Rejeitada na revisão: ${motivo}`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby="revisao-desc">
        <DialogHeader>
          <DialogTitle>Revisar nota {documento.numero_nf}</DialogTitle>
          <DialogDescription id="revisao-desc">
            Campos lidos pela IA. Corrija o que estiver errado e valide, ou rejeite a nota informando o motivo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {arquivoHref ? (
            <Button variant="outline" size="sm" asChild>
              <a href={arquivoHref} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-2" aria-hidden="true" />
                Abrir arquivo enviado
              </a>
            </Button>
          ) : filePath ? (
            <p className="text-xs text-muted-foreground">Não foi possível gerar o link do arquivo.</p>
          ) : null}

          <div>
            <Label htmlFor="revisao-numero">Número da NF-e</Label>
            <Input
              id="revisao-numero"
              inputMode="numeric"
              value={campos.numero_nf}
              onChange={e => setCampos(c => ({ ...c, numero_nf: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="revisao-serie">Série</Label>
              <Input
                id="revisao-serie"
                inputMode="numeric"
                value={campos.serie}
                onChange={e => setCampos(c => ({ ...c, serie: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="revisao-data">Data de emissão</Label>
              <Input
                id="revisao-data"
                type="date"
                value={campos.data_emissao}
                onChange={e => setCampos(c => ({ ...c, data_emissao: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="revisao-valor">Valor total</Label>
            <Input
              id="revisao-valor"
              inputMode="decimal"
              value={campos.valor_total}
              onChange={e => setCampos(c => ({ ...c, valor_total: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="revisao-motivo">Motivo da rejeição (só se for rejeitar)</Label>
            <Textarea
              id="revisao-motivo"
              value={motivoRejeicao}
              onChange={e => setMotivoRejeicao(e.target.value)}
              placeholder="Ex.: valor total ilegível no PDF; nota é de outro fornecedor"
            />
          </div>

          {erro && (
            <p role="alert" className="text-sm text-destructive">{erro}</p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={gravar.isPending}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={rejeitar} disabled={gravar.isPending}>
            Rejeitar
          </Button>
          <Button onClick={validar} disabled={gravar.isPending}>
            {gravar.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
            Validar nota
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
