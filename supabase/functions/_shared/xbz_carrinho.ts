/**
 * O que o `xbz-proxy` confere nas respostas do carrinho XBZ. HTTP 200 sozinho não
 * prova que o item entrou nem que o pedido saiu. Funções puras, para teste.
 */
import { XbzError } from "./xbz_client.ts";

/** `CarrinhoItemListar` vem como `[…]` ou `{ itens | items | dados: […] }`. */
export function listaDoCarrinho(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  // 204 / corpo vazio.
  if (!data) return [];
  if (typeof data === "object") {
    const envelope = data as Record<string, unknown>;
    for (const chave of ["itens", "items", "dados"]) {
      if (!(chave in envelope)) continue;
      const lista = envelope[chave] ?? [];
      if (Array.isArray(lista)) return lista;
    }
    if (Object.keys(envelope).length === 0) return [];
  }
  // Devolver [] aqui mostraria "Carrinho vazio" para um carrinho com itens.
  throw new XbzError(502, "A XBZ devolveu o carrinho em formato inesperado");
}

/** `CarrinhoItemLancar` devolve o item criado, com `id > 0`. */
export function itemConfirmado(data: unknown): boolean {
  const item = data as { id?: unknown; Id?: unknown } | null;
  return Number(item?.id ?? item?.Id) > 0;
}

/** `GerarPedidos` devolve uma linha por item; sucesso é `pedidoId > 0`. */
export function algumPedidoGerado(data: unknown): boolean {
  return Array.isArray(data) && data.some((p: { pedidoId?: unknown; PedidoId?: unknown } | null) =>
    Number(p?.pedidoId ?? p?.PedidoId) > 0
  );
}

/** Janela contra double-submit depois de um pedido gerado. */
const DEDUP_SUCESSO_SEGUNDOS = 30;
/** Janela depois de um 504: a XBZ pode ter gerado o pedido sem responder. */
export const DEDUP_INCERTO_SEGUNDOS = 300;

export interface TentativaGerarPedidos {
  success: boolean | null;
  response_status: number | null;
  created_at: string;
}

/** Motivo para recusar um novo `gerarPedidos`, ou `null` se pode seguir. */
export function bloqueioGerarPedidos(tentativas: TentativaGerarPedidos[], agoraMs: number): string | null {
  const dentroDe = (t: TentativaGerarPedidos, segundos: number) =>
    agoraMs - Date.parse(t.created_at) <= segundos * 1000;

  if (tentativas.some((t) => t.success && dentroDe(t, DEDUP_SUCESSO_SEGUNDOS))) {
    return "Um pedido já foi gerado há poucos segundos. Confira a aba Pedidos antes de tentar novamente.";
  }
  if (tentativas.some((t) => t.response_status === 504 && dentroDe(t, DEDUP_INCERTO_SEGUNDOS))) {
    return "A última tentativa terminou sem resposta da XBZ. Confira a aba Pedidos e aguarde 5 minutos antes de repetir.";
  }
  return null;
}
