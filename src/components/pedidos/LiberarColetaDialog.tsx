import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { TipoCompra } from "@/lib/pedidoPagamento";
import { useLiberarColeta, type TipoColeta } from "@/hooks/useLiberarColeta";
import { useAuth } from "@/features/auth";

interface PedidoAlvo { id: string; numero: string; status: string }

interface ColetaGravada { coleta_autorizada_em: string | null; coleta_tipo: string | null }

/** Mesma trava do banco: a coleta só existe depois que a OC foi ao fornecedor. */
const STATUS_COM_COLETA = ["enviado", "em_transito"];

const TIPOS_COMPRA: Record<TipoCompra, string> = {
  liso: "Liso",
  importadora: "Importadora (exige pagamento integral)",
  fabricado: "Fabricado",
  gravacao_externa: "Gravação externa",
};

const TIPOS_COLETA: Record<TipoColeta, string> = {
  interna: "Interna São Paulo",
  externa: "Externa (transportadora)",
};

/** Botão "LIBERAR COLETA" do detalhe da OC: só Compras vê, e só em OC emitida. */
export function LiberarColetaBotao({ pedido }: { pedido: PedidoAlvo }) {
  const { hasRole } = useAuth();
  const [aberto, setAberto] = useState(false);
  if (!hasRole(["buyer", "coordinator", "admin"]) || !STATUS_COM_COLETA.includes(pedido.status)) return null;
  return (
    <>
      <Button
        variant="outline"
        onClick={() => setAberto(true)}
        className="rounded-xl font-black text-[10px] uppercase tracking-widest"
      >
        LIBERAR COLETA
      </Button>
      <LiberarColetaDialog open={aberto} onOpenChange={setAberto} pedido={pedido} />
    </>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pedido: PedidoAlvo;
}

export function LiberarColetaDialog({ open, onOpenChange, pedido }: Props) {
  const { liberar, enviando } = useLiberarColeta();
  const [tipoCompra, setTipoCompra] = useState<TipoCompra | "">("");
  const [tipoColeta, setTipoColeta] = useState<TipoColeta | "">("");
  const [volumes, setVolumes] = useState("");
  const [peso, setPeso] = useState("");
  const [disponivel, setDisponivel] = useState("");

  useEffect(() => {
    if (open) {
      setTipoCompra("");
      setTipoColeta("");
      setVolumes("");
      setPeso("");
      setDisponivel("");
    }
  }, [open]);

  const { data: coleta, isLoading, error } = useQuery({
    queryKey: ["pedido-coleta", pedido.id],
    queryFn: async () => {
      // Colunas novas: o `types.ts` gerado só as conhece depois da migration.
      const { data, error } = await supabase
        .from("pedidos")
        .select("coleta_autorizada_em, coleta_tipo" as "*")
        .eq("id", pedido.id)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as ColetaGravada | null;
    },
    enabled: open,
  });

  const jaLiberada = Boolean(coleta?.coleta_autorizada_em);
  // P25: coleta externa é só de produto sem gravação. O banco recusa também.
  const semExterna = tipoCompra === "gravacao_externa";
  const externaBloqueada = semExterna && tipoColeta === "externa";
  const completo =
    !externaBloqueada && tipoCompra !== "" && tipoColeta !== "" && Number.isInteger(Number(volumes)) && Number(volumes) >= 1 && Number(peso) > 0;

  const enviar = async () => {
    const resposta = await liberar({
      pedidoId: pedido.id,
      // Já liberada: o banco ignora estes campos e só completa o aviso.
      tipoCompra: tipoCompra || "liso",
      tipoColeta: tipoColeta || "interna",
      volumes: Number(volumes),
      pesoKg: Number(peso),
      disponivelAPartirDe: disponivel,
    });
    if (resposta) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Liberar coleta — {pedido.numero}</DialogTitle>
          <DialogDescription>
            Use quando o fornecedor avisar que o material está pronto. A Logística recebe o pedido e o
            destino é sempre um estoque da Promo Brindes.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível conferir se a coleta já foi liberada. Feche e tente de novo.
          </p>
        ) : jaLiberada ? (
          <p className="text-sm">
            Coleta liberada em {new Date(coleta!.coleta_autorizada_em!).toLocaleString("pt-BR")}
            {coleta?.coleta_tipo ? ` (${TIPOS_COLETA[coleta.coleta_tipo as TipoColeta]})` : ""}. Reenviar o
            aviso não cria outra coleta.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="coleta-tipo-compra">Tipo de compra</Label>
              <Select value={tipoCompra} onValueChange={(v) => setTipoCompra(v as TipoCompra)}>
                <SelectTrigger id="coleta-tipo-compra" aria-label="Tipo de compra"><SelectValue placeholder="Escolha" /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIPOS_COMPRA) as TipoCompra[]).map((t) => (
                    <SelectItem key={t} value={t}>{TIPOS_COMPRA[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="coleta-tipo">Tipo de coleta</Label>
              <Select value={tipoColeta} onValueChange={(v) => setTipoColeta(v as TipoColeta)}>
                <SelectTrigger id="coleta-tipo" aria-label="Tipo de coleta"><SelectValue placeholder="Escolha" /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIPOS_COLETA) as TipoColeta[]).map((t) => (
                    <SelectItem key={t} value={t} disabled={t === "externa" && semExterna}>{TIPOS_COLETA[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {externaBloqueada && (
                <p role="alert" className="text-xs text-destructive">Produto com gravação só sai por coleta interna.</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="coleta-volumes">Volumes</Label>
              <Input id="coleta-volumes" type="number" min={1} step={1} value={volumes} onChange={(e) => setVolumes(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="coleta-peso">Peso total (kg)</Label>
              <Input id="coleta-peso" type="number" min={0.01} step="0.01" value={peso} onChange={(e) => setPeso(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="coleta-disponivel">Disponível a partir de</Label>
              <Input id="coleta-disponivel" type="date" value={disponivel} onChange={(e) => setDisponivel(e.target.value)} />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>Cancelar</Button>
          <Button onClick={enviar} disabled={enviando || isLoading || !!error || (!jaLiberada && !completo)}>
            <Truck className="h-4 w-4 mr-1" />
            {enviando ? "Enviando..." : jaLiberada ? "Reenviar aviso" : "Liberar coleta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
