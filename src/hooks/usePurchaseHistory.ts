import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMemo } from "react";
import { useAuth } from "@/features/auth";

// ── Types ──
export interface PurchaseRecord {
  id: string;
  /** Id do pedido de origem. Um pedido multi-item gera varios registros com o mesmo `pedidoId`. */
  pedidoId: string;
  orderNumber: string;
  productId: string;
  productName: string;
  productCategory: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  /**
   * Pedido sem itens detalhados: `totalPrice` e o valor do pedido inteiro e nao
   * se sabe o preco unitario. Some o gasto; nao calcule preco unitario.
   */
  semItensDetalhados?: boolean;
  discount: number;
  status: "pending" | "shipped" | "delivered" | "returned";
  deliveryDate?: string;
  deliveredOnTime?: boolean;
  qualityRating?: number;
  solicitacaoId?: string;
  solicitacaoTitle?: string;
  departamento?: string;
  centroCusto?: string;
  costCenterName?: string;
  costCenterCode?: string;
}

export interface ProductHistory {
  id: string;
  name: string;
  sku: string;
  category: string;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  totalPurchases: number;
  totalQuantity: number;
  totalSpent: number;
  qualityAvg: number;
  priceHistory: { date: string; price: number }[];
}

export interface SupplierHistory {
  id: string;
  name: string;
  cnpj: string;
  category?: string;
  avgDeliveryDays: number;
  onTimeRate: number;
  /**
   * SLA contado por PEDIDO: pedidos entregues que tinham data de previsao E data de entrega
   * registradas. Sem data de previsao nao da para dizer se atrasou; sem data de entrega nao da
   * para dizer quando chegou. `null` = nao ha pedido nessa base; nao existe numero para exibir.
   */
  onTimeRateMeasured: number | null;
  /** Quantos PEDIDOS entraram no calculo de `onTimeRateMeasured`. */
  onTimeSampleSize: number;
  /**
   * Pedidos entregues que tinham data de previsao mas estao sem data de entrega: ficaram fora
   * de `onTimeRateMeasured`. Existe para a tela poder declarar o que foi descartado.
   */
  slaDiscardedNoDeliveryDate: number;
  qualityScore: number;
  /** Linhas de item (um registro por pedido_item). NAO e contagem de pedidos. */
  totalOrders: number;
  /** Pedidos distintos do fornecedor. */
  orderCount: number;
  totalSpent: number;
  averageOrderValue: number;
  /** Media do desconto das LINHAS de item com desconto (campo antigo, usado em outras telas). */
  averageDiscount: number;
  /** Media do desconto por PEDIDO com desconto; `null` = nenhum pedido teve desconto. */
  averageDiscountMeasured: number | null;
  /** PEDIDOS distintos que tiveram desconto (denominador de `averageDiscountMeasured`). */
  discountedOrders: number;
  bestDiscount: number;
  productCount: number;
  returnRate: number;
  /** `month` e o rotulo do eixo ("mar."); `monthKey` e a chave AAAA-MM que o
   *  drill-down usa para filtrar. Sem ela o detalhamento abria sempre vazio. */
  monthlyVolume: { month: string; monthKey: string; value: number; orders: number }[];
}

// ── Status Mapping (DB → UI) ──
const STATUS_MAP: Record<string, PurchaseRecord["status"]> = {
  pendente: "pending",
  aprovado: "pending",
  enviado: "shipped",
  em_transito: "shipped",
  entregue: "delivered",
  parcial: "delivered",
  cancelado: "returned",
  concluido: "returned",
};

