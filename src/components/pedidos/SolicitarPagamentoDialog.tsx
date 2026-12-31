import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  GATILHOS, PRESETS_PARCELAS, validarParcelas, valoresDasParcelas,
  type GatilhoParcela, type ParcelaPedida, type PrioridadePagamento, type TipoCompra,
} from "@/lib/pedidoPagamento";
import { useSolicitarPagamento, type SolicitarPagamentoInput } from "@/hooks/useSolicitarPagamento";
import { useAuth } from "@/features/auth";

interface PedidoAlvo { id: string; numero: string; valor_total: number; tenant_id: string; status: string }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pedido: PedidoAlvo;
}

/** Botão "PEDIR PAGAMENTO" do detalhe da OC: só Compras vê; OC cancelada não pede. */
export function PedirPagamentoBotao({ pedido }: { pedido: PedidoAlvo }) {
  const { hasRole } = useAuth();
  const [aberto, setAberto] = useState(false);
  if (!hasRole(["buyer", "coordinator", "admin"]) || pedido.status === "cancelado") return null;
  return (
    <>
      <Button
        variant="outline"
        onClick={() => setAberto(true)}
        className="rounded-xl font-black text-[10px] uppercase tracking-widest"
      >
        PEDIR PAGAMENTO
      </Button>
      <SolicitarPagamentoDialog open={aberto} onOpenChange={setAberto} pedido={pedido} />
    </>
  );
}

type FormaPagamento = NonNullable<SolicitarPagamentoInput["formaPagamento"]>;
const FORMAS: Record<FormaPagamento, string> = {
  pix: "PIX", boleto: "Boleto", transferencia: "Transferência", cartao: "Cartão", cheque: "Cheque",
};
const SEM_VALOR = "__nenhum__";

/**
 * RB-008: Compras pede o pagamento ao Financeiro — um pedido por OC, com todas
 * as parcelas e o gatilho de cada uma. Favorecido sai do cadastro do
 * fornecedor (nenhuma chave PIX é digitada aqui); empresa pagadora é a da OC.
 */
