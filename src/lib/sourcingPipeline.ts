/**
 * Pipeline de Sourcing (`sourcing_projects` / `savings_tracker`): vocabulário e
 * validação dos formulários. `savings_tracker.actual_saving` é coluna GERADA
 * (baseline_value - negotiated_value): nunca é enviada.
 */
import type { ResultadoForm } from '@/lib/kraljic';

export type ProjetoStatus =
  | 'backlog' | 'planning' | 'execution' | 'negotiation' | 'implementation' | 'completed' | 'cancelled';
export type SavingTipo = 'negotiated' | 'avoidance' | 'process' | 'specification';

export const PROJETO_STATUS: readonly ProjetoStatus[] = [
  'backlog', 'planning', 'execution', 'negotiation', 'implementation', 'completed', 'cancelled',
];
export const SAVING_TIPOS: readonly SavingTipo[] = ['negotiated', 'avoidance', 'process', 'specification'];

export const PROJETO_STATUS_LABEL: Record<ProjetoStatus, string> = {
  backlog: 'Backlog',
  planning: 'Planejamento',
  execution: 'Execução',
  negotiation: 'Negociação',
  implementation: 'Implementação',
  completed: 'Concluído',
  cancelled: 'Arquivado',
};
export const SAVING_TIPO_LABEL: Record<SavingTipo, string> = {
  negotiated: 'Negociado',
  avoidance: 'Evitado',
  process: 'Processo',
  specification: 'Especificação',
};

const ehStatus = (v: string): v is ProjetoStatus => (PROJETO_STATUS as readonly string[]).includes(v);
const ehTipo = (v: string): v is SavingTipo => (SAVING_TIPOS as readonly string[]).includes(v);

/** Aceita "1234.5" e "1.234,50" (pt-BR). Vazio -> null; lixo -> NaN. */
export function lerNumero(texto: string): number | null {
  const t = texto.trim();
  if (t === '') return null;
  const normal = /,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  return Number(normal);
}

export interface ProjetoForm {
  title: string;
  categoryId: string;
  status: string;
  targetSavingPct: string;
  estimatedSpend: string;
  description: string;
}
export interface ProjetoPayload {
  title: string;
  category_id: string | null;
  status: ProjetoStatus;
  target_saving_pct: number | null;
  estimated_spend: number | null;
  description: string | null;
}

export function montarProjeto(f: ProjetoForm): ResultadoForm<ProjetoPayload> {
  const title = f.title.trim();
  if (title.length < 3) return { ok: false, erro: 'Informe o título do projeto (mín. 3 caracteres)' };
  if (!ehStatus(f.status)) return { ok: false, erro: 'Escolha o status' };
  const pct = lerNumero(f.targetSavingPct);
  if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) {
    return { ok: false, erro: 'A meta de saving deve estar entre 0 e 100%' };
  }
  const spend = lerNumero(f.estimatedSpend);
  if (spend !== null && (!Number.isFinite(spend) || spend < 0)) {
    return { ok: false, erro: 'O gasto estimado deve ser um valor positivo' };
  }
  return {
    ok: true,
    valor: {
      title,
      category_id: f.categoryId || null,
      status: f.status,
      target_saving_pct: pct,
      estimated_spend: spend,
      description: f.description.trim() || null,
    },
  };
}

export interface SavingForm {
  title: string;
  type: string;
  projectId: string;
  baselineValue: string;
  negotiatedValue: string;
  realizedDate: string;
}
export interface SavingPayload {
  title: string;
  type: SavingTipo;
  project_id: string | null;
  baseline_value: number;
  negotiated_value: number;
  realized_date: string | null;
}

export function montarSaving(f: SavingForm): ResultadoForm<SavingPayload> {
  const title = f.title.trim();
  if (title.length < 3) return { ok: false, erro: 'Informe a iniciativa (mín. 3 caracteres)' };
  if (!ehTipo(f.type)) return { ok: false, erro: 'Escolha o tipo de saving' };
  const base = lerNumero(f.baselineValue);
  const negociado = lerNumero(f.negotiatedValue);
  if (base === null || !Number.isFinite(base) || base < 0) {
    return { ok: false, erro: 'Informe o valor de referência (baseline)' };
  }
  if (negociado === null || !Number.isFinite(negociado) || negociado < 0) {
    return { ok: false, erro: 'Informe o valor negociado' };
  }
  if (negociado > base) {
    return { ok: false, erro: 'O valor negociado não pode superar o baseline (não é saving)' };
  }
  return {
    ok: true,
    valor: {
      title,
      type: f.type,
      project_id: f.projectId || null,
      baseline_value: base,
      negotiated_value: negociado,
      realized_date: f.realizedDate || null,
    },
  };
}
