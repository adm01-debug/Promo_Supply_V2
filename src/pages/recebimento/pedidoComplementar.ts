import { supabase } from "@/integrations/supabase/client";
import { buildPendingLines, defaultForecastDate, type OrderItem, type PendingOrder } from "./recebimentoHelpers";

/**
 * Pedido complementar: quando um recebimento e parcial, gera automaticamente um
 * novo pedido com o saldo nao entregue, herdando fornecedor, cotacao e condicoes
 * do pedido original.
 *
 * A regra foi escrita em `src/components/compras/ReceivingModal.tsx`, um
 * componente que nunca chegou a ser importado em lugar nenhum -- a tela oficial
 * de recebimento e `/recebimento` (RecebimentoOffline). A logica foi portada
 * para ca com tres correcoes em relacao ao original:
 *
 * 1. O original usava `tenant_id: originalPedido.tenant_id || '00000000-...'`.
 *    Esse fallback grava um pedido real sob um tenant sentinela, furando o
 *    isolamento entre empresas. Aqui, pedido sem tenant_id aborta a geracao.
 * 2. O original nao tratava falha do insert dos itens, podendo deixar um pedido
 *    complementar vazio no banco. Aqui o pedido orfao e removido.
 * 3. O original copiava so `tenant_id`. `pedidos` tem duas colunas de escopo:
 *    `tenant_id` sustenta a RLS e `organization_id` e o filtro de leitura de
 *    todas as telas de pedido (`usePedidos`, `get_pedidos_kpis`). Sem a segunda
 *    o complementar nasce invisivel no banco. Aqui as duas sao copiadas.
 */

export interface ComplementaryResult {
  created: boolean;
  numero?: string;
  itemCount?: number;
  /** Valor que ficou no pedido original depois do ajuste (QA J6-21). */
  valorOriginalAjustado?: number;
  reason?: "no-pending" | "no-tenant" | "duplicate" | "error";
  error?: string;
}

/**
 * Marca do pedido complementar em `pedidos.observacoes`. E o unico vinculo com o
 * pedido original (nao existe coluna `pedido_origem_id`), entao a mesma string
 * serve para gravar e para procurar um complementar ja existente.
 */
export function complementaryObservation(numeroOriginal: string): string {
  return `Pedido complementar ref. ${numeroOriginal} - saldo de recebimento parcial`;
}

/**
 * QA J6-21: o complementar levava o saldo inteiro e o pedido original continuava com
 * o `valor_total` cheio. `recalculate_saldo_comprometido` soma `valor_total` de todo
 * pedido nao cancelado, entao o mesmo saldo entrava duas vezes no credito
 * comprometido do fornecedor (R$ 100 + R$ 60 para uma compra de R$ 100).
 *
 * A regra aqui e o que foi de fato entregue: a divida do original passa a ser o valor
 * do que chegou, e o complementar leva o do que falta. Somando os dois, o
 * comprometido continua igual ao pedido.
 *
 * O arredondamento fica no complementar (`restante = original - entregue`), e nao em
 * centavos por item, para que a soma feche exatamente com o valor anterior.
 */
export function valorOriginalAposComplementar(valorOriginal: number, valorComplementar: number): number {
  const original = Number(valorOriginal) || 0;
  const complementar = Number(valorComplementar) || 0;
  const restante = Math.round((original - complementar) * 100) / 100;
  return restante < 0 ? 0 : restante;
}

/** Quantidade ja recebida de cada item do pedido original (base da conta de valores). */
export function valorEntregueDoOriginal(
  itens: OrderItem[],
  receivedQty: Record<string, number>,
): number {
  return itens.reduce((soma, item) => {
    const recebida = receivedQty[item.id] || 0;
    if (recebida <= 0) return soma;
    return soma + recebida * (Number(item.valor_unitario) || 0);
  }, 0);
}

/**
 * Atualiza o `valor_total` do pedido original para o que foi entregue e apaga as
 * linhas que foram inteiramente recebidas. Sem apagar as linhas, `pedido_itens` do
 * original continuaria somando o valor cheio, e a tela do pedido mostraria um total
 * diferente do cabecalho.
 *
 * Idempotente pelo complementar: o `valor_total` do original menos o valor do
 * complementar e o mesmo numero em qualquer repeticao.
 */
