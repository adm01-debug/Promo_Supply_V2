import { useState } from "react";
import { MessageCircle, Save } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/feedbackToast";
import type { Fornecedor } from "@/types/legacyTypes";

// Rotulo por condicao de pagamento: o valor gravado em cotacoes.condicao_pagamento
// e texto livre e aparece cru no preview do pedido, no PDF e na exportacao, entao
// cada opcao tem o seu rotulo - antes 45 e 60 dias eram gravados como "30 dias".
export const CONDICAO_PAGAMENTO_ROTULOS: Record<string, string> = {
  a_vista: "À vista",
  "30_dias": "30 dias",
  "45_dias": "45 dias",
  "60_dias": "60 dias",
};

export interface ManualCotacaoData {
  fornecedor: string;
  fornecedor_id?: string;
  valorUnitario: number;
  quantidadeDisponivel: number;
  prazoEntrega: number;
  frete: number;
  freteInfo: string;
  condicaoPagamento: string;
  validadeProposta?: string;
  observacoes?: string;
}

/** Linha de `cotacoes` que o modal edita; so os campos que o formulario mostra. */
export interface CotacaoEmEdicao {
  fornecedor_id?: string | null;
  valor_unitario?: number | null;
  quantidade?: number | null;
  prazo_entrega?: number | null;
  valor_frete?: number | null;
  condicao_pagamento?: string | null;
  validade_proposta?: string | null;
  observacoes?: string | null;
}

const FORM_VAZIO = {
  fornecedor: '',
  valorUnitario: '',
  quantidadeDisponivel: '',
  prazoEntrega: '',
  frete: '0',
  condicaoPagamento: 'a_vista',
  validade: '',
  observacoes: '',
};

// A condicao e gravada pelo rotulo ("60 dias"); texto livre antigo que nao
// esta na lista volta cru, para salvar sem trocar a condicao em silencio.
const chaveDaCondicao = (gravada?: string | null) => {
  if (!gravada) return 'a_vista';
  return Object.keys(CONDICAO_PAGAMENTO_ROTULOS).find((k) => CONDICAO_PAGAMENTO_ROTULOS[k] === gravada) ?? gravada;
};

const formDaCotacao = (c?: CotacaoEmEdicao | null) =>
  c
    ? {
        fornecedor: c.fornecedor_id ?? '',
        valorUnitario: c.valor_unitario != null ? String(c.valor_unitario) : '',
        quantidadeDisponivel: c.quantidade != null ? String(c.quantidade) : '',
        prazoEntrega: c.prazo_entrega != null ? String(c.prazo_entrega) : '',
        frete: String(c.valor_frete ?? 0),
        condicaoPagamento: chaveDaCondicao(c.condicao_pagamento),
        validade: c.validade_proposta ? c.validade_proposta.slice(0, 10) : '',
        observacoes: c.observacoes ?? '',
      }
    : FORM_VAZIO;

interface CotacaoManualModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (cotacao: ManualCotacaoData) => void;
  fornecedores: Fornecedor[];
  /**
   * Quantidade pedida na solicitacao. Com ela a tela marca oferta parcial
   * (fornecedor com saldo/lote menor que o pedido) e exige justificativa
   * quando a quantidade cotada passa do que foi pedido - nos dois casos o
   * valor_total da cotacao deixa de ser o do pedido.
   */
  quantidadeSolicitada?: number;
  /**
   * Abre o Zapp com o pedido de cotacao ja escrito para o fornecedor
   * escolhido no formulario (RB-073). Sem telefone valido fica desabilitado.
   */
  onPedirCotacaoNoZapp?: (fornecedorId: string) => void;
  /**
   * Cotacao a editar: preenche o formulario e troca o titulo. O estado inicial
   * vem so desta prop na montagem; para abrir outra cotacao, remonte o modal
   * com outra `key`.
   */
  cotacao?: CotacaoEmEdicao | null;
}

