/**
 * Regras puras do inventario de funcoes com permissao elevada (SECURITY DEFINER).
 *
 * A tabela public.security_definer_baseline guarda o que foi aprovado; a funcao
 * public.scan_security_definer_drift() compara com o schema, grava a execucao em
 * health_scan_runs e abre alerta em system_alerts quando divergem. Nada disso
 * tinha tela: medido em 06/12/2026, 117 linhas aprovadas e ZERO execucoes
 * registradas.
 */

export interface BaselineRow {
  id: string;
  schema_name: string | null;
  function_name: string | null;
  function_signature: string | null;
  approved_by: string | null;
  approved_at: string | null;
  justification: string | null;
}

export interface ScanRunRow {
  started_at: string | null;
  status: string | null;
  duration_ms: number | null;
  details: unknown;
}

export interface ResultadoDriftUi {
  approved: number;
  added: number;
  removed: number;
  added_list: string[];
  removed_list: string[];
  ran_at: string;
  alert_id: string | null;
  alert_severity: string | null;
}

/** "public.f(a integer)" -> "f(a integer)". Sem schema a assinatura volta inteira. */
export function semSchema(assinatura: string | null | undefined): string {
  if (!assinatura) return '—';
  const ponto = assinatura.indexOf('.');
  const abre = assinatura.indexOf('(');
  if (ponto < 0 || (abre >= 0 && ponto > abre)) return assinatura;
  return assinatura.slice(ponto + 1);
}

export type GravidadeDrift = 'ok' | 'medio' | 'alto';

/**
 * Funcao com permissao elevada que ninguem aprovou e' o caso grave: ela roda
 * ignorando a RLS de quem chamou. Entrada aprovada cuja funcao nao existe mais
 * e' sujeira de inventario, nao risco de acesso.
 */
export function gravidadeDoDrift(r: { added: number; removed: number }): GravidadeDrift {
  if (r.added > 0) return 'alto';
  if (r.removed > 0) return 'medio';
  return 'ok';
}

export interface ResumoUltimaVarredura {
  /** false quando a varredura automatica nunca rodou. */
  executou: boolean;
  quando: string | null;
  status: string | null;
  added: number | null;
  removed: number | null;
}

function numeroDoDetalhe(detalhes: unknown, campo: 'added' | 'removed'): number | null {
  if (!detalhes || typeof detalhes !== 'object' || Array.isArray(detalhes)) return null;
  const valor = (detalhes as Record<string, unknown>)[campo];
  if (typeof valor === 'number' && Number.isFinite(valor)) return Math.trunc(valor);
  if (typeof valor === 'string') {
    const n = Number(valor);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  return null;
}

export function resumoUltimaVarredura(linha: ScanRunRow | null | undefined): ResumoUltimaVarredura {
  if (!linha) {
    return { executou: false, quando: null, status: null, added: null, removed: null };
  }
  return {
    executou: true,
    quando: linha.started_at ?? null,
    status: linha.status ?? null,
    added: numeroDoDetalhe(linha.details, 'added'),
    removed: numeroDoDetalhe(linha.details, 'removed'),
  };
}

export interface ResumoBaseline {
  total: number;
  porAprovador: { aprovador: string; total: number }[];
  aprovadoMaisRecente: string | null;
}

export function resumoBaseline(linhas: BaselineRow[]): ResumoBaseline {
  const mapa = new Map<string, number>();
  let maisRecente: string | null = null;

  for (const l of linhas) {
    const quem = l.approved_by?.trim() || 'sem registro';
    mapa.set(quem, (mapa.get(quem) ?? 0) + 1);
    if (l.approved_at && (maisRecente === null || l.approved_at > maisRecente)) {
      maisRecente = l.approved_at;
    }
  }

  return {
    total: linhas.length,
    porAprovador: [...mapa.entries()]
      .map(([aprovador, total]) => ({ aprovador, total }))
      .sort((a, b) => b.total - a.total || a.aprovador.localeCompare(b.aprovador)),
    aprovadoMaisRecente: maisRecente,
  };
}

/** Busca por nome, assinatura, aprovador ou justificativa. */
export function filtrarBaseline(linhas: BaselineRow[], busca: string): BaselineRow[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return linhas;
  return linhas.filter((l) =>
    [l.function_name, l.function_signature, l.approved_by, l.justification]
      .some((campo) => (campo ?? '').toLowerCase().includes(termo)),
  );
}


/**
 * Nota 0-100 de conformidade do inventario SECURITY DEFINER.
 *
 * Parte de 100 e desconta o peso de cada tipo de divergencia. Funcao que roda
 * ignorando a RLS sem estar no inventario pesa mais (6 pontos) do que aprovacao
 * orfa (2 pontos): a primeira e' superficie de ataque nova, a segunda e' apenas
 * inventario desatualizado. `null` quando a varredura nunca rodou — melhor nao
 * mostrar nota do que mostrar 100 sem ter medido.
 */
export function scoreConformidadeDrift(r: { added: number; removed: number } | null): number | null {
  if (!r) return null;
  const perda = Math.max(0, r.added) * 6 + Math.max(0, r.removed) * 2;
  return Math.max(0, Math.min(100, 100 - perda));
}
