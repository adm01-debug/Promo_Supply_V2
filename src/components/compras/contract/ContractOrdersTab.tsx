import { useCallback, useEffect, useState } from "react";
import { Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { logger } from "@/lib/logger";
import { formatCurrency, formatDate } from "@/lib/utils";

export interface OrderContractLink {
  id: string;
  contract_id: string;
  order_id: string;
  tenant_id: string;
  created_at: string;
}

interface PedidoDoFornecedor {
  id: string;
  numero: string;
  status: string;
  valor_total: number | null;
  data_emissao: string | null;
}

interface ContractOrdersTabProps {
  contractId: string;
  supplierId: string;
  /** Empresa do contrato: só pedidos dela podem ser vinculados. */
  tenantId: string | undefined;
  links: OrderContractLink[];
  loadingLinks: boolean;
  linksError: boolean;
  /** admin/coordenador/comprador: os papéis que a RLS de order_contracts deixa gravar. */
  canManage: boolean;
  onChanged: () => void;
}

/** Os status aceitos pelo CHECK de `pedidos.status`. */
const STATUS_PEDIDO: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  enviado: "Enviado",
  em_transito: "Em Trânsito",
  entregue: "Entregue",
  parcial: "Entrega parcial",
  cancelado: "Cancelado",
};

export function ContractOrdersTab({
  contractId, supplierId, tenantId, links, loadingLinks, linksError, canManage, onChanged,
}: ContractOrdersTabProps) {
  const [pedidos, setPedidos] = useState<PedidoDoFornecedor[]>([]);
  const [loadingPedidos, setLoadingPedidos] = useState(true);
  const [erroPedidos, setErroPedidos] = useState(false);
  const [selecionado, setSelecionado] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregarPedidos = useCallback(async () => {
    setLoadingPedidos(true);
    setErroPedidos(false);
    try {
      if (!tenantId) throw new Error("Contrato sem empresa");
      const { data, error } = await supabase
        .from("pedidos")
        .select("id, numero, status, valor_total, data_emissao")
        .eq("fornecedor_id", supplierId)
        .eq("tenant_id", tenantId)
        .order("data_emissao", { ascending: false });
      if (error) throw error;
      setPedidos(data || []);
    } catch (error: unknown) {
      logger.error("Error loading supplier orders for contract", { error });
      setErroPedidos(true);
    } finally {
      setLoadingPedidos(false);
    }
  }, [supplierId, tenantId]);

  useEffect(() => { void carregarPedidos(); }, [carregarPedidos]);

  const vinculados = new Set(links.map((l) => l.order_id));
  const disponiveis = pedidos.filter((p) => !vinculados.has(p.id));

  const vincular = async () => {
    if (!tenantId || !disponiveis.some((p) => p.id === selecionado)) return;
    setSalvando(true);
    try {
      const { error } = await supabase
        .from("order_contracts")
        .insert({ contract_id: contractId, order_id: selecionado, tenant_id: tenantId });
      if (error?.code === "23505") {
        toast.error("Este pedido já está vinculado ao contrato.");
      } else if (error?.code === "42501") {
        toast.error("Sem permissão para vincular pedidos a este contrato.");
        return;
      } else if (error) {
        throw error;
      } else {
        toast.success("Pedido vinculado ao contrato.");
      }
      setSelecionado("");
      onChanged();
    } catch (error: unknown) {
      logger.error("Error linking order to contract", { error });
      toast.error("Erro ao vincular o pedido");
    } finally {
      setSalvando(false);
    }
  };

  const desvincular = async (linkId: string) => {
    setSalvando(true);
    try {
      // `.select` confirma a exclusão: quando a RLS nega, o DELETE não dá erro.
      const { data, error } = await supabase.from("order_contracts").delete().eq("id", linkId).select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        toast.error("Sem permissão para desvincular este pedido.");
        return;
      }
      toast.success("Pedido desvinculado do contrato.");
      onChanged();
    } catch (error: unknown) {
      logger.error("Error unlinking order from contract", { error });
      toast.error("Erro ao desvincular o pedido");
    } finally {
      setSalvando(false);
    }
  };

  if (loadingLinks || loadingPedidos) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Carregando pedidos...
      </div>
    );
  }

  if (linksError || erroPedidos) {
    return (
      <div role="alert" className="text-center py-8 space-y-3">
        <p className="text-sm text-destructive">Não foi possível carregar os pedidos deste contrato.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => { onChanged(); void carregarPedidos(); }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canManage ? (
        disponiveis.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Não há outro pedido deste fornecedor nesta empresa para vincular.
          </p>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="contrato-pedido">Vincular pedido deste fornecedor</Label>
            <div className="flex gap-2">
              <select
                id="contrato-pedido"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={selecionado}
                onChange={(e) => setSelecionado(e.target.value)}
                disabled={salvando}
              >
                <option value="">Selecione...</option>
                {disponiveis.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.numero} · {formatCurrency(p.valor_total)} · {STATUS_PEDIDO[p.status] ?? p.status}
                  </option>
                ))}
              </select>
              <Button type="button" disabled={salvando || !selecionado} onClick={() => void vincular()}>
                Vincular
              </Button>
            </div>
          </div>
        )
      ) : (
        <p className="text-xs text-muted-foreground">
          Somente administração, coordenação e compradores vinculam pedidos.
        </p>
      )}

      {links.length === 0 ? (
        <div className="text-center py-8">
          <Package className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">Nenhuma ordem de compra vinculada a este contrato</p>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {links.length === 1 ? "1 ordem de compra vinculada" : `${links.length} ordens de compra vinculadas`} a este contrato
          </p>
          <Table aria-label="Pedidos vinculados ao contrato">
            <TableHeader>
              <TableRow>
                <TableHead>Pedido</TableHead>
                <TableHead>Emissão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                {canManage && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => {
                const pedido = pedidos.find((p) => p.id === link.order_id);
                const nome = pedido?.numero ?? link.order_id;
                return (
                  <TableRow key={link.id}>
                    <TableCell className="font-medium">
                      {nome}
                      {!pedido && (
                        <span className="block text-xs text-muted-foreground">
                          Pedido não encontrado para o fornecedor e a empresa deste contrato
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{pedido?.data_emissao ? formatDate(pedido.data_emissao) : "-"}</TableCell>
                    <TableCell>{pedido ? STATUS_PEDIDO[pedido.status] ?? pedido.status : "-"}</TableCell>
                    <TableCell className="text-right">{pedido ? formatCurrency(pedido.valor_total) : "-"}</TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          disabled={salvando}
                          aria-label={`Desvincular pedido ${nome}`}
                          onClick={() => void desvincular(link.id)}
                        >
                          Desvincular
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}
