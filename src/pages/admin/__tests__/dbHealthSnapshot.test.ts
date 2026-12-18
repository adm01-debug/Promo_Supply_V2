import { describe, it, expect } from 'vitest';
import {
  cronsComFalha,
  nivelCacheHit,
  nivelConexoes,
  nivelGeral,
  nivelIdleEmTransacao,
  nivelWraparound,
  percentualConexoes,
  type DbHealthSnapshot,
} from '../dbHealthSnapshot';

// get_db_health_snapshot() so tinha EXECUTE para service_role: o admin logado nao
// conseguia chama-la e ninguem via tamanho, conexoes, cache e risco de wraparound.
// Estes testes fixam os limiares que viram semaforo na tela.

type Db = NonNullable<DbHealthSnapshot['database']>;
const db = (p: Partial<Db> = {}): Db => ({
  name: 'postgres', size_pretty: '1 GB', size_bytes: 1e9, txid_age: 1e6, txid_pct_used: 0.05,
  connections_active: 2, connections_idle: 8, connections_idle_in_transaction: 0,
  max_connections: 100, cache_hit_ratio: 99.5, deadlocks: 0, rolled_back: 10, ...p,
});

describe('dbHealthSnapshot', () => {
  it('percentualConexoes soma ativas, ociosas e idle in transaction', () => {
    expect(percentualConexoes(db({ connections_active: 10, connections_idle: 20, connections_idle_in_transaction: 5, max_connections: 100 }))).toBe(35);
    expect(percentualConexoes(db({ max_connections: 0 }))).toBe(0);
  });

  it('limiares de conexao: 70% atencao, 85% critico', () => {
    expect(nivelConexoes(69.9)).toBe('ok');
    expect(nivelConexoes(70)).toBe('atencao');
    expect(nivelConexoes(85)).toBe('critico');
  });

  it('wraparound: 50% atencao, 75% critico, nulo nao alerta', () => {
    expect(nivelWraparound(null)).toBe('ok');
    expect(nivelWraparound(49)).toBe('ok');
    expect(nivelWraparound(50)).toBe('atencao');
    expect(nivelWraparound(75)).toBe('critico');
  });

  it('cache hit: <95 atencao, <90 critico, nulo nao alerta', () => {
    expect(nivelCacheHit(null)).toBe('ok');
    expect(nivelCacheHit(95)).toBe('ok');
    expect(nivelCacheHit(94.9)).toBe('atencao');
    expect(nivelCacheHit(89.9)).toBe('critico');
  });

  it('idle in transaction: 1 atencao, 5 critico', () => {
    expect(nivelIdleEmTransacao(0)).toBe('ok');
    expect(nivelIdleEmTransacao(1)).toBe('atencao');
    expect(nivelIdleEmTransacao(5)).toBe('critico');
  });

  it('nivelGeral assume o pior dos indicadores', () => {
    expect(nivelGeral(db())).toBe('ok');
    expect(nivelGeral(db({ cache_hit_ratio: 93 }))).toBe('atencao');
    expect(nivelGeral(db({ cache_hit_ratio: 93, txid_pct_used: 80 }))).toBe('critico');
  });

  it('cronsComFalha ignora inativos e os que terminaram com sucesso', () => {
    const jobs = [
      { jobname: 'a', schedule: '* * * * *', active: true, last_status: 'succeeded', last_run: null },
      { jobname: 'b', schedule: '* * * * *', active: true, last_status: 'failed', last_run: null },
      { jobname: 'c', schedule: '* * * * *', active: true, last_status: null, last_run: null },
      { jobname: 'd', schedule: '* * * * *', active: false, last_status: 'failed', last_run: null },
    ];
    expect(cronsComFalha(jobs).map((j) => j.jobname)).toEqual(['b', 'c']);
    expect(cronsComFalha(null)).toEqual([]);
  });
});
