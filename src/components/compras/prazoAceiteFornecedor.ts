/**
 * Regras puras do prazo de aceite por fornecedor.
 *
 * A view `public.prazo_aceite_por_fornecedor` já existe em produção e nenhum
 * arquivo de `src/` ou `supabase/functions/` a lia. Ela mede, em horas corridas,
 * quanto cada fornecedor demora de `triagem_ok_em` até `producao_inicio_em`
 * quando a origem é `aceite_fornecedor` — ou seja, quanto ele leva para aceitar
 * o pedido. É `security_invoker = true`, então cada usuário só vê o que a RLS de
 * `pedidos` e `fornecedores` já deixa ver.
 *
 * O número que a tela destaca é a MEDIANA, não a média: uma única espera de duas
 * semanas joga a média para cima e esconde o comportamento normal do fornecedor.
 * A média fica ao lado, para mostrar quando as duas divergem.
 */

/** Abaixo disto a amostra é pequena demais para virar cobrança; a tela avisa. */
export const AMOSTRAS_MINIMAS = 5;

/** Acima de um dia útil de espera para aceitar já merece atenção. */
export const HORAS_ATENCAO = 24;
export const HORAS_CRITICO = 72;

export type Nivel = "ok" | "atencao" | "critico";

export interface LinhaPrazoAceite {
  fornecedor_id: string | null;
  fornecedor_nome: string | null;
  amostras: number | null;
  aceite_medio_horas: number | null;
  aceite_mediano_horas: number | null;
  aceite_minimo_horas: number | null;
  aceite_maximo_horas: number | null;
  primeiro_aceite_em: string | null;
  ultimo_aceite_em: string | null;
}

export interface FornecedorPrazo {
  id: string;
  nome: string;
  amostras: number;
  medianaHoras: number | null;
  mediaHoras: number | null;
  minimoHoras: number | null;
  maximoHoras: number | null;
  ultimoAceiteEm: string | null;
  poucasAmostras: boolean;
  nivel: Nivel;
}

const num = (v: number | null | undefined): number | null => {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Horas em linguagem de gente: "3 h", "1 d 4 h", "18 min". */
export const horasLegiveis = (horas: number | null): string => {
  const h = num(horas);
  if (h === null) return "—";
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${h.toFixed(1).replace(/\.0$/, "")} h`;
  const dias = Math.floor(h / 24);
  const resto = Math.round(h - dias * 24);
  return resto === 0 ? `${dias} d` : `${dias} d ${resto} h`;
};

export const nivelPorHoras = (horas: number | null): Nivel => {
  const h = num(horas);
  if (h === null) return "ok";
  if (h >= HORAS_CRITICO) return "critico";
  if (h >= HORAS_ATENCAO) return "atencao";
  return "ok";
};

/**
 * Normaliza a view e ordena do mais lento para o mais rápido pela mediana.
 * Fornecedor sem mediana (coluna nula) vai para o fim: não dá para cobrar quem
 * não tem medida. Linha sem `fornecedor_id` é descartada — sem chave não há
 * fornecedor a apontar.
 */
export const fornecedoresPorPrazo = (linhas: LinhaPrazoAceite[] | null | undefined): FornecedorPrazo[] => {
  if (!linhas?.length) return [];
  const saida: FornecedorPrazo[] = [];
  for (const l of linhas) {
    if (!l.fornecedor_id) continue;
    const amostras = num(l.amostras) ?? 0;
    const mediana = num(l.aceite_mediano_horas);
    saida.push({
      id: l.fornecedor_id,
      nome: l.fornecedor_nome?.trim() || "Fornecedor sem nome cadastrado",
      amostras,
      medianaHoras: mediana,
      mediaHoras: num(l.aceite_medio_horas),
      minimoHoras: num(l.aceite_minimo_horas),
      maximoHoras: num(l.aceite_maximo_horas),
      ultimoAceiteEm: l.ultimo_aceite_em,
      poucasAmostras: amostras < AMOSTRAS_MINIMAS,
      nivel: nivelPorHoras(mediana),
    });
  }
  return saida.sort((a, b) => {
    if (a.medianaHoras === null && b.medianaHoras === null) return 0;
    if (a.medianaHoras === null) return 1;
    if (b.medianaHoras === null) return -1;
    return b.medianaHoras - a.medianaHoras;
  });
};

export interface ResumoPrazo {
  fornecedores: number;
  aceites: number;
  /** Mediana das medianas, só entre os fornecedores com amostra suficiente. */
  medianaGeralHoras: number | null;
  confiaveis: number;
  acimaDoLimite: number;
}

export const resumoPrazos = (lista: FornecedorPrazo[]): ResumoPrazo => {
  const confiaveis = lista.filter((f) => !f.poucasAmostras && f.medianaHoras !== null);
  const medianas = confiaveis.map((f) => f.medianaHoras as number).sort((a, b) => a - b);
  let medianaGeral: number | null = null;
  if (medianas.length > 0) {
    const meio = Math.floor(medianas.length / 2);
    medianaGeral =
      medianas.length % 2 === 1 ? medianas[meio] : (medianas[meio - 1] + medianas[meio]) / 2;
  }
  return {
    fornecedores: lista.length,
    aceites: lista.reduce((s, f) => s + f.amostras, 0),
    medianaGeralHoras: medianaGeral,
    confiaveis: confiaveis.length,
    acimaDoLimite: confiaveis.filter((f) => (f.medianaHoras as number) >= HORAS_ATENCAO).length,
  };
};
