/**
 * Regras do disparo da simulação de estresse (`/admin-telemetria`).
 *
 * A tela chamava `supabase.functions.invoke('system-simulation')` **sem corpo**
 * (AdminTelemetria.tsx, antes deste arquivo). Sem corpo, a edge cai nos próprios
 * padrões — `iterations = 100` e `scenarios = ["negotiation","workflow","erp"]`
 * (supabase/functions/system-simulation/index.ts:23-25) — e roda os três cenários
 * em paralelo (index.ts:105). Ou seja: um clique no botão rotulado "Simulação 10/10"
 * disparava 300 execuções em produção, 100 delas no cenário `negotiation`, que chama
 * o modelo pago do AI Gateway (supabase/functions/ai-negotiation/index.ts:72).
 *
 * Aqui o corpo passa a ser explícito e escolhido pelo admin, e o custo é calculado
 * antes do disparo para aparecer na confirmação.
 */

/** Cenário que a edge aceita em `scenarios` (system-simulation/index.ts:36-58). */
export interface CenarioDaSimulacao {
  id: "negotiation" | "workflow" | "erp";
  rotulo: string;
  /** Edge chamada por iteração deste cenário. */
  edge: string;
  /** `true` quando cada iteração consome chamada paga de modelo. */
  pago: boolean;
}

export const CENARIOS_DA_SIMULACAO: readonly CenarioDaSimulacao[] = [
  { id: "negotiation", rotulo: "Negociação (IA)", edge: "ai-negotiation", pago: true },
  { id: "workflow", rotulo: "Workflow de aprovação", edge: "workflow-engine", pago: false },
  { id: "erp", rotulo: "Sincronismo ERP", edge: "erp-sync", pago: false },
] as const;

export type IdDeCenario = CenarioDaSimulacao["id"];

/** Quantas iterações a tela propõe por padrão. A edge, sem corpo, usaria 100. */
export const ITERACOES_PADRAO = 10;
/** Teto que a tela aceita, para não transformar um clique em conta alta. */
export const ITERACOES_MAXIMO = 100;

/** Prende o número de iterações em 1..`ITERACOES_MAXIMO`; valor inválido vira o padrão. */
export function iteracoesValidas(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number.parseInt(String(valor ?? ""), 10);
  if (!Number.isFinite(n)) return ITERACOES_PADRAO;
  return Math.min(ITERACOES_MAXIMO, Math.max(1, Math.trunc(n)));
}

/** Corpo explícito do `functions.invoke`, para a edge não usar os próprios padrões. */
export function corpoDaSimulacao(
  iteracoes: number,
  cenarios: readonly IdDeCenario[],
): { iterations: number; scenarios: IdDeCenario[]; validate_contracts: true; mode: "normal" } {
  return {
    iterations: iteracoesValidas(iteracoes),
    scenarios: [...cenarios],
    validate_contracts: true,
    mode: "normal",
  };
}

export interface CustoDaSimulacao {
  /** Total de execuções de edge que o disparo gera. */
  chamadas: number;
  /** Quantas dessas consomem chamada paga de modelo. */
  chamadasPagas: number;
}

/** Quantas chamadas o disparo gera, para mostrar antes de confirmar. */
export function custoDaSimulacao(
  iteracoes: number,
  cenarios: readonly IdDeCenario[],
): CustoDaSimulacao {
  const n = iteracoesValidas(iteracoes);
  const escolhidos = CENARIOS_DA_SIMULACAO.filter((c) => cenarios.includes(c.id));
  return {
    chamadas: n * escolhidos.length,
    chamadasPagas: n * escolhidos.filter((c) => c.pago).length,
  };
}

/** Frase da confirmação: diz em números o que o clique vai gastar em produção. */
export function textoDaConfirmacao(
  iteracoes: number,
  cenarios: readonly IdDeCenario[],
): string {
  if (cenarios.length === 0) return "Escolha ao menos um cenário para simular.";
  const { chamadas, chamadasPagas } = custoDaSimulacao(iteracoes, cenarios);
  const nomes = CENARIOS_DA_SIMULACAO.filter((c) => cenarios.includes(c.id))
    .map((c) => c.rotulo)
    .join(", ");
  const base =
    `Isto roda ${chamadas} chamada(s) de Edge Function contra o ambiente de produção ` +
    `(${iteracoesValidas(iteracoes)} iteração(ões) × ${cenarios.length} cenário(s): ${nomes}).`;
  return chamadasPagas > 0
    ? `${base} Destas, ${chamadasPagas} são chamadas pagas de modelo de IA. Confirma?`
    : `${base} Nenhuma chamada paga de modelo de IA. Confirma?`;
}

/** Rótulo do botão, para não prometer um número diferente do que será disparado. */
export function rotuloDoBotao(iteracoes: number, cenarios: readonly IdDeCenario[]): string {
  if (cenarios.length === 0) return "Simulação";
  return `Simulação ${iteracoesValidas(iteracoes)}×${cenarios.length}`;
}