export const CotacaoManualModal = ({ 
  open, 
  onOpenChange, 
  onSave, 
  fornecedores,
  quantidadeSolicitada,
  onPedirCotacaoNoZapp,
  cotacao,
}: CotacaoManualModalProps) => {
  const [formData, setFormData] = useState(() => formDaCotacao(cotacao));
  const editando = Boolean(cotacao);
  const condicaoForaDaLista =
    formData.condicaoPagamento in CONDICAO_PAGAMENTO_ROTULOS ? null : formData.condicaoPagamento;

  const pedida =
    Number.isFinite(quantidadeSolicitada) && (quantidadeSolicitada as number) > 0
      ? (quantidadeSolicitada as number)
      : null;
  const cotada = Number(formData.quantidadeDisponivel);
  const ofertaParcial = pedida !== null && Number.isFinite(cotada) && cotada > 0 && cotada < pedida;
  const acimaDoPedido = pedida !== null && Number.isFinite(cotada) && cotada > pedida;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Numeric validation: reject empty/NaN; reject decimals on integer fields
    // (the HTML `min="1"` prevents most cases but a paste of "3.7" still gets
    // through here and parseInt would silently truncate to 3).
    const valorUnitario = Number(formData.valorUnitario);
    const quantidadeDisponivel = Number(formData.quantidadeDisponivel);
    const prazoEntrega = Number(formData.prazoEntrega);
    if (!Number.isFinite(valorUnitario) || valorUnitario <= 0) {
      toast.error("Informe um valor unitario maior que zero.");
      return;
    }
    if (!Number.isFinite(quantidadeDisponivel) || quantidadeDisponivel <= 0 || !Number.isInteger(quantidadeDisponivel)) {
      toast.error("Informe uma quantidade inteira maior que zero.");
      return;
    }
    if (!Number.isFinite(prazoEntrega) || prazoEntrega <= 0 || !Number.isInteger(prazoEntrega)) {
      toast.error("Informe o prazo de entrega em dias inteiros maior que zero.");
      return;
    }
    // Cotar MENOS que o pedido e oferta parcial (saldo, lote minimo) e segue
    // com o aviso do formulario. Cotar MAIS infla o valor_total acima do que
    // foi pedido, entao so passa com justificativa nas observacoes.
    if (pedida !== null && quantidadeDisponivel > pedida && !formData.observacoes.trim()) {
      toast.error(`Quantidade cotada (${quantidadeDisponivel}) acima da pedida (${pedida}): justifique em Observações.`);
      return;
    }

    // So fornecedor do cadastro: a cotacao precisa de fornecedor_id real para
    // entrar na comparacao e virar pedido; nome digitado a mao nao vira cadastro.
    if (!formData.fornecedor) {
      toast.error("Selecione um fornecedor cadastrado. Fornecedor novo precisa ser cadastrado em Fornecedores antes da cotacao.");
      return;
    }
    const selectedFornecedor = fornecedores.find(f => f.id === formData.fornecedor);
    if (!selectedFornecedor) {
      toast.error("O fornecedor selecionado nao esta na lista de ativos.");
      return;
    }

    onSave({
      fornecedor: selectedFornecedor.nomeFantasia || '',
      fornecedor_id: formData.fornecedor,
      valorUnitario,
      quantidadeDisponivel,
      prazoEntrega,
      frete: parseFloat(formData.frete) || 0,
      freteInfo: parseFloat(formData.frete) > 0 ? `+R$ ${formData.frete}` : 'Incluso',
      condicaoPagamento: CONDICAO_PAGAMENTO_ROTULOS[formData.condicaoPagamento] ?? formData.condicaoPagamento,
      validadeProposta: formData.validade || undefined,
      observacoes: formData.observacoes.trim() || undefined,
    });

    // Reset form
    setFormData(FORM_VAZIO);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="dialog-desc" className="w-[95vw] max-w-lg max-h-[85vh] overflow-y-auto p-4 sm:p-6">
          <p id="dialog-desc" className="sr-only">Solicitação de cotação manual a um fornecedor fora do catálogo.</p>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Save className="w-5 h-5 text-primary" />
            {editando ? 'Editar cotação' : 'Nova cotação'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Fornecedor */}
          <div className="space-y-2">
            <Label htmlFor="cotacao-fornecedor">Fornecedor *</Label>
            <Select 
              value={formData.fornecedor} 
              onValueChange={(v) => setFormData(prev => ({ ...prev, fornecedor: v }))}
            >
              <SelectTrigger id="cotacao-fornecedor" className="bg-background">
                <SelectValue placeholder="Selecione o fornecedor..." />
              </SelectTrigger>
              <SelectContent className="bg-background border border-border z-50">
                {fornecedores.map(f => (
                  <SelectItem key={f.id} value={f.id}>{f.nomeFantasia}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {fornecedores.length === 0
                ? "Nenhum fornecedor ativo cadastrado: cadastre em Fornecedores antes de lancar a cotacao."
                : "Fornecedor novo precisa ser cadastrado em Fornecedores antes da cotacao, para entrar na comparacao e no pedido."}
            </p>
          </div>

          {/* Valores */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="space-y-2">
              <Label htmlFor="cotacao-valor-unitario">Valor Unitário (R$) *</Label>
              <Input
                id="cotacao-valor-unitario"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0,00"
                value={formData.valorUnitario}
                onChange={(e) => setFormData(prev => ({ ...prev, valorUnitario: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cotacao-quantidade">Quantidade Disponível *</Label>
              <Input
                id="cotacao-quantidade"
                type="number"
                min="1"
                placeholder="0"
                value={formData.quantidadeDisponivel}
                onChange={(e) => setFormData(prev => ({ ...prev, quantidadeDisponivel: e.target.value }))}
                aria-describedby={ofertaParcial || acimaDoPedido ? "cotacao-quantidade-aviso" : undefined}
                required
              />
              {pedida !== null && (ofertaParcial || acimaDoPedido) && (
                <p id="cotacao-quantidade-aviso" className="text-xs font-medium text-amber-600 dark:text-amber-500">
                  {ofertaParcial
                    ? `Oferta parcial: cobre ${cotada} de ${pedida} pedidos — faltam ${pedida - cotada}. O total da cotação será calculado sobre ${cotada}.`
                    : `Acima do pedido (${pedida}): justifique em Observações para salvar.`}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="space-y-2">
              <Label htmlFor="cotacao-prazo">Prazo Entrega (dias) *</Label>
              <Input
                id="cotacao-prazo"
                type="number"
                min="1"
                placeholder="0"
                value={formData.prazoEntrega}
                onChange={(e) => setFormData(prev => ({ ...prev, prazoEntrega: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cotacao-frete">Valor Frete (R$)</Label>
              <Input
                id="cotacao-frete"
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00 (se incluso)"
                value={formData.frete}
                onChange={(e) => setFormData(prev => ({ ...prev, frete: e.target.value }))}
              />
            </div>
          </div>

          {/* Condição de Pagamento */}
          <div className="space-y-2">
            <Label htmlFor="cotacao-condicao">Condição de Pagamento *</Label>
            <Select 
              value={formData.condicaoPagamento} 
              onValueChange={(v) => setFormData(prev => ({ ...prev, condicaoPagamento: v }))}
            >
              <SelectTrigger id="cotacao-condicao" className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border border-border z-50">
                <SelectItem value="a_vista">À vista</SelectItem>
                <SelectItem value="30_dias">30 dias</SelectItem>
                <SelectItem value="45_dias">45 dias</SelectItem>
                <SelectItem value="60_dias">60 dias</SelectItem>
                {condicaoForaDaLista && (
                  <SelectItem value={condicaoForaDaLista}>{condicaoForaDaLista}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Validade */}
          <div className="space-y-2">
            <Label htmlFor="cotacao-validade">Validade da Cotação</Label>
            <Input
              id="cotacao-validade"
              type="date"
              value={formData.validade}
              onChange={(e) => setFormData(prev => ({ ...prev, validade: e.target.value }))}
            />
          </div>

          {/* Observações */}
          <div className="space-y-2">
            <Label htmlFor="cotacao-observacoes">Observações</Label>
            <Textarea
              id="cotacao-observacoes"
              placeholder="Informações adicionais..."
              value={formData.observacoes}
              onChange={(e) => setFormData(prev => ({ ...prev, observacoes: e.target.value }))}
              rows={3}
            />
          </div>

          {/* Ações */}
          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-border">
            {onPedirCotacaoNoZapp && (
              <Button
                type="button"
                variant="outline"
                className="mr-auto"
                disabled={!formData.fornecedor}
                onClick={() => onPedirCotacaoNoZapp(formData.fornecedor)}
                data-testid="cotacao-pedir-no-zapp"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Pedir cotação no Zapp
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              <Save className="w-4 h-4 mr-2" />
              Salvar Cotação
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
