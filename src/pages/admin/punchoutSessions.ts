/**
 * Regras puras do painel "Sessões PunchOut" (leitura de public.punchout_sessions).
 *
 * O CHECK da tabela aceita 4 status: opened, completed, cancelled, error
 * (punchout_sessions_status_check). O painel só rotula; não infere estado.
 */
export type SessaoPunchOutRow = {
  id: string;
  status: string;
  created_at: string;
  closed_at: string | null;
  created_solicitacao_id: string | null;
};

export type SeveridadeSessao = 'ok' | 'falha' | 'aberta' | 'neutra';

const ROTULOS: Record<string, string> = {
  opened: 'Aberta',
  completed: 'Concluída',
  cancelled: 'Cancelada',
  error: 'Erro',
};

/** Status fora do CHECK aparece como veio (nunca vira "Concluída" por engano). */
export const rotuloSessao = (status: string | null | undefined): string =>
  (status && ROTULOS[status]) || status || 'desconhecido';

export const severidadeSessao = (status: string | null | undefined): SeveridadeSessao => {
  if (status === 'completed') return 'ok';
  if (status === 'error') return 'falha';
  if (status === 'opened') return 'aberta';
  return 'neutra';
};

export type ResumoSessoes = {
  total: number;
  abertas: number;
  concluidas: number;
  canceladas: number;
  erros: number;
  comSolicitacao: number;
};

export const resumirSessoes = (rows: readonly SessaoPunchOutRow[]): ResumoSessoes => {
  const resumo: ResumoSessoes = {
    total: rows.length, abertas: 0, concluidas: 0, canceladas: 0, erros: 0, comSolicitacao: 0,
  };
  for (const r of rows) {
    if (r.status === 'opened') resumo.abertas += 1;
    else if (r.status === 'completed') resumo.concluidas += 1;
    else if (r.status === 'cancelled') resumo.canceladas += 1;
    else if (r.status === 'error') resumo.erros += 1;
    if (r.created_solicitacao_id) resumo.comSolicitacao += 1;
  }
  return resumo;
};

/**
 * O XML bruto pode trazer o segredo compartilhado do fornecedor (credencial
 * `domain="SharedSecret"` ou nó `<SharedSecret>`). Na tela ele nunca aparece.
 */
export const mascararSegredoXml = (xml: string | null | undefined): string => {
  if (!xml) return '';
  return xml
    .replace(/(<SharedSecret[^>]*>)[\s\S]*?(<\/SharedSecret>)/gi, '$1***$2')
    .replace(
      /(<Credential[^>]*domain=["']SharedSecret["'][^>]*>[\s\S]*?<Identity[^>]*>)[\s\S]*?(<\/Identity>)/gi,
      '$1***$2',
    );
};
