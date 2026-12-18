import { useState } from "react";
import {
  AlertCircle, Check, Loader2, CheckCircle2, X, Save, Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, formatCurrency } from '@/lib/utils';
import { parseQuantidade, type PendingOrder } from "./recebimentoHelpers";
import { ReceivingChecklistCard } from "./ReceivingChecklistCard";
import type { ChecklistDraft } from "./recebimentoChecklist";

interface ReceivingFormViewProps {
  order: PendingOrder;
  receivedQty: Record<string, number>;
  itemNotes: Record<string, string>;
  generalNote: string;
  saving: boolean;
  isOnline: boolean;
  onBack: () => void;
  onSetReceivedQty: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  onSetItemNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onSetGeneralNote: (note: string) => void;
  onSave: () => void;
  totalOrdered: number;
  totalReceived: number;
  progress: number;
  isComplete: boolean;
  generateComplementary: boolean;
  onSetGenerateComplementary: (value: boolean) => void;
  checklist: ChecklistDraft;
  onSetChecklist: (draft: ChecklistDraft) => void;
  /** CDs que tem linha de estoque: a entrada de recebimento e lancada em um deles. */
  locaisEstoque?: string[];
  /** Produtos do cadastro, para vincular item que ainda nao tem produto no pedido. */
  produtos?: Array<{ id: string; codigo: string | null; nome: string }>;
  lancarEstoque?: boolean;
  onSetLancarEstoque?: (value: boolean) => void;
  localizacaoEstoque?: string;
  onSetLocalizacaoEstoque?: (value: string) => void;
  produtoPorItem?: Record<string, string>;
  onSetProdutoDoItem?: (itemId: string, produtoId: string) => void;
}

