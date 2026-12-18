/**
 * Regras puras do painel de rotinas automaticas (pg_cron).
 *
 * public.cron_heartbeats guarda o batimento de cada rotina (ultima execucao,
 * status, contagens) e so o service_role escreve; admin le. Quem julga atraso
 * NAO e' esta tela: e' public.cron_watchdog(), que compara o schedule real do
 * job com a ultima execucao e abre alerta em system_alerts com alert_type
 * 'cron_heartbeat.stale.<job>' ou 'cron_watchdog.stalled.<job>'. A tela so
 * casa os dois lados -- inventar aqui um limite de atraso daria numero
 * diferente do que o banco alerta.
 *
 * Medido em producao 06/12/2026: 9 batimentos, nenhum leitor em src/.
 */

export interface CronHeartbeatRow {
  job_name: string;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  run_count: number | string | null;
  success_count: number | string | null;
  error_count: number | string | null;
}

export interface CronAlertRow {
  alert_type: string | null;
  severity: string | null;
  created_at: string | null;
  resolved_at: string | null;
}

export type EstadoRotina = 'ok' | 'atencao' | 'alerta';

export interface RotinaResumo {
  job: string;
  ultimaExecucao: string | null;
  minutosAtras: number | null;
  status: string | null;
  execucoes: number;
  sucessos: number;
  erros: number;
  ultimoErro: string | null;
  /** O watchdog tem alerta de atraso ABERTO para este job. */
  alertaAberto: boolean;
  /** Quantos alertas de atraso o watchdog ja abriu para este job. */
  alertasAtraso: number;
  ultimoAlertaEm: string | null;
  estado: EstadoRotina;
}

const PREFIXOS_ATRASO = ['cron_heartbeat.stale.', 'cron_watchdog.stalled.'];

export function inteiro(valor: number | string | null | undefined): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? Math.trunc(valor) : 0;
  if (typeof valor === 'string') {
    const n = Number(valor);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
  return 0;
}

/** 'cron_heartbeat.stale.check-sla-alerts' -> 'check-sla-alerts'. */
export function jobDoAlerta(alertType: string | null | undefined): string | null {
  if (!alertType) return null;
  for (const p of PREFIXOS_ATRASO) {
    if (alertType.startsWith(p) && alertType.length > p.length) {
      return alertType.slice(p.length);
    }
  }
  return null;
}

export function minutosDesde(iso: string | null, agora: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.round((agora.getTime() - t) / 60000));
}

/**
 * Alerta aberto do watchdog e' o caso grave: o banco esta dizendo que a rotina
 * passou do prazo dela. Ultimo status diferente de 'success' tambem. Erro
 * contabilizado em execucao passada, com a ultima dando certo, e' atencao.
 */
export function estadoDaRotina(args: {
  alertaAberto: boolean;
  status: string | null;
  erros: number;
}): EstadoRotina {
  if (args.alertaAberto) return 'alerta';
  const st = (args.status ?? '').toLowerCase();
  if (st && st !== 'success') return 'alerta';
  if (!st) return 'atencao';
  if (args.erros > 0) return 'atencao';
  return 'ok';
}

const PESO: Record<EstadoRotina, number> = { alerta: 0, atencao: 1, ok: 2 };

export function resumoRotinas(
  heartbeats: CronHeartbeatRow[],
  alertas: CronAlertRow[],
  agora: Date = new Date(),
): RotinaResumo[] {
  const porJob = new Map<string, { abertos: number; total: number; ultimo: string | null }>();
  for (const a of alertas) {
    const job = jobDoAlerta(a.alert_type);
    if (!job) continue;
    const atual = porJob.get(job) ?? { abertos: 0, total: 0, ultimo: null };
    atual.total += 1;
    if (!a.resolved_at) atual.abertos += 1;
    if (a.created_at && (atual.ultimo === null || a.created_at > atual.ultimo)) {
      atual.ultimo = a.created_at;
    }
    porJob.set(job, atual);
  }

  return heartbeats
    .map((h) => {
      const alerta = porJob.get(h.job_name) ?? { abertos: 0, total: 0, ultimo: null };
      const erros = inteiro(h.error_count);
      const estado = estadoDaRotina({
        alertaAberto: alerta.abertos > 0,
        status: h.last_status ?? null,
        erros,
      });
      return {
        job: h.job_name,
        ultimaExecucao: h.last_run_at ?? null,
        minutosAtras: minutosDesde(h.last_run_at ?? null, agora),
        status: h.last_status ?? null,
        execucoes: inteiro(h.run_count),
        sucessos: inteiro(h.success_count),
        erros,
        ultimoErro: h.last_error ?? null,
        alertaAberto: alerta.abertos > 0,
        alertasAtraso: alerta.total,
        ultimoAlertaEm: alerta.ultimo,
        estado,
      };
    })
    .sort(
      (a, b) =>
        PESO[a.estado] - PESO[b.estado] ||
        (b.minutosAtras ?? Number.MAX_SAFE_INTEGER) - (a.minutosAtras ?? Number.MAX_SAFE_INTEGER) ||
        a.job.localeCompare(b.job),
    );
}

export interface ContagemEstados {
  total: number;
  alerta: number;
  atencao: number;
  ok: number;
  /** Rotina que esta ha mais tempo sem rodar, entre as que ja rodaram. */
  maisAntiga: RotinaResumo | null;
}

export function contagemEstados(rotinas: RotinaResumo[]): ContagemEstados {
  let alerta = 0;
  let atencao = 0;
  let ok = 0;
  let maisAntiga: RotinaResumo | null = null;
  for (const r of rotinas) {
    if (r.estado === 'alerta') alerta += 1;
    else if (r.estado === 'atencao') atencao += 1;
    else ok += 1;
    if (r.minutosAtras !== null && (maisAntiga === null || r.minutosAtras > (maisAntiga.minutosAtras ?? -1))) {
      maisAntiga = r;
    }
  }
  return { total: rotinas.length, alerta, atencao, ok, maisAntiga };
}

/** Busca por nome da rotina, status ou texto do ultimo erro. */
export function filtrarRotinas(rotinas: RotinaResumo[], busca: string): RotinaResumo[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return rotinas;
  return rotinas.filter((r) =>
    [r.job, r.status, r.ultimoErro].some((c) => (c ?? '').toLowerCase().includes(termo)),
  );
}

/** "3 min", "2 h", "5 d" — para a coluna de idade. */
export function idadeCurta(minutos: number | null): string {
  if (minutos === null) return '—';
  if (minutos < 60) return `${minutos} min`;
  if (minutos < 60 * 24) return `${Math.floor(minutos / 60)} h`;
  return `${Math.floor(minutos / (60 * 24))} d`;
}
