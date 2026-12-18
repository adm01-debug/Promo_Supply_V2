import { describe, it, expect } from 'vitest';
import { getRunbook } from '../alertRunbooks';

// ─── alertRunbooks ────────────────────────────────────────────────────────────

const KNOWN_ALERT_TYPES = [
  'xid_wraparound_warning',
  'replication_lag_critical',
  'deadlock_detected',
  'sequence_overflow_warning',
  'unused_indexes_detected',
  'fk_without_index',
  'long_running_transaction',
  'slack_webhook_down',
] as const;

describe('getRunbook', () => {
  it('returns generic runbook for null', () => {
    const result = getRunbook(null);
    expect(result.title).toBe('Runbook genérico');
  });

  it('returns generic runbook for undefined', () => {
    const result = getRunbook(undefined);
    expect(result.title).toBe('Runbook genérico');
  });

  it('returns generic runbook for empty string', () => {
    const result = getRunbook('');
    expect(result.title).toBe('Runbook genérico');
  });

  it('returns generic runbook for unknown alert type', () => {
    const result = getRunbook('totally_unknown_alert');
    expect(result.title).toBe('Runbook genérico');
  });

  it('returns dedicated runbook for xid_wraparound_warning', () => {
    const result = getRunbook('xid_wraparound_warning');
    expect(result.title).toBe('Aviso de XID Wraparound');
  });

  it('returns dedicated runbook for replication_lag_critical', () => {
    const result = getRunbook('replication_lag_critical');
    expect(result.title).toBe('Lag de replicação crítico');
  });

  it('returns dedicated runbook for deadlock_detected', () => {
    const result = getRunbook('deadlock_detected');
    expect(result.title).toBe('Deadlock detectado');
  });

  it('returns dedicated runbook for sequence_overflow_warning', () => {
    const result = getRunbook('sequence_overflow_warning');
    expect(result.title).toBe('Sequence próxima do overflow');
  });

  it('returns dedicated runbook for unused_indexes_detected', () => {
    const result = getRunbook('unused_indexes_detected');
    expect(result.title).toBe('Índices sem uso');
  });

  it('returns dedicated runbook for fk_without_index', () => {
    const result = getRunbook('fk_without_index');
    expect(result.title).toBe('FK sem índice de suporte');
  });

  it('returns dedicated runbook for long_running_transaction', () => {
    const result = getRunbook('long_running_transaction');
    expect(result.title).toBe('Transação de longa duração');
  });

  it('returns dedicated runbook for slack_webhook_down', () => {
    const result = getRunbook('slack_webhook_down');
    expect(result.title).toBe('Watchdog Slack falhando');
  });

  it('every known runbook has a non-empty symptom', () => {
    KNOWN_ALERT_TYPES.forEach(alertType => {
      expect(getRunbook(alertType).symptom.length).toBeGreaterThan(0);
    });
  });

  it('every known runbook has a non-empty impact', () => {
    KNOWN_ALERT_TYPES.forEach(alertType => {
      expect(getRunbook(alertType).impact.length).toBeGreaterThan(0);
    });
  });

  it('every known runbook has at least 2 steps', () => {
    KNOWN_ALERT_TYPES.forEach(alertType => {
      expect(getRunbook(alertType).steps.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('every step is a non-empty string', () => {
    KNOWN_ALERT_TYPES.forEach(alertType => {
      getRunbook(alertType).steps.forEach(step => {
        expect(typeof step).toBe('string');
        expect(step.length).toBeGreaterThan(0);
      });
    });
  });

  it('generic runbook has 4 steps', () => {
    expect(getRunbook(null).steps).toHaveLength(4);
  });

  it('generic runbook has symptom and impact', () => {
    const generic = getRunbook(null);
    expect(typeof generic.symptom).toBe('string');
    expect(typeof generic.impact).toBe('string');
  });
});

// Os 10 alert_type que o banco realmente gera (medido em producao 06/12/2026):
// 6 familias, duas delas com o nome do job no final do tipo.
const TIPOS_REAIS_EM_PRODUCAO = [
  'SYSTEM_ERROR',
  'xbz_sync_stalled',
  'stale_alerts',
  'migrate-helper',
  'cron_heartbeat.stale.check-expiry-alerts',
  'cron_heartbeat.stale.check-cotacao-followup',
  'cron_watchdog.stalled.weekly-summary-report-job',
  'cron_watchdog.stalled.cotacao-followup-check',
  'cron_watchdog.stalled.weekly-procurement-report',
  'cron_watchdog.stalled.cron-watchdog-15min',
] as const;

describe('getRunbook nos alertas que o banco gera', () => {
  it('nenhum tipo real cai no runbook genérico', () => {
    TIPOS_REAIS_EM_PRODUCAO.forEach(tipo => {
      expect(getRunbook(tipo).title).not.toBe('Runbook genérico');
    });
  });

  it('todo tipo real tem sintoma, impacto e pelo menos 3 passos', () => {
    TIPOS_REAIS_EM_PRODUCAO.forEach(tipo => {
      const r = getRunbook(tipo);
      expect(r.symptom.length).toBeGreaterThan(0);
      expect(r.impact.length).toBeGreaterThan(0);
      expect(r.steps.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('resolve a familia de batimento pelo prefixo, qualquer que seja o job', () => {
    expect(getRunbook('cron_heartbeat.stale.check-expiry-alerts').title).toBe(
      'Batimento de rotina atrasado (cron_heartbeat)',
    );
    expect(getRunbook('cron_heartbeat.stale.job-que-ainda-nao-existe').title).toBe(
      'Batimento de rotina atrasado (cron_heartbeat)',
    );
  });

  it('resolve a familia de rotina parada pelo prefixo, qualquer que seja o job', () => {
    expect(getRunbook('cron_watchdog.stalled.cron-watchdog-15min').title).toBe(
      'Rotina sem execucao dentro do SLA (cron_watchdog)',
    );
    expect(getRunbook('cron_watchdog.stalled.job-novo').title).toBe(
      'Rotina sem execucao dentro do SLA (cron_watchdog)',
    );
  });

  it('nao confunde as duas familias de cron', () => {
    expect(getRunbook('cron_heartbeat.stale.x').title).not.toBe(
      getRunbook('cron_watchdog.stalled.x').title,
    );
  });

  it('prefixo parecido mas sem o ponto final nao casa', () => {
    expect(getRunbook('cron_heartbeat').title).toBe('Runbook genérico');
    expect(getRunbook('cron_watchdog').title).toBe('Runbook genérico');
  });

  it('os 8 runbooks antigos continuam resolvendo por chave exata', () => {
    KNOWN_ALERT_TYPES.forEach(tipo => {
      expect(getRunbook(tipo).title).not.toBe('Runbook genérico');
    });
  });
});

// Os alert_type que os 20 scanners de public.run_all_health_scans() geram, mais
// os do cobrador de SLA (cron proprio scan-runs-sla-hourly),
// extraidos do corpo vivo das funcoes em producao (06/12/2026). O cron horario
// run-all-health-scans-hourly (job 126) passou a dispara-los.
const TIPOS_DOS_SCANNERS = [
  'autovacuum_starvation',
  'deadlock_spike',
  'replication_conflict_spike',
  'replication_slot',
  'invalid_index',
  'duplicate_index',
  'lock_wait',
  'long_running_txn',
  'sequence_exhaustion',
  'toast_bloat',
  'unindexed_fk',
  'unused_index',
  'xid_wraparound',
  'xid_wraparound_db',
  'schema_hygiene_updated_at',
  'stale_alerts',
  'health_scan_failure',
  'temp_file_spill',
  'idle_in_transaction',
  'scan_sla_late',
  'scan_sla_critical',
  'slow_query_hotspot',
  'db_connection_saturation',
  'low_cache_hit_ratio',
  'fk_missing_cascade',
  'db_missing_pk_or_replica_identity',
] as const;

describe('getRunbook nos alertas dos scanners de saude', () => {
  it('nenhum tipo de scanner cai no runbook genérico', () => {
    TIPOS_DOS_SCANNERS.forEach(tipo => {
      expect(getRunbook(tipo).title).not.toBe('Runbook genérico');
    });
  });

  // Dois passos e o minimo: o runbook antigo de FK sem indice tem exatamente 2.
  it('todo tipo de scanner tem sintoma, impacto e pelo menos 2 passos', () => {
    TIPOS_DOS_SCANNERS.forEach(tipo => {
      const r = getRunbook(tipo);
      expect(r.symptom.length).toBeGreaterThan(0);
      expect(r.impact.length).toBeGreaterThan(0);
      expect(r.steps.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('apelido reaproveita o runbook antigo em vez de duplicar texto', () => {
    expect(getRunbook('xid_wraparound')).toBe(getRunbook('xid_wraparound_warning'));
    expect(getRunbook('xid_wraparound_db')).toBe(getRunbook('xid_wraparound_warning'));
    expect(getRunbook('sequence_exhaustion')).toBe(getRunbook('sequence_overflow_warning'));
    expect(getRunbook('unused_index')).toBe(getRunbook('unused_indexes_detected'));
    expect(getRunbook('unindexed_fk')).toBe(getRunbook('fk_without_index'));
    expect(getRunbook('long_running_txn')).toBe(getRunbook('long_running_transaction'));
    expect(getRunbook('deadlock_spike')).toBe(getRunbook('deadlock_detected'));
  });

  it('o passo de FK sem indice cita a funcao que existe de verdade', () => {
    const passos = getRunbook('unindexed_fk').steps.join(' ');
    expect(passos).toContain('scan_unindexed_foreign_keys');
    expect(passos).not.toContain('scan_missing_fk_indexes');
  });

  it('slot de replicacao e lag de replica nao compartilham runbook', () => {
    expect(getRunbook('replication_slot').title).not.toBe(getRunbook('replication_lag_critical').title);
  });

  it('tipo desconhecido continua caindo no genérico', () => {
    expect(getRunbook('scanner_que_nao_existe').title).toBe('Runbook genérico');
  });
});

// As duas rotinas de seguranca que existiam no banco e nunca tinham cron
// (medido em producao 06/12/2026). Só o drift escreve em system_alerts; o aviso
// de rotacao de segredo escreve em notifications, que nao usa runbook.
describe('getRunbook no alerta de drift de SECURITY DEFINER', () => {
  it('tem runbook proprio, nao o genérico', () => {
    const r = getRunbook('security_definer_drift');
    expect(r.title).not.toBe('Runbook genérico');
    expect(r.symptom.length).toBeGreaterThan(0);
    expect(r.impact.length).toBeGreaterThan(0);
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
  });

  it('os passos citam o baseline e a funcao que gera o alerta', () => {
    const passos = getRunbook('security_definer_drift').steps.join(' ');
    expect(passos).toContain('security_definer_baseline');
    expect(passos).toContain('scan_security_definer_drift');
  });

  it('o sintoma diz de onde vem o alerta e como ele se repete', () => {
    const sintoma = getRunbook('security_definer_drift').symptom;
    expect(sintoma).toContain('security-definer-drift-daily');
    expect(sintoma).toContain('metadata.added');
  });
});

// Triagem do fabricante: a RPC registrar_triagem_ok abre tres alert_type novos e
// nenhum deles tinha runbook. Sem runbook, Compras recebe "investigacao manual" e
// nao sabe que fechar o alerta nao libera parcela nenhuma no Financeiro.
describe('getRunbook nos alertas da triagem.ok do Estoki', () => {
  it.each(['triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade'])(
    '%s tem runbook proprio, nao o generico',
    (tipo) => {
      const r = getRunbook(tipo);
      expect(r.title).not.toBe(getRunbook(null).title);
      expect(r.steps.length).toBeGreaterThanOrEqual(3);
    },
  );

  it('o runbook cita a RPC e a regra do saldo', () => {
    const texto = [
      getRunbook('triagem_parcial').symptom,
      getRunbook('triagem_parcial').impact,
      ...getRunbook('triagem_parcial').steps,
    ].join(' ');
    expect(texto).toContain('registrar_triagem_ok');
    expect(texto).toContain('RN-21');
  });
});