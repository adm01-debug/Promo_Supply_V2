/**
 * Regras puras da tela "Historico de provisionamento SCIM".
 *
 * public.scim_provisioning_log recebe uma linha por POST/PATCH/DELETE que o IdP
 * manda na edge scim-v2 (operation, target_email, status, error_message,
 * payload). A tela so le: admin do grupo ve (policy scim_provisioning_log_select_grupo).
 */

export interface ScimLogRow {
  id: string;
  operation: string;
  target_email: string | null;
  status: string;
  error_message: string | null;
  payload: unknown;
  created_at: string;
}

export interface ScimLogFiltros {
  /** yyyy-mm-dd (valor de <input type="date">), data local. */
  de: string;
  ate: string;
  operacao: string;
  status: string;
}

export const FILTRO_TODOS = 'todos';

export const FILTROS_VAZIOS: ScimLogFiltros = {
  de: '',
  ate: '',
  operacao: FILTRO_TODOS,
  status: FILTRO_TODOS,
};

/** Operacoes que a edge scim-v2 grava. Valor desconhecido aparece cru. */
export const OPERACOES: ReadonlyArray<{ valor: string; rotulo: string }> = [
  { valor: 'create', rotulo: 'Criação de usuário' },
  { valor: 'update', rotulo: 'Atualização de usuário' },
  { valor: 'deactivate', rotulo: 'Desativação de usuário' },
  { valor: 'activate', rotulo: 'Reativação de usuário' },
  { valor: 'delete', rotulo: 'Exclusão de usuário' },
];

export const STATUS_LOG: ReadonlyArray<{ valor: string; rotulo: string }> = [
  { valor: 'success', rotulo: 'Sucesso' },
  { valor: 'error', rotulo: 'Erro' },
];

export const rotuloOperacao = (operacao: string | null | undefined): string =>
  OPERACOES.find((o) => o.valor === operacao)?.rotulo ?? (operacao || 'desconhecida');

export const rotuloStatus = (status: string | null | undefined): string =>
  STATUS_LOG.find((s) => s.valor === status)?.rotulo ?? (status || 'desconhecido');

/** Operacao que apaga ou bloqueia acesso: merece destaque na tela. */
export const operacaoDestrutiva = (operacao: string | null | undefined): boolean =>
  operacao === 'delete' || operacao === 'deactivate';

const partesData = (dia: string): [number, number, number] | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
};

/**
 * Converte o intervalo de datas locais do filtro em limites ISO (UTC) para a
 * consulta: `de` vale desde 00:00:00.000 e `ate` ate 23:59:59.999 do dia local.
 */
export const limitesDoIntervalo = (
  de: string,
  ate: string,
): { desde: string | null; ateIso: string | null } => {
  const d = partesData(de);
  const a = partesData(ate);
  return {
    desde: d ? new Date(d[0], d[1], d[2], 0, 0, 0, 0).toISOString() : null,
    ateIso: a ? new Date(a[0], a[1], a[2], 23, 59, 59, 999).toISOString() : null,
  };
};

/** Intervalo invertido (de depois de ate) nao devolve nada: avise em vez de listar vazio. */
export const intervaloInvertido = (de: string, ate: string): boolean => {
  const { desde, ateIso } = limitesDoIntervalo(de, ate);
  return desde !== null && ateIso !== null && desde > ateIso;
};

export interface ResumoScimLog {
  total: number;
  sucesso: number;
  erro: number;
  destrutivas: number;
}

export const resumoScimLog = (linhas: readonly ScimLogRow[]): ResumoScimLog => ({
  total: linhas.length,
  sucesso: linhas.filter((l) => l.status === 'success').length,
  erro: linhas.filter((l) => l.status === 'error').length,
  destrutivas: linhas.filter((l) => l.status === 'success' && operacaoDestrutiva(l.operation)).length,
});
