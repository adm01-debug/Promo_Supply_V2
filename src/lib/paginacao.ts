/**
 * Paginação das listagens — contrato único, 1-indexado.
 *
 * Por que existe: os 6 hooks de listagem (`usePedidos`, `useSolicitacoes`,
 * `usePagamentos`, `useDevolucoes`, `useFornecedores`, `useCotacoes`) calculam
 * a fatia do banco como `(page - 1) * pageSize`, ou seja **página 1 é a
 * primeira**. Duas telas passavam `page` começando em 0, e `page || 1` /
 * `page ?? 1` transformava o 0 em 1 — então as páginas 0 e 1 pediam a MESMA
 * fatia e a última ficava fora de alcance:
 *
 *   Solicitações, medido em produção em 2026-12-02: 296 linhas, página de 100.
 *   Páginas visitáveis eram 0, 1 e 2 → faixas 0-99, 0-99 e 100-199.
 *   A primeira página aparecia duas vezes e as linhas 200-295 (96 solicitações)
 *   não tinham como ser abertas por nenhum clique.
 *   Pedidos tinha o mesmo defeito, ainda invisível por ter 34 linhas.
 *
 * Centralizar aqui tira a conta de dentro do JSX (onde o erro passou) e dá um
 * ponto único para testar.
 */

/** Primeira página, no contrato que os hooks de listagem esperam. */
export const PRIMEIRA_PAGINA = 1;

/** Fatia que o hook pede ao banco para esta página — mesma conta dos hooks. */
export function faixaDoBanco(page: number, pageSize: number): { from: number; to: number } {
  const pagina = Math.max(PRIMEIRA_PAGINA, Math.floor(page) || PRIMEIRA_PAGINA);
  const tamanho = Math.max(1, Math.floor(pageSize) || 1);
  const from = (pagina - PRIMEIRA_PAGINA) * tamanho;
  return { from, to: from + tamanho - 1 };
}

export function temPaginaAnterior(page: number): boolean {
  return page > PRIMEIRA_PAGINA;
}

/** Há próxima página quando o que já foi coberto não cobre o total. */
export function temProximaPagina(page: number, pageSize: number, totalCount: number): boolean {
  if (!Number.isFinite(totalCount) || totalCount <= 0) return false;
  const pagina = Math.max(PRIMEIRA_PAGINA, Math.floor(page) || PRIMEIRA_PAGINA);
  return pagina * Math.max(1, pageSize) < totalCount;
}

/** Total de páginas; 1 mesmo sem nenhuma linha (a tela vazia é a página 1). */
export function totalDePaginas(pageSize: number, totalCount: number): number {
  if (!Number.isFinite(totalCount) || totalCount <= 0) return 1;
  return Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));
}

/** Esconde o paginador quando tudo cabe na primeira página. */
export function mostrarPaginador(page: number, pageSize: number, totalCount: number): boolean {
  return temPaginaAnterior(page) || temProximaPagina(page, pageSize, totalCount);
}

/** Página anterior, sem passar da primeira. */
export function paginaAnterior(page: number): number {
  return Math.max(PRIMEIRA_PAGINA, page - 1);
}

/** Próxima página, sem passar da última. */
export function proximaPagina(page: number, pageSize: number, totalCount: number): number {
  return temProximaPagina(page, pageSize, totalCount) ? page + 1 : page;
}

/**
 * Teto de linhas para listagem que NÃO pode paginar.
 *
 * Pagamentos e Devoluções dividem a lista em abas por status e contam os totais
 * em memória (`usePagamentos.ts:60-62` documenta isso). Paginar essas telas
 * faria os contadores das abas refletirem só a página aberta — um número errado
 * é pior que uma consulta grande. Mas deixar a consulta sem limite nenhum faz a
 * tela degradar em silêncio conforme o volume cresce.
 *
 * Solução: um teto alto e EXPLÍCITO, mais um aviso quando o teto é alcançado.
 * Nenhuma linha fica escondida sem que a tela diga. Medido em produção em
 * 2026-12-02: `pagamentos` 3 linhas e `devolucoes` 3 — o aviso não aparece hoje.
 */
export const TETO_LISTA_SEM_PAGINACAO = 1000;

/**
 * Aviso a mostrar quando a listagem bateu no teto, ou `null` quando cabe tudo.
 * @param carregadas quantas linhas a tela recebeu
 * @param totalCount total no banco
 */
export function avisoDeTeto(
  carregadas: number,
  totalCount: number,
  teto: number = TETO_LISTA_SEM_PAGINACAO,
): string | null {
  if (!Number.isFinite(totalCount) || totalCount <= carregadas) return null;
  if (carregadas < teto) return null;
  return `Mostrando as ${carregadas} mais recentes de ${totalCount}. Use os filtros para alcançar o resto.`;
}
