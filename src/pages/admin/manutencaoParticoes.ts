// Resposta da edge maintain-partitions (supabase/functions/maintain-partitions/index.ts):
// { results: [{ table, result, error?, skipped? }] }, status 207 quando alguma tabela falha.
export interface ResultadoParticao {
  table: string;
  result: unknown;
  error?: string;
  skipped?: string;
}

export type SituacaoParticao = "ok" | "ignorada" | "erro";

export interface LinhaManutencao {
  tabela: string;
  situacao: SituacaoParticao;
  detalhe: string;
}

const texto = (v: unknown): string => (typeof v === "string" ? v : "");

/** Normaliza o corpo da edge em linhas legiveis; qualquer coisa fora do formato vira lista vazia. */
export function resumirManutencao(corpo: unknown): LinhaManutencao[] {
  const lista = (corpo as { results?: unknown } | null | undefined)?.results;
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((r): r is ResultadoParticao => typeof r === "object" && r !== null && typeof (r as ResultadoParticao).table === "string")
    .map((r) => {
      if (r.error) return { tabela: r.table, situacao: "erro", detalhe: texto(r.error) };
      if (r.skipped) {
        return { tabela: r.table, situacao: "ignorada", detalhe: "Tabela não particionada: nada a manter." };
      }
      return {
        tabela: r.table,
        situacao: "ok",
        detalhe: r.result == null ? "Concluída." : JSON.stringify(r.result),
      };
    });
}