export function usePurchaseHistory() {
  const { organizationId } = useAuth();
  const enabled = !!organizationId;

  // Fetch pedidos with items
  const {
    data: rawPedidos,
    isLoading: loadingPedidos,
    error: errorPedidos,
  } = useQuery({
    queryKey: ["purchase-history-pedidos", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedidos")
        .select("id, numero, status, valor_total, valor_frete, desconto, data_emissao, data_previsao, data_entrega, fornecedor_id, solicitacao_id, created_at")
        .eq("organization_id", organizationId!)
        .order("data_emissao", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 120_000,
  });

  // A chave carregava so o tamanho da lista: trocar um pedido por outro (um cancelado, outro
    // criado) mantinha a chave e os itens antigos ficavam servidos por 120 s. Resumo estavel dos ids.
    const pedidoIdsKey = useMemo(
      () => (rawPedidos ?? []).map((p) => p.id).sort().join(","),
      [rawPedidos],
    );

    const { data: rawItens } = useQuery({
      queryKey: ["purchase-history-itens", organizationId, pedidoIdsKey],
    queryFn: async () => {
      const pedidoIds = (rawPedidos ?? []).map((p) => p.id);
      if (pedidoIds.length === 0) return [];
      const { data, error } = await supabase
        .from("pedido_itens")
        .select("id, pedido_id, descricao, pim_product_id, codigo_fornecedor, quantidade, valor_unitario, valor_total, quantidade_recebida")
        .in("pedido_id", pedidoIds);
      if (error) throw error;
      return data || [];
    },
    enabled: enabled && !!rawPedidos,
    staleTime: 120_000,
  });

  const { data: rawFornecedores } = useQuery({
    queryKey: ["purchase-history-fornecedores", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fornecedores")
        .select("id, razao_social, nome_fantasia, cnpj, avaliacao, segmento, status")
        .eq("organization_id", organizationId!);
      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 300_000,
  });

  const { data: rawSolicitacoes } = useQuery({
    queryKey: ["purchase-history-solicitacoes", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("solicitacoes")
        .select("id, titulo, departamento, centro_custo, cost_center_id")
        .eq("organization_id", organizationId!);
      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 600_000,
  });

  const { data: rawCostCenters } = useQuery({
    queryKey: ["purchase-history-cost-centers", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cost_centers")
        .select("id, name, code")
        .eq("tenant_id", organizationId!);
      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 600_000,
  });

  // ── Derived Data ──
  const computed = useMemo(() => {
    const pedidos = rawPedidos || [];
    const itens = rawItens || [];
    const fornecedores = rawFornecedores || [];
    const solicitacoes = rawSolicitacoes || [];
    const costCenters = rawCostCenters || [];

    const fornMap = new Map(fornecedores.map((f) => [f.id, f]));
    const solMap = new Map(solicitacoes.map((s) => [s.id, s]));
    const ccMap = new Map(costCenters.map((cc) => [cc.id, cc]));
    
    const itensByPedido = new Map<string, typeof itens>();
    itens.forEach((item) => {
      const list = itensByPedido.get(item.pedido_id || "") || [];
      list.push(item);
      itensByPedido.set(item.pedido_id || "", list);
    });

    // Build PurchaseRecords — one per pedido_item (or one per pedido if no items)
    const purchaseRecords: PurchaseRecord[] = [];
    pedidos.forEach((ped) => {
      const forn = fornMap.get(ped.fornecedor_id);
      const sol = solMap.get(ped.solicitacao_id || "");
      const cc = sol?.cost_center_id ? ccMap.get(sol.cost_center_id) : null;
      
      const pedItens = itensByPedido.get(ped.id) || [];
      const uiStatus = STATUS_MAP[ped.status] || "pending";
      const onTime =
        ped.data_entrega && ped.data_previsao ? ped.data_entrega <= ped.data_previsao : undefined;
      const discountPct =
        ped.valor_total > 0 ? ((Number(ped.desconto) || 0) / (Number(ped.valor_total) + (Number(ped.desconto) || 0))) * 100 : 0;

      const baseRecord = {
        id: ped.id,
        pedidoId: ped.id,
        orderNumber: ped.numero,
        supplierId: ped.fornecedor_id,
        supplierName: forn?.nome_fantasia || forn?.razao_social || "Desconhecido",
        purchaseDate: ped.data_emissao,
        discount: Math.round(discountPct * 10) / 10,
        status: uiStatus,
        deliveryDate: ped.data_entrega || undefined,
        deliveredOnTime: onTime ?? undefined,
        qualityRating: Number(forn?.avaliacao) || 0,
        solicitacaoId: ped.solicitacao_id ?? undefined,
        solicitacaoTitle: sol?.titulo ?? undefined,
        departamento: sol?.departamento ?? undefined,
        centroCusto: sol?.centro_custo ?? undefined,
        costCenterName: cc?.name ?? undefined,
        costCenterCode: cc?.code ?? undefined,
      };

      if (pedItens.length === 0) {
        purchaseRecords.push({
          ...baseRecord,
          productId: "",
          productName: "Sem itens detalhados",
          productCategory: "Geral",
          quantity: 1,
          // Preco unitario desconhecido: o pedido nao tem itens. Repetir aqui o
          // valor total punha o pedido inteiro na media de preco da categoria.
          unitPrice: 0,
          totalPrice: Number(ped.valor_total) || 0,
          semItensDetalhados: true,
        });
      } else {
        pedItens.forEach((item) => {
          purchaseRecords.push({
            ...baseRecord,
            id: item.id,
            productId: item.pim_product_id || item.id,
            productName: item.descricao || "Produto",
            productCategory: "Geral",
            quantity: item.quantidade,
            unitPrice: Number(item.valor_unitario) || 0,
            totalPrice: Number(item.valor_total) || 0,
          });
        });
      }
    });

    // Build product categories list
    const productCategories = Array.from(new Set(purchaseRecords.map((r) => r.productCategory))).sort();

    // Build ProductHistory
    const productGrouped = new Map<string, PurchaseRecord[]>();
    purchaseRecords.forEach((r) => {
      if (!r.productId) return;
      const list = productGrouped.get(r.productId) || [];
      list.push(r);
      productGrouped.set(r.productId, list);
    });

    const productsHistory: ProductHistory[] = Array.from(productGrouped.entries()).map(
      ([prodId, records]) => {
        const prices = records.map((r) => r.unitPrice).filter((p) => p > 0);
        const totalQty = records.reduce((s, r) => s + r.quantity, 0);
        const totalSpent = records.reduce((s, r) => s + r.totalPrice, 0);
        const qualityRatings = records.map((r) => r.qualityRating).filter((q): q is number => !!q && q > 0);
        const priceHistory = records
          .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate))
          .map((r) => ({ date: r.purchaseDate.substring(0, 7), price: r.unitPrice }));

        const firstRecordCodigo = (records[0] as PurchaseRecord & { codigo_fornecedor?: string | null }).codigo_fornecedor;
        return {
          id: prodId,
          name: records[0].productName,
          sku: firstRecordCodigo || prodId.substring(0, 8),
          category: records[0].productCategory,
          avgPrice: prices.length > 0 ? prices.reduce((s, p) => s + p, 0) / prices.length : 0,
          minPrice: prices.length > 0 ? Math.min(...prices) : 0,
          maxPrice: prices.length > 0 ? Math.max(...prices) : 0,
          totalPurchases: records.length,
          totalQuantity: totalQty,
          totalSpent,
          qualityAvg: qualityRatings.length > 0 ? qualityRatings.reduce((s, q) => s + q, 0) / qualityRatings.length : 0,
          priceHistory,
        };
      }
    );

    // Build SupplierHistory
    // Os agregados de SLA e desconto sao contados por PEDIDO, nao por linha de item:
    // `purchaseRecords` tem um registro por pedido_item, logo contar nele daria a um pedido de
    // 4 itens o peso de 4 entregas. A fonte de pedido e a propria lista `pedidos`.
    const pedidosByFornecedor = new Map<string, typeof pedidos>();
    pedidos.forEach((ped) => {
      const list = pedidosByFornecedor.get(ped.fornecedor_id) || [];
      list.push(ped);
      pedidosByFornecedor.set(ped.fornecedor_id, list);
    });

    const descontoPctPedido = (ped: (typeof pedidos)[number]) => {
      const bruto = Number(ped.valor_total) || 0;
      const desc = Number(ped.desconto) || 0;
      return bruto > 0 ? Math.round(((desc / (bruto + desc)) * 100) * 10) / 10 : 0;
    };

    const supplierGrouped = new Map<string, PurchaseRecord[]>();
    purchaseRecords.forEach((r) => {
      const list = supplierGrouped.get(r.supplierId) || [];
      list.push(r);
      supplierGrouped.set(r.supplierId, list);
    });

    const suppliersHistory: SupplierHistory[] = Array.from(supplierGrouped.entries()).map(
      ([suppId, records]) => {
        const forn = fornMap.get(suppId);
        const delivered = records.filter((r) => r.status === "delivered");
        const onTimeCount = delivered.filter((r) => r.deliveredOnTime).length;
        const returnedCount = records.filter((r) => r.status === "returned").length;
        const discounts = records.map((r) => r.discount).filter((d) => d > 0);

        // ── Agregados por pedido ──
        const pedidosDoForn = pedidosByFornecedor.get(suppId) || [];
        // Base de SLA: pedido entregue que tinha previsao. Sem previsao nao da para dizer se
        // atrasou, entao fica fora da amostra em vez de contar como atraso.
        const entreguesComPrevisao = pedidosDoForn.filter(
          (p) => STATUS_MAP[p.status] === "delivered" && !!p.data_previsao,
        );
        // Sem data de entrega tampouco da para dizer quando chegou: tambem fica fora, e o
        // quanto ficou fora e publicado em `slaDiscardedNoDeliveryDate` para a tela declarar.
        const slaBase = entreguesComPrevisao.filter((p) => !!p.data_entrega);
        const slaNoPrazo = slaBase.filter((p) => p.data_entrega! <= p.data_previsao!).length;
        const descontosPorPedido = pedidosDoForn.map(descontoPctPedido).filter((d) => d > 0);
        const totalSpent = records.reduce((s, r) => s + r.totalPrice, 0);
        const comEntrega = records.filter((r) => r.deliveryDate && r.purchaseDate);
        const avgDeliveryDays = comEntrega.length > 0
          ? Math.round(
              comEntrega.reduce((s, r) => {
                const diff = (new Date(r.deliveryDate!).getTime() - new Date(r.purchaseDate).getTime()) / (1000 * 60 * 60 * 24);
                return s + diff;
              }, 0) / comEntrega.length * 10
            ) / 10
          : 0;
        const productIds = new Set(records.map((r) => r.productId));

        // Monthly volume
        const monthMap = new Map<string, { value: number; orders: number }>();
        records.forEach((r) => {
          const month = r.purchaseDate.substring(0, 7);
          const existing = monthMap.get(month) || { value: 0, orders: 0 };
          existing.value += r.totalPrice;
          existing.orders += 1;
          monthMap.set(month, existing);
        });
        const monthlyVolume = Array.from(monthMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, data]) => ({
            month: new Date(month + "-01").toLocaleDateString("pt-BR", { month: "short" }),
            monthKey: month,
            value: data.value,
            orders: data.orders,
          }));

        return {
          id: suppId,
          name: forn?.nome_fantasia || forn?.razao_social || "Desconhecido",
          cnpj: forn?.cnpj || "",
          category: forn?.segmento || undefined,
          avgDeliveryDays,
          onTimeRate: delivered.length > 0 ? Math.round((onTimeCount / delivered.length) * 100) : 0,
          onTimeRateMeasured:
            slaBase.length > 0 ? Math.round((slaNoPrazo / slaBase.length) * 100) : null,
          onTimeSampleSize: slaBase.length,
          slaDiscardedNoDeliveryDate: entreguesComPrevisao.length - slaBase.length,
          qualityScore: Number(forn?.avaliacao) || 0,
          totalOrders: records.length,
          orderCount: pedidosDoForn.length,
          totalSpent,
          averageOrderValue: records.length > 0 ? Math.round(totalSpent / records.length) : 0,
          averageDiscount: discounts.length > 0 ? Math.round((discounts.reduce((s, d) => s + d, 0) / discounts.length) * 10) / 10 : 0,
          averageDiscountMeasured:
            descontosPorPedido.length > 0
              ? Math.round(
                  (descontosPorPedido.reduce((s, d) => s + d, 0) / descontosPorPedido.length) * 10,
                ) / 10
              : null,
          discountedOrders: descontosPorPedido.length,
          bestDiscount: discounts.length > 0 ? Math.max(...discounts) : 0,
          productCount: productIds.size,
          returnRate: records.length > 0 ? Math.round((returnedCount / records.length) * 1000) / 10 : 0,
          monthlyVolume,
        };
      }
    );

    return { purchaseRecords, productsHistory, suppliersHistory, productCategories, costCenters };
  }, [rawPedidos, rawItens, rawFornecedores, rawSolicitacoes, rawCostCenters]);

  return {
    ...computed,
    isLoading: loadingPedidos,
    error: errorPedidos,
  };
}
