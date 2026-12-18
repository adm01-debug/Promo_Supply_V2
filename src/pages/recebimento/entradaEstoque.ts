import { supabase } from "@/integrations/supabase/client";

export interface ItemConferido {
  item_id: string;
  quantidade: number;
  produto_id?: string | null;
}

/**
 * Item do pedido que vai dar entrada no estoque. Sem produto vinculado (ou com
 * quantidade zerada) nao existe linha de estoque para somar: entra na conta
 * apenas para o conferente saber por que ficou de fora.
 */
export function itensElegiveis(itens: ItemConferido[], produtoPorItem: Record<string, string> = {}): Array<ItemConferido & { produto_id: string }> {
  return itens
    .map((i) => ({ ...i, produto_id: i.produto_id ?? produtoPorItem[i.item_id] ?? null }))
    .filter((i): i is ItemConferido & { produto_id: string } => Boolean(i.produto_id) && i.quantidade > 0);
}

/** Dois itens do mesmo produto no pedido viram uma unica entrada somada. */
export function somarPorProduto(itens: Array<{ produto_id: string; quantidade: number }>): Array<{ produto_id: string; quantidade: number }> {
  const total = new Map<string, number>();
  for (const i of itens) total.set(i.produto_id, (total.get(i.produto_id) ?? 0) + i.quantidade);
  return Array.from(total.entries()).map(([produto_id, quantidade]) => ({ produto_id, quantidade }));
}

export interface ResultadoEntrada {
  lancados: number;
  jaLancados: number;
  semLinhaDeEstoque: number;
  semProduto: number;
  erro?: string;
}

export interface EntradaEstoqueParams {
  pedidoNumero: string;
  localizacao: string;
  /** Quantidade conferida por item do pedido (ja com as fracoes resolvidas). */
  itens: ItemConferido[];
  /** Produto escolhido na tela para item que ainda nao tem vinculo no pedido. */
  produtoPorItem?: Record<string, string>;
  usuarioId?: string | null;
}

/**
 * Da entrada no estoque das quantidades conferidas no recebimento.
 *
 * O CD e obrigatorio: `estoque` tem uma linha por produto e localizacao, e chutar
 * um CD inflaria o saldo de onde a mercadoria nao esta.
 *
 * Idempotente por item: a movimentacao usa `referencia_tipo='recebimento'` e
 * `referencia_id=<id do item do pedido>`, entao reprocessar a fila offline (ou
 * reconferir o mesmo item) nao soma o mesmo recebimento duas vezes.
 */
export async function lancarEntradaEstoque({
  pedidoNumero, localizacao, itens, produtoPorItem = {}, usuarioId = null,
}: EntradaEstoqueParams): Promise<ResultadoEntrada> {
  const vazio: ResultadoEntrada = { lancados: 0, jaLancados: 0, semLinhaDeEstoque: 0, semProduto: 0 };
  if (!localizacao) return vazio;

  const comQuantidade = itens.filter((i) => i.quantidade > 0);
  const ids = comQuantidade.map((i) => i.item_id);
  const resolvidosPorItem: Record<string, string> = { ...produtoPorItem };

  // Item sem produto no pedido: o vinculo pode estar no produto escolhido na tela.
  const semProdutoNoPedido = comQuantidade.filter((i) => !i.produto_id && !resolvidosPorItem[i.item_id]);
  if (semProdutoNoPedido.length > 0) {
    const { data: doPedido, error } = await supabase
      .from("pedido_itens")
      .select("id, produto_id")
      .in("id", semProdutoNoPedido.map((i) => i.item_id));
    if (error) return { ...vazio, erro: `Nao foi possivel ler os itens do pedido: ${error.message}` };
    const porId = new Map((doPedido ?? []).map((p) => [p.id as string, (p.produto_id as string | null) ?? null]));
    for (const item of semProdutoNoPedido) {
      const produto = porId.get(item.item_id);
      if (produto) resolvidosPorItem[item.item_id] = produto;
    }
  }

  const elegiveis = itensElegiveis(comQuantidade, resolvidosPorItem);
  const semProduto = comQuantidade.length - elegiveis.length;
  if (elegiveis.length === 0) return { ...vazio, semProduto };

  const { data: jaLancadas, error: erroLancadas } = await supabase
    .from("estoque_movimentacoes")
    .select("referencia_id")
    .eq("referencia_tipo", "recebimento")
    .in("referencia_id", ids);
  if (erroLancadas) return { ...vazio, semProduto, erro: `Nao foi possivel conferir as entradas ja lancadas: ${erroLancadas.message}` };
  const lancados = new Set((jaLancadas ?? []).map((m) => m.referencia_id as string));
  const pendentes = elegiveis.filter((i) => !lancados.has(i.item_id));
  const jaLancados = ids.filter((id) => lancados.has(id)).length;
  if (pendentes.length === 0) return { ...vazio, jaLancados, semProduto };

  const produtos = Array.from(new Set(pendentes.map((i) => i.produto_id)));
  const { data: linhas, error: erroEstoque } = await supabase
    .from("estoque")
    .select("id, produto_id, localizacao, organization_id")
    .in("produto_id", produtos)
    .eq("localizacao", localizacao);
  if (erroEstoque) return { ...vazio, jaLancados, semProduto, erro: `Nao foi possivel ler o estoque: ${erroEstoque.message}` };

  const linhaPorProduto = new Map(
    (linhas ?? []).map((e) => [e.produto_id as string, e as { id: string; produto_id: string; localizacao: string; organization_id: string | null }]),
  );

  const movimentos = pendentes
    .map((item) => {
      const linha = linhaPorProduto.get(item.produto_id);
      if (!linha) return null;
      return {
        estoque_id: linha.id,
        organization_id: linha.organization_id ?? "",
        tipo: "entrada" as const,
        quantidade: item.quantidade,
        motivo: `Recebimento do pedido ${pedidoNumero}`,
        referencia_tipo: "recebimento",
        referencia_id: item.item_id,
        usuario_id: usuarioId,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const semLinhaDeEstoque = pendentes.length - movimentos.length;
  if (movimentos.length === 0) return { ...vazio, jaLancados, semProduto, semLinhaDeEstoque };

  const { error: erroInsert } = await supabase.from("estoque_movimentacoes").insert(movimentos);
  if (erroInsert) return { ...vazio, jaLancados, semProduto, semLinhaDeEstoque, erro: `Entrada no estoque falhou: ${erroInsert.message}` };

  return { lancados: movimentos.length, jaLancados, semProduto, semLinhaDeEstoque };
}

/** Grava no item do pedido o produto escolhido na tela, para o proximo recebimento ser automatico. */
export async function vincularProdutosAosItens(vinculos: Record<string, string>): Promise<{ vinculados: number; erro?: string }> {
  const entradas = Object.entries(vinculos).filter(([, produtoId]) => Boolean(produtoId));
  let vinculados = 0;
  for (const [itemId, produtoId] of entradas) {
    const { data, error } = await supabase
      .from("pedido_itens")
      .update({ produto_id: produtoId })
      .eq("id", itemId)
      .is("produto_id", null)
      .select("id");
    if (error) return { vinculados, erro: `Nao foi possivel vincular o produto ao item: ${error.message}` };
    if (data && data.length > 0) vinculados += 1;
  }
  return { vinculados };
}