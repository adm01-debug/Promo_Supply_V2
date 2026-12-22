/**
 * Regras puras do calendario de rotacao de segredos.
 *
 * public.secret_rotation_schedule guarda NOME, responsavel, periodicidade e
 * data da ultima rotacao de cada credencial -- nunca o valor do segredo.
 * public.check_secret_rotation_due() le essa tabela e cria notificacao para o
 * responsavel nas faixas vencido / 1 dia / 7 dias / 30 dias, e grava a
 * execucao em health_scan_runs.
 *
 * Medido em producao 06/12/2026: a tabela esta VAZIA, nao havia nenhuma tela
 * para cadastrar segredo e nao existe cron chamando a funcao -- ou seja, o
 * aviso automatico nunca disparou.
 *
 * O gatilho trg_secret_rotation_maintain recalcula next_due_at como
 * last_rotated_at + rotation_days em todo INSERT/UPDATE, por isso a tela
 * NUNCA envia next_due_at: so mostra a previa.
 */

export interface SecretRotationRow {
  id: string;
  secret_name: string;
  description: string | null;
  owner_user_id: string | null;
  rotation_days: number | string | null;
  last_rotated_at: string | null;
  next_due_at: string | null;
  last_notified_at: string | null;
  last_notified_bucket: string | null;
  notes: string | null;
}

/** As quatro faixas de check_secret_rotation_due(), mais os casos que ela ignora. */
export type BucketVencimento = 'vencido' | 'vence_1d' | 'vence_7d' | 'vence_30d' | 'ok' | 'sem_prazo';

export const DIAS_ROTACAO_PADRAO = 90;

/**
 * Faixa que o banco aceita. secret_rotation_schedule tem
 * CHECK (rotation_days >= 7 AND rotation_days <= 730): fora disso o INSERT
 * falha com erro cru do Postgres, por isso a tela barra antes de gravar.
 */
export const DIAS_ROTACAO_MINIMO = 7;
export const DIAS_ROTACAO_MAXIMO = 730;

export function inteiro(valor: number | string | null | undefined): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? Math.trunc(valor) : null;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  return null;
}

/** Dias inteiros até o vencimento; negativo quando já passou. */
export function diasAteVencer(nextDueAt: string | null, agora: Date): number | null {
  if (!nextDueAt) return null;
  const t = Date.parse(nextDueAt);
  if (!Number.isFinite(t)) return null;
  return Math.floor((t - agora.getTime()) / 86400000);
}

export function bucketDoVencimento(nextDueAt: string | null, agora: Date): BucketVencimento {
  const dias = diasAteVencer(nextDueAt, agora);
  if (dias === null) return 'sem_prazo';
  if (dias <= 0) return 'vencido';
  if (dias <= 1) return 'vence_1d';
  if (dias <= 7) return 'vence_7d';
  if (dias <= 30) return 'vence_30d';
  return 'ok';
}

export const ROTULO_BUCKET: Record<BucketVencimento, string> = {
  vencido: 'vencido',
  vence_1d: 'vence amanhã',
  vence_7d: 'vence em 7 dias',
  vence_30d: 'vence em 30 dias',
  ok: 'em dia',
  sem_prazo: 'sem data de rotação',
};

/** Mesma conta do gatilho do banco, só para mostrar a prévia no formulário. */
export function proximoVencimento(
  lastRotatedAt: string | null,
  rotationDays: number | string | null,
): string | null {
  if (!lastRotatedAt) return null;
  const base = Date.parse(lastRotatedAt);
  const dias = inteiro(rotationDays);
  if (!Number.isFinite(base) || dias === null) return null;
  return new Date(base + dias * 86400000).toISOString();
}

export interface FormularioSegredo {
  secret_name: string;
  description: string;
  owner_user_id: string;
  rotation_days: string;
  last_rotated_at: string;
  notes: string;
}

export const FORMULARIO_VAZIO: FormularioSegredo = {
  secret_name: '',
  description: '',
  owner_user_id: '',
  rotation_days: String(DIAS_ROTACAO_PADRAO),
  last_rotated_at: '',
  notes: '',
};

