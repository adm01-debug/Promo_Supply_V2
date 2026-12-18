/**
 * Matriz de Kraljic (`category_strategies`): vocabulário e validação do formulário.
 *
 * `spend_impact` é TEXT com CHECK ('low','medium','high') — é um NÍVEL, não um valor em
 * reais. `Number('high')` dava NaN no tooltip da matriz.
 */
export type KraljicQuadrant = 'strategic' | 'leverage' | 'bottleneck' | 'routine';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type SpendImpact = 'low' | 'medium' | 'high';

export const KRALJIC_QUADRANTS: readonly KraljicQuadrant[] = ['strategic', 'leverage', 'bottleneck', 'routine'];
export const RISK_LEVELS: readonly RiskLevel[] = ['low', 'medium', 'high', 'critical'];
export const SPEND_IMPACTS: readonly SpendImpact[] = ['low', 'medium', 'high'];

export const QUADRANT_LABEL: Record<KraljicQuadrant, string> = {
  strategic: 'Strategic',
  leverage: 'Leverage',
  bottleneck: 'Bottleneck',
  routine: 'Routine',
};
export const RISK_LABEL: Record<RiskLevel, string> = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
  critical: 'Crítico',
};
export const IMPACT_LABEL: Record<SpendImpact, string> = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
};

const pertence = <T extends string>(lista: readonly T[], v: string | null | undefined): v is T =>
  lista.includes((v ?? '') as T);

export const asQuadrant = (v: string | null | undefined): KraljicQuadrant =>
  pertence(KRALJIC_QUADRANTS, v) ? v : 'routine';
export const asRisk = (v: string | null | undefined): RiskLevel => (pertence(RISK_LEVELS, v) ? v : 'low');
/** `null` quando o banco não tem nível válido — a matriz mostra "—" em vez de inventar. */
export const asImpact = (v: string | null | undefined): SpendImpact | null =>
  pertence(SPEND_IMPACTS, v) ? v : null;

export interface EstrategiaForm {
  categoriaId: string;
  quadrant: string;
  spendImpact: string;
  riskLevel: string;
  descricao: string;
}

export interface EstrategiaPayload {
  categoria_id: string;
  kraljic_quadrant: KraljicQuadrant;
  spend_impact: SpendImpact;
  risk_level: RiskLevel;
  strategy_description: string | null;
}

export type ResultadoForm<T> = { ok: true; valor: T } | { ok: false; erro: string };

export function montarEstrategia(f: EstrategiaForm): ResultadoForm<EstrategiaPayload> {
  if (!f.categoriaId) return { ok: false, erro: 'Escolha a categoria' };
  if (!pertence(KRALJIC_QUADRANTS, f.quadrant)) return { ok: false, erro: 'Escolha o quadrante' };
  if (!pertence(SPEND_IMPACTS, f.spendImpact)) return { ok: false, erro: 'Escolha o impacto financeiro' };
  if (!pertence(RISK_LEVELS, f.riskLevel)) return { ok: false, erro: 'Escolha o risco de fornecimento' };
  return {
    ok: true,
    valor: {
      categoria_id: f.categoriaId,
      kraljic_quadrant: f.quadrant,
      spend_impact: f.spendImpact,
      risk_level: f.riskLevel,
      strategy_description: f.descricao.trim() || null,
    },
  };
}
