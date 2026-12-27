/**
 * Dia civil de Sao Paulo nas regras de vencimento da edge.
 *
 * Separado do handler para poder testar sem Supabase (diaSaoPaulo_test.ts).
 */

const DIA_MS = 86_400_000;

/**
 * Dia civil de Sao Paulo (UTC-3, sem horario de verao desde 2019) de um
 * instante, no formato `AAAA-MM-DD`.
 *
 * A edge roda em UTC: `toISOString().split("T")[0]` a partir das 21h de Sao
 * Paulo ja e o dia seguinte, entao a conta com vencimento hoje caia como
 * vencida antes da meia-noite -- e a cobranca de "vence em X dia(s)" saia com
 * um dia a menos.
 */
export function diaEmSaoPaulo(agora: Date): string {
  return new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

/** `diaEmSaoPaulo` deslocado em `dias` (negativo volta). */
export function diaEmSaoPauloMais(agora: Date, dias: number): string {
  const base = Date.parse(`${diaEmSaoPaulo(agora)}T00:00:00.000Z`);
  return new Date(base + dias * DIA_MS).toISOString().slice(0, 10);
}

/** Data sem hora (`AAAA-MM-DD`) no formato que o usuario le. */
export function dataBR(data: string | null | undefined): string {
  const [ano, mes, dia] = (data ?? "").slice(0, 10).split("-");
  if (!ano || !mes || !dia) return "—";
  return `${dia}/${mes}/${ano}`;
}

/** Dias inteiros entre o dia civil de Sao Paulo e o vencimento. Negativo = ja venceu. */
export function diasAteVencimento(dataVencimento: string, agora: Date): number {
  const alvo = Date.parse(`${dataVencimento.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(alvo)) return 0;
  const hoje = Date.parse(`${diaEmSaoPaulo(agora)}T00:00:00.000Z`);
  return Math.round((alvo - hoje) / DIA_MS);
}