/**
 * Erros que impedem gravar. `last_rotated_at` e `rotation_days` sao
 * obrigatorios porque o gatilho deriva next_due_at deles: sem os dois o
 * segredo entra sem prazo e a funcao de aviso nunca o alcanca.
 * A periodicidade usa a mesma faixa do CHECK do banco (7 a 730 dias).
 */
export function validarSegredo(f: FormularioSegredo, agora: Date = new Date()): string[] {
  const erros: string[] = [];
  if (!f.secret_name.trim()) erros.push('Informe o nome do segredo.');
  const dias = inteiro(f.rotation_days);
  if (dias === null || dias < DIAS_ROTACAO_MINIMO) {
    erros.push(`A periodicidade deve ser de pelo menos ${DIAS_ROTACAO_MINIMO} dias.`);
  } else if (dias > DIAS_ROTACAO_MAXIMO) {
    erros.push(`A periodicidade não pode passar de ${DIAS_ROTACAO_MAXIMO} dias.`);
  }
  if (!f.last_rotated_at.trim()) {
    erros.push('Informe a data da última rotação — é dela que sai o próximo vencimento.');
  } else {
    const t = Date.parse(f.last_rotated_at);
    if (!Number.isFinite(t)) erros.push('Data da última rotação inválida.');
    else if (t > agora.getTime()) erros.push('A data da última rotação não pode ser no futuro.');
  }
  return erros;
}

/** Avisos que nao impedem gravar, mas mudam o que o sistema faz. */
export function avisosSegredo(f: FormularioSegredo): string[] {
  const avisos: string[] = [];
  if (!f.owner_user_id.trim()) {
    avisos.push('Sem responsável, o sistema não tem a quem notificar quando a rotação vencer.');
  }
  return avisos;
}

export interface ResumoSegredos {
  total: number
  vencidos: number;
  vencendo30d: number;
  semResponsavel: number;
  semPrazo: number;
}

export function resumoSegredos(linhas: SecretRotationRow[], agora: Date = new Date()): ResumoSegredos {
  let vencidos = 0;
  let vencendo30d = 0;
  let semResponsavel = 0;
  let semPrazo = 0;
  for (const l of linhas) {
    const b = bucketDoVencimento(l.next_due_at, agora);
    if (b === 'vencido') vencidos += 1;
    else if (b === 'vence_1d' || b === 'vence_7d' || b === 'vence_30d') vencendo30d += 1;
    else if (b === 'sem_prazo') semPrazo += 1;
    if (!l.owner_user_id) semResponsavel += 1;
  }
  return { total: linhas.length, vencidos, vencendo30d, semResponsavel, semPrazo };
}

const PESO: Record<BucketVencimento, number> = {
  vencido: 0,
  vence_1d: 1,
  vence_7d: 2,
  vence_30d: 3,
  sem_prazo: 4,
  ok: 5,
};

/** Pior primeiro; dentro da faixa, o que vence antes. */
export function ordenarSegredos(linhas: SecretRotationRow[], agora: Date = new Date()): SecretRotationRow[] {
  return [...linhas].sort((a, b) => {
    const pa = PESO[bucketDoVencimento(a.next_due_at, agora)];
    const pb = PESO[bucketDoVencimento(b.next_due_at, agora)];
    if (pa !== pb) return pa - pb;
    const da = a.next_due_at ?? '';
    const db = b.next_due_at ?? '';
    if (da !== db) return da.localeCompare(db);
    return a.secret_name.localeCompare(b.secret_name);
  });
}

export function filtrarSegredos(linhas: SecretRotationRow[], busca: string): SecretRotationRow[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return linhas;
  return linhas.filter((l) =>
    [l.secret_name, l.description, l.notes].some((c) => (c ?? '').toLowerCase().includes(termo)),
  );
}

/** Ultima execucao de check_secret_rotation_due registrada em health_scan_runs. */
export interface ExecucaoAviso {
  started_at: string | null;
  results: unknown;
}

export function notificadosNaUltimaChecagem(linha: ExecucaoAviso | null | undefined): number | null {
  if (!linha || !linha.results || typeof linha.results !== 'object' || Array.isArray(linha.results)) {
    return null;
  }
  const valor = (linha.results as Record<string, unknown>).notified;
  const n = inteiro(valor as number | string | null);
  return n;
}
