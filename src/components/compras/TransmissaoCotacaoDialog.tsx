import { useMemo, useState } from "react";
import { MessageCircle, Send, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildZappConversaUrl } from "@/lib/zappWeb";
import {
  FILTROS_TRANSMISSAO_VAZIOS,
  filtrarFornecedoresParaTransmissao,
  modelosDisponiveis,
  montarMensagemCotacao,
  ordenarParaTransmissao,
  telefoneValido,
  type DemandaParaCotacao,
  type FiltrosTransmissao,
  type FornecedorTransmissao,
  type ModeloTransmissao,
} from "@/pages/cotacao/transmissaoFornecedor";

const TODOS = "__todos__";

export interface TransmissaoCotacaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Fornecedores ativos com cidade/estado/segmento/telefone do espelho do Singu. */
  fornecedores: readonly FornecedorTransmissao[];
  demanda: DemandaParaCotacao;
  /** Ids de fornecedor que ja tem proposta lancada nesta solicitacao. */
  jaCotaram?: ReadonlySet<string>;
  comprador?: string | null;
}

/**
 * RB-073 - pede a cotacao ao fornecedor pelo Zapp, com os textos-modelo que
 * antes existiam so no n8n (N2-129/N2-130). Nada e enviado daqui: o botao abre
 * a conversa no Zapp com o rascunho pronto, e quem atende envia.
 */
export const TransmissaoCotacaoDialog = ({
  open,
  onOpenChange,
  fornecedores,
  demanda,
  jaCotaram,
  comprador,
}: TransmissaoCotacaoDialogProps) => {
  const modelos = useMemo(() => modelosDisponiveis(demanda), [demanda]);
  const [modelo, setModelo] = useState<ModeloTransmissao>(modelos[0]?.valor ?? "disponibilidade");
  const [filtros, setFiltros] = useState<FiltrosTransmissao>(FILTROS_TRANSMISSAO_VAZIOS);

  const filtrados = useMemo(
    () =>
      ordenarParaTransmissao(
        filtrarFornecedoresParaTransmissao(fornecedores, filtros, { jaCotaram }),
        { jaCotaram },
      ),
    [fornecedores, filtros, jaCotaram],
  );

  const opcoesCidade = useMemo(
    () =>
      [...new Set(fornecedores.map((f) => (f.cidade ?? "").trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [fornecedores],
  );
  const opcoesSegmento = useMemo(
    () =>
      [...new Set(fornecedores.map((f) => (f.segmento ?? "").trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [fornecedores],
  );

  const urlDoFornecedor = (fornecedor: FornecedorTransmissao): string | null =>
    buildZappConversaUrl(fornecedor.telefone, {
      ref: `fornecedor:${fornecedor.id}`,
      texto: montarMensagemCotacao(modelo, demanda, { comprador }, fornecedor.nome),
    });

  const abrirNoZapp = (fornecedor: FornecedorTransmissao) => {
    const url = urlDoFornecedor(fornecedor);
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  /** Abre uma aba por fornecedor; o navegador pode bloquear a partir da segunda. */
  const abrirTodos = () => {
    for (const fornecedor of filtrados) {
      const url = urlDoFornecedor(fornecedor);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const comTelefone = filtrados.filter((f) => telefoneValido(f.telefone)).length;
  const rotuloModelo = modelos.find((m) => m.valor === modelo)?.rotulo ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="transmissao-desc"
        className="w-[95vw] max-w-2xl max-h-[85vh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="w-5 h-5 text-primary" />
            Pedir cotação pelo Zapp
          </DialogTitle>
          <DialogDescription id="transmissao-desc">
            Escolha o texto-modelo e os fornecedores. O botão abre a conversa no Zapp com a mensagem
            pronta — o envio é feito por quem atende, no número da empresa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="transmissao-modelo">Texto-modelo</Label>
            <Select value={modelo} onValueChange={(v) => setModelo(v as ModeloTransmissao)}>
              <SelectTrigger id="transmissao-modelo" className="bg-background">
                <SelectValue placeholder="Escolha o texto" />
              </SelectTrigger>
              <SelectContent className="bg-background border border-border z-50">
                {modelos.map((m) => (
                  <SelectItem key={m.valor} value={m.valor}>
                    {m.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="transmissao-cidade">Cidade</Label>
              <Select
                value={filtros.cidade || TODOS}
                onValueChange={(v) =>
                  setFiltros((f) => ({ ...f, cidade: v === TODOS ? "" : v }))
                }
              >
                <SelectTrigger id="transmissao-cidade" className="bg-background">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent className="bg-background border border-border z-50">
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {opcoesCidade.map((cidade) => (
                    <SelectItem key={cidade} value={cidade}>
                      {cidade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transmissao-uf">UF</Label>
              <Input
                id="transmissao-uf"
                value={filtros.uf ?? ""}
                maxLength={2}
                placeholder="SP"
                onChange={(e) =>
                  setFiltros((f) => ({ ...f, uf: e.target.value.toUpperCase().trim() }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="transmissao-segmento">Segmento</Label>
              <Select
                value={filtros.segmento || TODOS}
                onValueChange={(v) =>
                  setFiltros((f) => ({ ...f, segmento: v === TODOS ? "" : v }))
                }
              >
                <SelectTrigger id="transmissao-segmento" className="bg-background">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent className="bg-background border border-border z-50">
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {opcoesSegmento.map((segmento) => (
                    <SelectItem key={segmento} value={segmento}>
                      {segmento}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  id="transmissao-ja-cotaram"
                  aria-label="Só quem já cotou"
                  checked={Boolean(filtros.apenasJaCotaram)}
                  onChange={(e) =>
                    setFiltros((f) => ({ ...f, apenasJaCotaram: e.target.checked }))
                  }
                  data-testid="transmissao-ja-cotaram"
                />
                <label htmlFor="transmissao-ja-cotaram">Só quem já cotou</label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground">
              {filtrados.length} fornecedor(es) · {comTelefone} com telefone válido para o Zapp ·{" "}
              {rotuloModelo}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={comTelefone === 0}
              onClick={abrirTodos}
            >
              <Users className="w-4 h-4 mr-2" />
              Abrir todos
            </Button>
          </div>

          {filtrados.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum fornecedor ativo com esses filtros. Limpe a cidade/UF/segmento para ver a lista.
            </p>
          ) : (
            <ul className="divide-y divide-border" data-testid="transmissao-lista">
              {filtrados.map((fornecedor) => {
                const valido = telefoneValido(fornecedor.telefone);
                const local = [fornecedor.cidade, fornecedor.estado].filter(Boolean).join("/");
                return (
                  <li key={fornecedor.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{fornecedor.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[local, fornecedor.segmento, fornecedor.telefone].filter(Boolean).join(" · ") ||
                          "Sem cidade/segmento cadastrado"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {jaCotaram?.has(fornecedor.id) && (
                        <Badge variant="outline" className="text-[10px]">
                          já cotou
                        </Badge>
                      )}
                      {!valido && (
                        <span className="text-[10px] uppercase tracking-wide text-amber-600 dark:text-amber-500">
                          sem telefone
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!valido}
                        onClick={() => abrirNoZapp(fornecedor)}
                      >
                        <MessageCircle className="w-4 h-4 mr-1" />
                        Abrir no Zapp
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};