export async function ajustarOriginalAposComplementar(
  order: PendingOrder,
  receivedQty: Record<string, number>,
  valorComplementar: number,
): Promise<{ ok: true; valorOriginal: number } | { ok: false; error: string }> {
  const novoValor = valorOriginalAposComplementar(order.valor_total, valorComplementar);

  // Sem esta leitura, uma segunda chamada (retry, duas abas) descontaria o saldo duas
  // vezes do original. Com ela o ajuste e' idempotente: o valor ja descontado nao muda.
  const { data: original, error: fetchError } = await supabase
    .from("pedidos")
    .select("valor_total")
    .eq("id", order.id)
    .maybeSingle();
  if (fetchError) return { ok: false, error: fetchError.message };
  if (original && Math.round((Number(original.valor_total) || 0) * 100) <= Math.round(novoValor * 100)) {
    return { ok: true, valorOriginal: Number(original.valor_total) || 0 };
  }

  const { data: ajustado, error: updateError } = await supabase
    .from("pedidos")
    .update({ valor_total: novoValor })
    .eq("id", order.id)
    .select("id");

  if (updateError) return { ok: false, error: updateError.message };
  if (!ajustado || ajustado.length === 0) {
    return { ok: false, error: "Nada foi gravado no pedido original: registro inexistente ou sem permissão." };
  }

  // Linhas recebidas por inteiro saem do original: o que resta delas ja esta no
  // complementar. Linhas sem recebimento continuam onde estao.
  const linhasCompletas = order.itens
    .filter((item) => {
      const recebida = receivedQty[item.id] || 0;
      return recebida > 0 && recebida >= item.quantidade;
    })
    .map((item) => item.id);

  if (linhasCompletas.length > 0) {
    const { error: deleteError } = await supabase.from("pedido_itens").delete().in("id", linhasCompletas);
    // As linhas sao cosmeticas: se a RLS barrar, o valor do cabecalho ja esta certo e
    // o pedido nao pode ficar meio ajustado. O erro volta para o chamador avisar.
    if (deleteError) {
      return { ok: false, error: `valor do pedido ajustado, mas as linhas recebidas não foram removidas: ${deleteError.message}` };
    }
  }

  return { ok: true, valorOriginal: novoValor };
}

export async function createComplementaryOrder(
  order: PendingOrder,
  receivedQty: Record<string, number>,
): Promise<ComplementaryResult> {
  const lines = buildPendingLines(order.itens, receivedQty);
  if (lines.length === 0) return { created: false, reason: "no-pending" };

  try {
    const { data: original, error: fetchError } = await supabase
      .from("pedidos")
      .select(
        "fornecedor_id, solicitacao_id, cotacao_id, condicao_pagamento, endereco_entrega, tenant_id, organization_id, valor_total",
      )
      .eq("id", order.id)
      .single();

    if (fetchError || !original) {
      return { created: false, reason: "error", error: fetchError?.message };
    }
    // Faltando qualquer uma das duas colunas de escopo o pedido nasce fora de toda tela.
    if (!original.tenant_id || !original.organization_id) {
      return { created: false, reason: "no-tenant" };
    }

    // Salvar duas vezes o mesmo recebimento parcial gerava um segundo complementar com
    // o mesmo saldo: a empresa comprava o dobro e o fornecedor recebia duas ordens.
    const marca = complementaryObservation(order.numero);
    // `cancelado` e apenas um status -- a linha continua na tabela. Sem este filtro,
    // um complementar cancelado (fornecedor recusou o saldo, por exemplo) bloqueava
    // para sempre a geracao de um novo para o mesmo pedido, e o aviso apontava um
    // numero de pedido que ninguem mais ia atender.
    const { data: jaExiste, error: duplicadoError } = await supabase
      .from("pedidos")
      .select("numero")
      .like("observacoes", `${marca}%`)
      .neq("status", "cancelado")
      .limit(1)
      .maybeSingle();

    // Falha na checagem aborta: comprar em dobro e pior do que nao gerar o complementar.
    if (duplicadoError) {
      return { created: false, reason: "error", error: duplicadoError.message };
    }
    if (jaExiste) {
      return { created: false, reason: "duplicate", numero: jaExiste.numero ?? undefined };
    }

    const total = lines.reduce((sum, line) => sum + line.valor_total, 0);

    const { data: numData } = await supabase.rpc("generate_sequential_number", {
      prefix: "PED",
      table_name: "pedidos",
    });
    const numero = numData || `PED-${Date.now()}`;

    const { data: created, error: pedidoError } = await supabase
      .from("pedidos")
      .insert({
        numero,
        fornecedor_id: original.fornecedor_id,
        solicitacao_id: original.solicitacao_id,
        cotacao_id: original.cotacao_id,
        valor_total: total,
        condicao_pagamento: original.condicao_pagamento,
        endereco_entrega: original.endereco_entrega,
        observacoes: marca,
        data_previsao: defaultForecastDate(),
        tenant_id: original.tenant_id,
        organization_id: original.organization_id,
      })
      .select("id")
      .single();

    if (pedidoError || !created) {
      return { created: false, reason: "error", error: pedidoError?.message };
    }

    const { error: itemsError } = await supabase.from("pedido_itens").insert(
      lines.map((line) => ({
        pedido_id: created.id,
        tenant_id: original.tenant_id,
        ...line,
      })),
    );

    if (itemsError) {
      // Nao deixar pedido complementar vazio no banco.
      await supabase.from("pedidos").delete().eq("id", created.id);
      return { created: false, reason: "error", error: itemsError.message };
    }

    // QA J6-21: o saldo sai do original, senao os dois pedidos comprometem o mesmo
    // valor no fornecedor. Falhar aqui nao apaga o complementar: ele ja e a compra
    // que o saldo vai receber, e o aviso leva o erro para a tela.
    const ajuste = await ajustarOriginalAposComplementar(order, receivedQty, total);
    if (!ajuste.ok) {
      return { created: true, numero, itemCount: lines.length, error: `Pedido original não foi ajustado: ${ajuste.error}` };
    }

    return {
      created: true,
      numero,
      itemCount: lines.length,
      valorOriginalAjustado: ajuste.valorOriginal,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    return { created: false, reason: "error", error: message };
  }
}