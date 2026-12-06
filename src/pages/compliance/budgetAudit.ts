/**
 * Regras puras da trilha de alteracoes de orcamento (`budget_audit_logs`).
 *
 * A tabela e alimentada pelo trigger `trigger_log_budget_changes` em
 * `public.department_budgets` (ativo em producao, funcao `log_budget_changes`),
 * que grava INSERT/UPDATE/DELETE com `old_data` e `new_data` completos. Medido
 * em 06/12/2026: 32 linhas, todas do INSERT inicial de 06/08, e nenhuma tela
 * lia a tabela -- qualquer mudanca de teto de orcamento feita de agora em
 * diante tambem ficaria invisivel.
 */

export interface BudgetAuditRow {
  id: string;
  budget_id: string | null;
  user_id: string | null;
  action: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

/** Campos de valor que importam para o negocio, na ordem em que a tela mostra. */
export const CAMPOS_VALOR = ['valor_total', 'valor_comprometido', 'valor_utilizado'] as const;
export type CampoValor = typeof CAMPOS_VALOR[number];

export function numeroOuNulo(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string' && valor.trim()) {
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function textoOuNulo(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor : null;
}

export interface MudancaValor {
  campo: CampoValor;
  de: number | null;
  para: number | null;
  delta: number | null;
}

/**
 * Diferenca de valores entre `old_data` e `new_data`. INSERT nao tem "de", e
 * campo que nao mudou nao entra -- a tela nao deve inventar linha de mudanca.
 */
export function mudancasDeValor(linha: BudgetAuditRow): MudancaValor[] {
  const mudancas: MudancaValor[] = [];
  for (const campo of CAMPOS_VALOR) {
    const de = numeroOuNulo(linha.old_data?.[campo]);
    const para = numeroOuNulo(linha.new_data?.[campo]);
    if (de === null && para === null) continue;
    if (de === para) continue;
    mudancas.push({
      campo, de, para,
      delta: de !== null && para !== null ? para - de : null,
    });
  }
  return mudancas;
}

/** Identificacao do orcamento, lida do lado que existir (DELETE so tem old_data). */
export function identificacaoOrcamento(linha: BudgetAuditRow): string {
  const fonte = linha.new_data ?? linha.old_data ?? {};
  const centro = textoOuNulo(fonte.centro_custo);
  const departamento = textoOuNulo(fonte.departamento);
  const ano = numeroOuNulo(fonte.ano);
  const mes = numeroOuNulo(fonte.mes);
  const periodo = ano === null ? null : mes === null ? `${ano} (anual)` : `${String(mes).padStart(2, '0')}/${ano}`;
  const partes = [centro ?? departamento, periodo].filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : (linha.budget_id ?? 'orçamento removido');
}

export type AcaoOrcamento = 'criado' | 'alterado' | 'removido' | 'desconhecida';

export function acaoOrcamento(action: string | null | undefined): AcaoOrcamento {
  switch ((action ?? '').toUpperCase()) {
    case 'INSERT': return 'criado';
    case 'UPDATE': return 'alterado';
    case 'DELETE': return 'removido';
    default: return 'desconhecida';
  }
}

export interface ResumoAuditoriaOrcamento {
  total: number;
  criados: number;
  alterados: number;
  removidos: number;
  /** Soma dos aumentos de teto (valor_total) feitos por UPDATE. */
  aumentoDeTeto: number;
  /** Soma das reducoes de teto, em modulo. */
  reducaoDeTeto: number;
  ultimo: string | null;
}

export function resumoAuditoriaOrcamento(linhas: BudgetAuditRow[]): ResumoAuditoriaOrcamento {
  let aumento = 0;
  let reducao = 0;
  let ultimo: string | null = null;
  for (const l of linhas) {
    if (!ultimo || l.created_at > ultimo) ultimo = l.created_at;
    if (acaoOrcamento(l.action) !== 'alterado') continue;
    const teto = mudancasDeValor(l).find((m) => m.campo === 'valor_total');
    if (teto?.delta === null || teto?.delta === undefined) continue;
    if (teto.delta > 0) aumento += teto.delta;
    else reducao += -teto.delta;
  }
  return {
    total: linhas.length,
    criados: linhas.filter((l) => acaoOrcamento(l.action) === 'criado').length,
    alterados: linhas.filter((l) => acaoOrcamento(l.action) === 'alterado').length,
    removidos: linhas.filter((l) => acaoOrcamento(l.action) === 'removido').length,
    aumentoDeTeto: aumento,
    reducaoDeTeto: reducao,
    ultimo,
  };
}

export const ROTULO_CAMPO: Record<CampoValor, string> = {
  valor_total: 'Teto',
  valor_comprometido: 'Comprometido',
  valor_utilizado: 'Utilizado',
};
