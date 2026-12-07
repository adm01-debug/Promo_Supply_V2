import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  calcularTotalProposta,
  type RegistrarPropostaInput,
} from '@/hooks/useSourcingWorkflow';

type Lote = { id: string; nome: string; quantidade: number; preco_referencia: number | null };

type Props = {
  open: boolean;
  onOpenChange: (aberto: boolean) => void;
  convite: { id: string; fornecedor_id: string; razao_social: string } | null;
  lotes: Lote[];
  currency: string;
  pending: boolean;
  onSubmit: (input: RegistrarPropostaInput) => void;
};

const paraNumero = (v: string) => {
  if (v.trim() === '') return NaN;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/**
 * O comprador registra aqui a proposta que o convidado enviou fora do app
 * (sourcing_responses + sourcing_response_items). O estado do formulario e
 * descartado ao fechar: o pai remonta o componente a cada abertura via `key`.
 */
export function RegistrarPropostaDialog({
  open,
  onOpenChange,
  convite,
  lotes,
  currency,
  pending,
  onSubmit,
}: Props) {
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [prazos, setPrazos] = useState<Record<string, string>>({});
  const [totalDireto, setTotalDireto] = useState('');
  const [observacoes, setObservacoes] = useState('');

  const itens = lotes.map((l) => ({
    lotId: l.id,
    quantidade: l.quantidade,
    precoUnitario: paraNumero(precos[l.id] ?? ''),
    prazoDias: prazos[l.id] ? Math.trunc(paraNumero(prazos[l.id])) : null,
  }));
  const prazosValidos = itens.every((i) => i.prazoDias == null || i.prazoDias >= 0);
  // Todo lote precisa de preco (NaN = vazio ou invalido): a proposta cobre o evento inteiro.
  const itensValidos = itens.every((i) => i.precoUnitario >= 0) && prazosValidos;
  const totalDiretoNum = paraNumero(totalDireto);
  const total =
    lotes.length > 0
      ? itensValidos
        ? calcularTotalProposta(itens)
        : 0
      : calcularTotalProposta([], Number.isNaN(totalDiretoNum) ? 0 : totalDiretoNum);
  const pode = !!convite && itensValidos && total > 0 && !pending;
  const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar proposta de {convite?.razao_social}</DialogTitle>
          <DialogDescription>
            Informe os preços que o fornecedor enviou. O total é calculado por preço unitário
            vezes quantidade de cada lote.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {lotes.length > 0 ? (
            lotes.map((l) => (
              <div key={l.id} className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {l.nome} <span className="text-muted-foreground">({l.quantidade} un.)</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label htmlFor={`preco-${l.id}`} className="text-xs text-muted-foreground">
                      Preço unitário
                    </label>
                    <Input
                      id={`preco-${l.id}`}
                      inputMode="decimal"
                      value={precos[l.id] ?? ''}
                      onChange={(e) => setPrecos((p) => ({ ...p, [l.id]: e.target.value }))}
                      placeholder={
                        l.preco_referencia != null ? `Ref.: ${moeda(l.preco_referencia)}` : '0,00'
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`prazo-${l.id}`} className="text-xs text-muted-foreground">
                      Prazo (dias)
                    </label>
                    <Input
                      id={`prazo-${l.id}`}
                      inputMode="numeric"
                      value={prazos[l.id] ?? ''}
                      onChange={(e) => setPrazos((p) => ({ ...p, [l.id]: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-1">
              <label htmlFor="total-direto" className="text-sm font-medium">
                Valor total da proposta
              </label>
              <Input
                id="total-direto"
                inputMode="decimal"
                value={totalDireto}
                onChange={(e) => setTotalDireto(e.target.value)}
                placeholder="0,00"
              />
              <p className="text-xs text-muted-foreground">
                Este evento não tem lotes cadastrados: o total é informado direto.
              </p>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="obs-proposta" className="text-sm font-medium">
              Observações
            </label>
            <Textarea
              id="obs-proposta"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Condições, validade, frete..."
            />
          </div>

          <p className="text-sm font-semibold">Total: {total > 0 ? moeda(total) : '-'}</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button
            disabled={!pode}
            onClick={() =>
              convite &&
              onSubmit({
                invitationId: convite.id,
                fornecedorId: convite.fornecedor_id,
                itens: lotes.length > 0 ? itens : [],
                totalDireto: lotes.length === 0 ? total : null,
                observacoes,
              })
            }
          >
            {pending ? 'Registrando...' : 'Registrar proposta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
