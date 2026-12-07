// Leitura do jsonb de public.get_db_health_snapshot(). O banco devolve numeros
// crus; aqui ficam os limiares que viram semaforo na tela.

export type Nivel = 'ok' | 'atencao' | 'critico';

export interface DbHealthSnapshot {
  generated_at: string;
  alerts_24h: {
    total: number;
    active: number;
    resolved: number;
    by_severity: Record<string, number> | null;
    by_type: Record<string, number> | null;
  } | null;
  critical_open: Array<{ id: string; alert_type: string; severity: string; title: string | null; created_at: string }> | null;
  monitoring_jobs: Array<{ jobname: string; schedule: string; active: boolean; last_status: string | null; last_run: string | null }> | null;
  recent_scans: Array<{ id: string; scan_type: string; status: string; started_at: string; finished_at: string | null; findings_count: number | null }> | null;
  database: {
    name: string;
    size_pretty: string;
    size_bytes: number;
    txid_age: number;
    txid_pct_used: number | null;
    connections_active: number;
    connections_idle: number;
    connections_idle_in_transaction: number;
    max_connections: number;
    cache_hit_ratio: number | null;
    deadlocks: number;
    rolled_back: number;
  } | null;
}

const pior = (a: Nivel, b: Nivel): Nivel =>
  a === 'critico' || b === 'critico' ? 'critico' : a === 'atencao' || b === 'atencao' ? 'atencao' : 'ok';

/** % das conexoes em uso (ativas + ociosas + idle in transaction) sobre max_connections. */
export const percentualConexoes = (d: NonNullable<DbHealthSnapshot['database']>): number => {
  if (!d.max_connections) return 0;
  const usadas = d.connections_active + d.connections_idle + d.connections_idle_in_transaction;
  return Math.round((usadas / d.max_connections) * 1000) / 10;
};

export const nivelConexoes = (pct: number): Nivel => (pct >= 85 ? 'critico' : pct >= 70 ? 'atencao' : 'ok');

/** Wraparound de transacao: 100% e parada total do banco para escrita. */
export const nivelWraparound = (pct: number | null): Nivel =>
  pct == null ? 'ok' : pct >= 75 ? 'critico' : pct >= 50 ? 'atencao' : 'ok';

/** Cache hit baixo = banco lendo do disco. Nulo (banco sem leitura ainda) nao alerta. */
export const nivelCacheHit = (ratio: number | null): Nivel =>
  ratio == null ? 'ok' : ratio < 90 ? 'critico' : ratio < 95 ? 'atencao' : 'ok';

/** Sessao presa em transacao aberta segura lock e impede vacuum. */
export const nivelIdleEmTransacao = (n: number): Nivel => (n >= 5 ? 'critico' : n >= 1 ? 'atencao' : 'ok');

export const nivelGeral = (d: NonNullable<DbHealthSnapshot['database']>): Nivel =>
  [
    nivelConexoes(percentualConexoes(d)),
    nivelWraparound(d.txid_pct_used),
    nivelCacheHit(d.cache_hit_ratio),
    nivelIdleEmTransacao(d.connections_idle_in_transaction),
  ].reduce(pior, 'ok' as Nivel);

/** Cron de monitoramento cuja ultima execucao nao foi 'succeeded' (ou nunca rodou) e esta ativo. */
export const cronsComFalha = (jobs: DbHealthSnapshot['monitoring_jobs']) =>
  (jobs ?? []).filter((j) => j.active && j.last_status !== 'succeeded');
