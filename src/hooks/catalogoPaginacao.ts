/**
 * Funcoes puras da paginacao do catalogo de produtos. Ficam fora de
 * `useProdutos.ts` porque aquele arquivo importa o cliente do Supabase: aqui
 * da para testar sem mock nenhum.
 *
 * Contexto: o PostgREST deste projeto corta toda resposta em `max_rows = 1000`
 * (docs/contexto/supabase/project-config.md) e `public.produtos` tem ~8.1k
 * linhas. Sem paginacao no servidor a tela perdia ~7.1k produtos em silencio.
 */

/** Produtos por pagina na grade do catalogo. */
export const POR_PAGINA_PADRAO = 48;

/** Teto do `max_rows` do PostgREST: pedir mais que isto e pedir resposta cortada. */
export const TETO_POSTGREST = 1000;

/**
 * Deixa o termo seguro para o filtro `.or()` do PostgREST, cuja sintaxe e uma
 * lista separada por virgula com parenteses de agrupamento: virgula, parentese,
 * ponto e barra invertida no meio do texto quebram a consulta, e `*` e `%` sao
 * curinga. Troca tudo isso por espaco, corta nas pontas e limita o tamanho.
 * Devolve "" quando nao sobra nada pesquisavel.
 */
export const termoDeBusca = (bruto: string | null | undefined): string => {
  if (!bruto) return "";
  return bruto
    .replace(/[,()*%\\.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
};

/** Quantas paginas o total ocupa. Zero produtos = 1 pagina (a vazia). */
export const totalDePaginas = (total: number, porPagina: number): number => {
  if (porPagina <= 0) return 1;
  return Math.max(1, Math.ceil(Math.max(0, total) / porPagina));
};

/** Prende a pagina pedida dentro do que existe. */
export const paginaValida = (pagina: number, total: number, porPagina: number): number => {
  const ultima = totalDePaginas(total, porPagina);
  if (!Number.isFinite(pagina)) return 1;
  return Math.min(Math.max(1, Math.trunc(pagina)), ultima);
};

/** Intervalo `[de, ate]` que a pagina pede ao PostgREST (base 0, inclusivo). */
export const intervaloDaPagina = (pagina: number, porPagina: number): [number, number] => {
  const p = Math.max(1, Math.trunc(pagina || 1));
  const n = Math.max(1, Math.min(Math.trunc(porPagina || POR_PAGINA_PADRAO), TETO_POSTGREST));
  const de = (p - 1) * n;
  return [de, de + n - 1];
};

/**
 * Texto honesto do rodape. Antes a tela dizia que o total era o tamanho da
 * pagina; aqui o total vem do banco e aparece do lado do que esta na tela.
 */
export const textoDaPagina = (
  pagina: number,
  porPagina: number,
  total: number,
  naTela: number,
): string => {
  if (total <= 0 || naTela <= 0) return "Nenhum produto encontrado";
  const [de] = intervaloDaPagina(pagina, porPagina);
  const primeiro = de + 1;
  const ultimo = de + naTela;
  return `Mostrando ${primeiro}–${ultimo} de ${total}`;
};

/** Numero para exibicao; `null`/`undefined` vira travessao, nunca 0. */
export const numeroOuTraco = (valor: number | null | undefined): string =>
  valor === null || valor === undefined || Number.isNaN(valor)
    ? "—"
    : new Intl.NumberFormat("pt-BR").format(valor);

/** Preco medio do catalogo; sem produto com preco o banco devolve NULL. */
export const precoMedioLegivel = (valor: number | null | undefined): string =>
  valor === null || valor === undefined || Number.isNaN(valor)
    ? "—"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