export function ReceivingFormView({
  order, receivedQty, itemNotes, generalNote, saving, isOnline,
  onBack, onSetReceivedQty, onSetItemNotes, onSetGeneralNote, onSave,
  totalOrdered, totalReceived, progress,
  isComplete, generateComplementary, onSetGenerateComplementary,
  checklist, onSetChecklist,
  locaisEstoque = [], produtos = [],
  lancarEstoque = false, onSetLancarEstoque,
  localizacaoEstoque = "", onSetLocalizacaoEstoque,
  produtoPorItem = {}, onSetProdutoDoItem,
}: ReceivingFormViewProps) {
  const isPartial = totalReceived > 0 && !isComplete;
  // Itens em que o conferente digitou fracao: a coluna e integer, entao a parte
  // decimal e descartada e ele precisa saber disso antes de salvar.
  const [fracaoDescartada, setFracaoDescartada] = useState<Record<string, boolean>>({});
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <X className="w-4 h-4 mr-1" /> Voltar
        </Button>
        <Badge variant="outline" className="font-mono">{order.numero}</Badge>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Truck className="w-4 h-4 text-primary" />
            {order.fornecedor_nome}
          </CardTitle>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {totalReceived} / {totalOrdered} itens conferidos
            </span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </CardHeader>
      </Card>

      {/* Items */}
      <div className="space-y-2">
        {order.itens.map(item => {
          const received = receivedQty[item.id] || 0;
          const itemComplete = received >= item.quantidade;

          return (
            <Card
              key={item.id}
              className={cn(
                "transition-colors",
                itemComplete ? "border-success/30 bg-success/5" :
                received > 0 ? "border-warning/30 bg-warning/5" : ""
              )}
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      Pedido: {item.quantidade} {item.unidade || "un"} × {formatCurrency(item.valor_unitario)}
                    </p>
                  </div>
                  {itemComplete && <CheckCircle2 className="w-5 h-5 text-success shrink-0" />}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="text-xs whitespace-nowrap">Qty Recebida:</span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8"
                        onClick={() => onSetReceivedQty(prev => ({
                          ...prev,
                          [item.id]: Math.max(0, (prev[item.id] || 0) - 1),
                        }))}
                      >
                        -
                      </Button>
                      <Input
                        type="number"
                        min={0}
                        value={received}
                        onChange={e => {
                          const { valor, descartouFracao } = parseQuantidade(e.target.value);
                          onSetReceivedQty(prev => ({ ...prev, [item.id]: valor }));
                          setFracaoDescartada(prev => ({ ...prev, [item.id]: descartouFracao }));
                        }}
                        className="w-16 text-center h-8"
                      />
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8"
                        onClick={() => onSetReceivedQty(prev => ({
                          ...prev,
                          [item.id]: (prev[item.id] || 0) + 1,
                        }))}
                      >
                        +
                      </Button>
                    </div>
                    <span className="text-xs text-muted-foreground">/ {item.quantidade}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs"
                    onClick={() => onSetReceivedQty(prev => ({
                      ...prev,
                      [item.id]: item.quantidade,
                    }))}
                  >
                    <Check className="w-3 h-3 mr-1" /> Tudo
                  </Button>
                </div>

                {fracaoDescartada[item.id] ? (
                  <p className="flex items-center gap-1 text-xs text-warning">
                    <AlertCircle className="w-3 h-3" /> A parte decimal foi descartada: a conferência é em unidades inteiras.
                  </p>
                ) : null}
                {received > item.quantidade ? (
                  <p className="flex items-center gap-1 text-xs text-warning">
                    <AlertCircle className="w-3 h-3" /> Acima do pedido ({item.quantidade} {item.unidade || "un"}): registre o motivo na observação.
                  </p>
                ) : null}

                <Input
                  placeholder="Observação sobre este item..."
                  value={itemNotes[item.id] || ""}
                  onChange={e => onSetItemNotes(prev => ({ ...prev, [item.id]: e.target.value }))}
                  className="h-8 text-xs"
                />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Separator />

      <ReceivingChecklistCard
        pedidoId={order.id}
        draft={checklist}
        onChange={onSetChecklist}
        isOnline={isOnline}
      />

      {onSetLancarEstoque && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Truck className="w-4 h-4" /> Entrada no estoque
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-3">
              <Checkbox
                id="lancar-estoque"
                checked={lancarEstoque}
                onCheckedChange={value => onSetLancarEstoque(value === true)}
                className="mt-0.5"
              />
              <Label htmlFor="lancar-estoque" className="text-sm font-normal leading-snug cursor-pointer">
                Somar as quantidades recebidas no estoque
                <span className="block text-xs text-muted-foreground">
                  Sem isso o pedido é dado como recebido e o saldo do CD continua o mesmo.
                </span>
              </Label>
            </div>

            {lancarEstoque && (
              <>
                {locaisEstoque.length === 0 ? (
                  <p className="flex items-center gap-1 text-xs text-warning">
                    <AlertCircle className="w-3 h-3" /> Nenhum CD com estoque cadastrado: nada será lançado.
                  </p>
                ) : (
                  <div className="space-y-1">
                    <Label htmlFor="campo-receivingformview-cd" className="text-xs">Centro de distribuição</Label>
                    <select
                      id="campo-receivingformview-cd"
                      className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                      value={localizacaoEstoque}
                      onChange={e => onSetLocalizacaoEstoque?.(e.target.value)}
                    >
                      <option value="">Selecione o CD...</option>
                      {locaisEstoque.map(local => (
                        <option key={local} value={local}>{local}</option>
                      ))}
                    </select>
                  </div>
                )}

                {order.itens
                  .filter(item => (receivedQty[item.id] || 0) > 0 && !item.produto_id && !produtoPorItem[item.id])
                  .map(item => (
                    <div key={item.id} className="space-y-1">
                      <Label htmlFor={`produto-${item.id}`} className="text-xs">
                        Produto do estoque para “{item.descricao}”
                      </Label>
                      <select
                        id={`produto-${item.id}`}
                        className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                        value={produtoPorItem[item.id] ?? ""}
                        onChange={e => onSetProdutoDoItem?.(item.id, e.target.value)}
                      >
                        <option value="">Sem vínculo — este item não entra no estoque</option>
                        {produtos.map(produto => (
                          <option key={produto.id} value={produto.id}>
                            {produto.nome}{produto.codigo ? ` (${produto.codigo})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        <Label htmlFor="campo-receivingformview-observacoes-gerais" className="text-sm">Observações Gerais</Label>
        <Textarea id="campo-receivingformview-observacoes-gerais"
          value={generalNote}
          onChange={e => onSetGeneralNote(e.target.value)}
          placeholder="Notas sobre a entrega, condição da embalagem, etc."
          rows={3}
        />
      </div>

      {isPartial && isOnline && (
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
          <Checkbox
            id="gerar-complementar"
            checked={generateComplementary}
            onCheckedChange={value => onSetGenerateComplementary(value === true)}
            className="mt-0.5"
          />
          <Label htmlFor="gerar-complementar" className="text-sm font-normal leading-snug cursor-pointer">
            Gerar pedido complementar com o saldo não entregue
            <span className="block text-xs text-muted-foreground">
              Cria um novo pedido para o mesmo fornecedor com os itens que faltaram.
            </span>
          </Label>
        </div>
      )}

      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onBack}>
          Cancelar
        </Button>
        <Button
          className="flex-1"
          onClick={onSave}
          disabled={saving || totalReceived === 0}
        >
          {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          <Save className="w-4 h-4 mr-2" />
          {isOnline ? "Registrar Recebimento" : "Salvar Offline"}
        </Button>
      </div>
    </div>
  );
}
