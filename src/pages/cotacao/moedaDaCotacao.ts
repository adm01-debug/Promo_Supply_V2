/**
 * Em que moeda a proposta foi feita.
 *
 * `public.cotacoes` tem TRES colunas de moeda em producao:
 *   - `currency character(3) NOT NULL DEFAULT 'BRL'`, com FK para
 *     `currencies(code)` (constraint `cotacoes_currency_fkey`) -- a oficial;
 *   - `moeda text DEFAULT 'BRL'` e `taxa_conversao numeric DEFAULT 1.0`, criadas
 *     em 20260507204452 como "Foundation for multi-currency" e nunca usadas.
 *
 * Nenhuma delas chegava a tela: o select de useCotacoes nao as trazia, e todo
 * lugar que imprime dinheiro de cotacao usa `formatCurrency`, que e BRL fixo
 * (src/lib/utils.ts:26-29). Uma proposta em USD 1.000 aparecia como
 * "R$ 1.000,00" e entrava no comparativo lado a lado com propostas em real.
 *
 * Este modulo nao converte nada: converter mudaria o `score_total`, que e
 * calculado por trigger no banco sobre o valor bruto (`calculate_cotacao_scores`),
 * e isso e decisao do dono. Aqui so se descobre a moeda, se formata nela e se
 * avisa quando o comparativo esta somando moedas diferentes.
 */

/** Moeda padrao do sistema; e o DEFAULT das tres colunas. */
export const MOEDA_PADRAO = 'BRL';

export interface LinhaComMoeda {
  currency?: string | null;
  moeda?: string | null;
  taxa_conversao?: number | string | null;
}

/**
 * Codigo da moeda da proposta. Prefere `currency` (NOT NULL, com FK para
 * `currencies`); cai para `moeda` so quando `currency` vier vazia -- linha antiga
 * ou select parcial. Sempre 3 letras maiusculas, ou MOEDA_PADRAO.
 */
export function moedaDaCotacao(linha: LinhaComMoeda | null | undefined): string {
  if (!linha) return MOEDA_PADRAO;
  for (const bruto of [linha.currency, linha.moeda]) {
    const codigo = typeof bruto === 'string' ? bruto.trim().toUpperCase() : '';
    if (/^[A-Z]{3}$/.test(codigo)) return codigo;
  }
  return MOEDA_PADRAO;
}

/** `true` quando a proposta nao esta em real. */
export function emMoedaEstrangeira(linha: LinhaComMoeda | null | undefined): boolean {
  return moedaDaCotacao(linha) !== MOEDA_PADRAO;
}

/**
 * Formata na moeda da proposta. Moeda desconhecida pelo Intl nao quebra a tela:
 * cai para "<CODIGO> 1.234,56".
 */
export function formatarNaMoeda(valor: number | null | undefined, moeda: string): string {
  const numero = typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: moeda }).format(numero);
  } catch {
    return `${moeda} ${numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export interface AvisoDeMoeda {
  /** Moedas estrangeiras presentes, em ordem alfabetica. */
  estrangeiras: string[];
  /** Verdadeiro quando ha mais de uma moeda entre as propostas comparadas. */
  misturada: boolean;
  /** Frase pronta para a tela, ou `null` quando tudo esta em real. */
  texto: string | null;
}

/**
 * O que avisar antes do comparativo. Com proposta em outra moeda, o total, o
 * ranking e os graficos abaixo estao somando e ordenando numeros de moedas
 * diferentes como se fossem reais -- quem decide precisa saber disso.
 */
export function avisoDeMoedaDasCotacoes(cotacoes: Array<LinhaComMoeda | null | undefined>): AvisoDeMoeda {
  const moedas = new Set<string>();
  cotacoes.forEach((c) => moedas.add(moedaDaCotacao(c)));
  const estrangeiras = Array.from(moedas).filter((m) => m !== MOEDA_PADRAO).sort();
  const misturada = moedas.size > 1;

  if (estrangeiras.length === 0) return { estrangeiras, misturada, texto: null };

  const lista = estrangeiras.join(', ');
  const texto = misturada
    ? `Há proposta em ${lista} junto com proposta em ${MOEDA_PADRAO}. O comparativo abaixo soma e ordena os valores como se todos fossem reais: converta antes de decidir.`
    : `Todas as propostas estão em ${lista}, não em ${MOEDA_PADRAO}. Os valores abaixo estão nessa moeda; o comparativo não converte.`;
  return { estrangeiras, misturada, texto };
}
