/**
 * Bloqueio de fornecedor na qualificacao (`supplier_qualification_scores`).
 * O recalculo de nota (`calculate_supplier_qualification_score`) nao toca em
 * blocked_*, entao o bloqueio sobrevive a novos documentos.
 */
export const MOTIVO_BLOQUEIO_MIN = 5;
export const MOTIVO_BLOQUEIO_MAX = 500;

export interface BloqueioQualificacao {
  blocked_reason: string | null;
  blocked_at: string | null;
  blocked_by: string | null;
}

/** Motivo aparado, ou `null` se vazio/curto demais/longo demais. */
export const normalizarMotivoBloqueio = (motivo: string): string | null => {
  const limpo = motivo.trim();
  if (limpo.length < MOTIVO_BLOQUEIO_MIN || limpo.length > MOTIVO_BLOQUEIO_MAX) return null;
  return limpo;
};

/** Fornecedor bloqueado = tem data de bloqueio gravada (motivo e data nascem juntos). */
export const estaBloqueado = (score: Pick<BloqueioQualificacao, 'blocked_at'>): boolean =>
  !!score.blocked_at;

export const montarBloqueio = (
  motivo: string,
  userId: string,
  agora: Date = new Date(),
): BloqueioQualificacao => {
  const limpo = normalizarMotivoBloqueio(motivo);
  if (!limpo) throw new Error('Informe o motivo do bloqueio');
  return { blocked_reason: limpo, blocked_at: agora.toISOString(), blocked_by: userId };
};

export const DESBLOQUEIO: BloqueioQualificacao = {
  blocked_reason: null,
  blocked_at: null,
  blocked_by: null,
};
