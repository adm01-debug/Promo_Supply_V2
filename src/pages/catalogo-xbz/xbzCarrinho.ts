/**
 * Regras puras do carrinho XBZ (item em DOCS/INTEGRACOES/XBZ.md §4.5).
 *
 * O formato do item foi reconstruído do JavaScript do portal e nunca visto ao
 * vivo. Por isso nada aqui presume campo presente: campo ausente não quebra a
 * tela e nunca conta como preenchido na hora de gerar pedido.
 */
/**
 * Item do carrinho (DOCS/INTEGRACOES/XBZ.md §4.5). Formato reconstruído do JS do
 * portal e nunca visto ao vivo: todo campo é opcional.
 */
export interface XbzCarrinhoItem {
  id?: number;
  produtoId?: number;
  produtoNome?: string;
  produtoCodigoSistema?: string;
  produtoCodigoComposto?: string;
  quantidade?: number;
  vendaMinima?: number;
  vendaEmMultiplos?: number;
  ignoraAcrescimoVendaAbaixoDoMinimo?: boolean;
  acrescimoPercentualVendaAbaixoDoMinimo?: number;
  precoTotalComTaxas?: number;
  entregaTipoId?: number;
  pagtoTipoSelecionadoId?: number;
  pedidoPessoaId?: number;
  clienteOC?: string | null;
  pedidoDetalhes?: string | null;
  /** "Selecionado para envio": só estes viram pedido. */
  gerarPedido?: number | boolean;
  sobEncomendaAviso?: string | boolean | null;
  sobEncomendaCiente?: number | boolean;
  duplicidadeDetectada?: boolean;
  duplicidadeDetalhes?: string | null;
  [key: string]: unknown;
}

/** Número finito maior que zero, ou 0 para ausente, booleano ou lixo. */
export function positivo(valor: unknown): number {
  if (typeof valor !== 'number' && typeof valor !== 'string') return 0;
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Os "sim/não" da XBZ chegam como 0/1 ou boolean. */
export function sinalizado(valor: unknown): boolean {
  return valor === true || valor === 1 || valor === '1';
}

const ehObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Lista de itens nos formatos que o portal aceita: array, `{itens}`, `{items}`
 * ou `{dados}`. Corpo vazio (`null` ou `{}`) é carrinho vazio. Qualquer outra
 * coisa devolve `null`: formato desconhecido não pode parecer carrinho vazio.
 */
export function normalizarItensCarrinho(resposta: unknown): XbzCarrinhoItem[] | null {
  if (resposta === null || resposta === undefined) return [];
  if (Array.isArray(resposta)) return resposta.filter(ehObjeto);
  if (!ehObjeto(resposta)) return null;
  for (const chave of ['itens', 'items', 'dados']) {
    const lista = resposta[chave];
    if (Array.isArray(lista)) return lista.filter(ehObjeto);
  }
  return Object.keys(resposta).length === 0 ? [] : null;
}

export const marcadoParaEnvio = (item: XbzCarrinhoItem): boolean => sinalizado(item.gerarPedido);

/** O que falta para a XBZ emitir o item. Vazio = completo. */
export function pendenciasParaPedido(item: XbzCarrinhoItem): string[] {
  const faltas: string[] = [];
  if (!positivo(item.id)) faltas.push('identificador');
  if (!positivo(item.quantidade)) faltas.push('quantidade');
  if (!positivo(item.entregaTipoId)) faltas.push('entrega');
  if (!positivo(item.pagtoTipoSelecionadoId)) faltas.push('pagamento');
  if (!positivo(item.pedidoPessoaId)) faltas.push('empresa');
  if (item.sobEncomendaAviso && !sinalizado(item.sobEncomendaCiente)) faltas.push('ciência de sob encomenda');
  return faltas;
}

/**
 * Abaixo do mínimo não bloqueia: o item da XBZ tem campo de acréscimo para esse
 * caso, então a tela avisa e deixa a XBZ decidir.
 */
export function avisoAbaixoDoMinimo(item: XbzCarrinhoItem, quantidade: number): string | null {
  const minimo = positivo(item.vendaMinima);
  if (!(quantidade > 0) || quantidade >= minimo) return null;
  const acrescimo = sinalizado(item.ignoraAcrescimoVendaAbaixoDoMinimo)
    ? 0
    : positivo(item.acrescimoPercentualVendaAbaixoDoMinimo);
  return acrescimo
    ? `Abaixo do mínimo de ${minimo}: a XBZ cobra acréscimo de ${acrescimo.toLocaleString('pt-BR')}%.`
    : `Abaixo do mínimo de ${minimo}.`;
}

/** Campos que a tela edita; `quantidade` fica como texto enquanto é digitada. */
export interface XbzItemEdicao {
  quantidade?: string;
  entregaTipoId?: number;
  pagtoTipoSelecionadoId?: number;
  pedidoPessoaId?: number;
  clienteOC?: string;
  pedidoDetalhes?: string;
  gerarPedido?: 0 | 1;
  sobEncomendaCiente?: boolean;
}

export const chaveItem = (item: XbzCarrinhoItem, indice: number): string =>
  positivo(item.id) ? String(item.id) : `sem-id-${indice}`;

/** `true` quando há edição que ainda não está igual ao que a XBZ devolveu. */
export function itemAlterado(item: XbzCarrinhoItem, edicao: XbzItemEdicao = {}): boolean {
  return (Object.keys(edicao) as Array<keyof XbzItemEdicao>).some((campo) => {
    switch (campo) {
      case 'quantidade':
        return Number(edicao.quantidade) !== Number(item.quantidade);
      case 'clienteOC':
      case 'pedidoDetalhes':
        return edicao[campo] !== String(item[campo] ?? '');
      case 'gerarPedido':
        return sinalizado(edicao.gerarPedido) !== marcadoParaEnvio(item);
      case 'sobEncomendaCiente':
        return edicao.sobEncomendaCiente !== sinalizado(item.sobEncomendaCiente);
      default:
        return edicao[campo] !== positivo(item[campo]);
    }
  });
}

/** Item completo, como veio, com só os campos editados por cima. */
export function itemComEdicao(item: XbzCarrinhoItem, edicao: XbzItemEdicao = {}): XbzCarrinhoItem {
  const { quantidade, ...campos } = edicao;
  return {
    ...item,
    ...campos,
    ...(quantidade === undefined ? {} : { quantidade: Number(quantidade) }),
  };
}