export function SolicitarPagamentoDialog({ open, onOpenChange, pedido }: Props) {
  const { solicitar, enviando } = useSolicitarPagamento();
  const [tipo, setTipo] = useState<TipoCompra>("fabricado");
  const [parcelas, setParcelas] = useState<ParcelaPedida[]>(PRESETS_PARCELAS.fabricado.parcelas);
  const [prioridade, setPrioridade] = useState<PrioridadePagamento>("diaria");
  // null = o comprador nao mexeu: vale o centro da solicitacao do pedido.
  const [costCenterId, setCostCenterId] = useState<string | null>(null);
  const [forma, setForma] = useState<string>(SEM_VALOR);
  const [bancoPagador, setBancoPagador] = useState("");

  useEffect(() => {
    if (open) {
      setTipo("fabricado");
      setParcelas(PRESETS_PARCELAS.fabricado.parcelas.map((p) => ({ ...p })));
      setPrioridade("diaria");
      setCostCenterId(null);
      setForma(SEM_VALOR);
      setBancoPagador("");
    }
  }, [open]);

  const { data: centros = [], isLoading: carregandoCentros, error: erroCentros } = useQuery({
    queryKey: ["cost-centers-empresa", pedido.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cost_centers")
        .select("id, name, code")
        .eq("tenant_id", pedido.tenant_id)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: open,
    staleTime: 300_000,
  });

  const { data: centroDaSolicitacao } = useQuery({
    queryKey: ["pedido-centro-custo", pedido.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedidos")
        .select("solicitacoes(cost_center_id)")
        .eq("id", pedido.id)
        .maybeSingle();
      if (error) throw error;
      return data?.solicitacoes?.cost_center_id ?? null;
    },
    enabled: open,
  });
  const centroEscolhido = costCenterId ?? centros.find((c) => c.id === centroDaSolicitacao)?.id ?? SEM_VALOR;

  const erro = useMemo(() => validarParcelas(parcelas), [parcelas]);
  const valores = useMemo(() => valoresDasParcelas(Number(pedido.valor_total) || 0, parcelas), [pedido.valor_total, parcelas]);

  const aplicarTipo = (novo: TipoCompra) => {
    setTipo(novo);
    setParcelas(PRESETS_PARCELAS[novo].parcelas.map((p) => ({ ...p })));
  };
  const alterarParcela = (i: number, mudanca: Partial<ParcelaPedida>) =>
    setParcelas((atual) => atual.map((p, j) => (j === i ? { ...p, ...mudanca } : p)));

  const enviar = async () => {
    const resposta = await solicitar({
      pedidoId: pedido.id,
      parcelas,
      prioridade,
      costCenterId: centroEscolhido === SEM_VALOR ? null : centroEscolhido,
      formaPagamento: forma === SEM_VALOR ? null : (forma as FormaPagamento),
      bancoPagador,
    });
    if (resposta) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pedir pagamento ao Financeiro — {pedido.numero}</DialogTitle>
          <DialogDescription>
            O Financeiro aprova e paga cada parcela quando o gatilho dela acontecer. O favorecido é o
            fornecedor do cadastro; nenhuma chave é digitada aqui. Total: {formatCurrency(Number(pedido.valor_total) || 0)}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="rb008-tipo">Tipo de compra</Label>
            <Select value={tipo} onValueChange={(v) => aplicarTipo(v as TipoCompra)}>
              <SelectTrigger id="rb008-tipo" aria-label="Tipo de compra"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(PRESETS_PARCELAS) as TipoCompra[]).map((t) => (
                  <SelectItem key={t} value={t}>{PRESETS_PARCELAS[t].rotulo}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Parcelas</p>
            {parcelas.map((p, i) => (
              <div key={i} className="grid grid-cols-[3rem_6rem_1fr_9rem_6rem_2.5rem] items-center gap-2" data-testid="parcela-linha">
                <span className="text-sm text-muted-foreground">{i + 1}ª</span>
                <Input
                  type="number" min={0.01} max={100} step="0.01"
                  aria-label={`Percentual da parcela ${i + 1}`}
                  value={p.percentual}
                  onChange={(e) => alterarParcela(i, { percentual: Number(e.target.value) })}
                />
                <Select value={p.gatilho} onValueChange={(v) => alterarParcela(i, { gatilho: v as GatilhoParcela })}>
                  <SelectTrigger aria-label={`Gatilho da parcela ${i + 1}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(GATILHOS) as GatilhoParcela[]).map((g) => (
                      <SelectItem key={g} value={g}>{GATILHOS[g]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  aria-label={`Vencimento da parcela ${i + 1}`}
                  value={p.vencimento ?? ""}
                  onChange={(e) => alterarParcela(i, { vencimento: e.target.value || undefined })}
                />
                <span className="text-sm font-medium text-right">{formatCurrency(valores[i] ?? 0)}</span>
                <Button
                  type="button" variant="ghost" size="icon"
                  aria-label={`Remover parcela ${i + 1}`}
                  disabled={parcelas.length === 1}
                  onClick={() => setParcelas((atual) => atual.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button" variant="outline" size="sm"
              disabled={parcelas.length >= 12}
              onClick={() => setParcelas((atual) => [...atual, { percentual: 0, gatilho: "entrada" }])}
            >
              <Plus className="h-4 w-4 mr-1" /> Parcela
            </Button>
            {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="rb008-prioridade">Prioridade</Label>
              <Select value={prioridade} onValueChange={(v) => setPrioridade(v as PrioridadePagamento)}>
                <SelectTrigger id="rb008-prioridade" aria-label="Prioridade"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="diaria">Diária</SelectItem>
                  <SelectItem value="urgente">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="rb008-forma">Forma de pagamento</Label>
              <Select value={forma} onValueChange={setForma}>
                <SelectTrigger id="rb008-forma" aria-label="Forma de pagamento"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VALOR}>O Financeiro decide</SelectItem>
                  {(Object.keys(FORMAS) as FormaPagamento[]).map((f) => (
                    <SelectItem key={f} value={f}>{FORMAS[f]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="rb008-cc">Centro de custo</Label>
              <Select value={centroEscolhido} onValueChange={setCostCenterId} disabled={carregandoCentros}>
                <SelectTrigger id="rb008-cc" aria-label="Centro de custo">
                  <SelectValue placeholder={carregandoCentros ? "Carregando..." : undefined} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VALOR}>Sem centro de custo</SelectItem>
                  {centros.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.code ? `${c.code} — ${c.name}` : c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {erroCentros && <p className="text-xs text-destructive">Não foi possível carregar os centros de custo.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="rb008-banco">Banco pagador</Label>
              <Input
                id="rb008-banco"
                placeholder="Vazio = o Financeiro decide"
                value={bancoPagador}
                onChange={(e) => setBancoPagador(e.target.value)}
                maxLength={60}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>Cancelar</Button>
          <Button onClick={enviar} disabled={enviando || !!erro}>
            <Send className="h-4 w-4 mr-1" /> {enviando ? "Enviando..." : "Pedir pagamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
