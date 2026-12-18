import { describe, it, expect } from 'vitest';
import {
  contagemEstados,
  estadoDaRotina,
  filtrarRotinas,
  idadeCurta,
  inteiro,
  jobDoAlerta,
  minutosDesde,
  resumoRotinas,
  type CronAlertRow,
  type CronHeartbeatRow,
} from '../cronHeartbeats';

const AGORA = new Date('2026-12-06T04:30:00.000Z');

// Formato real de public.cron_heartbeats (producao, 06/12/2026): run_count,
// success_count e error_count sao bigint e chegam como string pelo PostgREST.
const hb = (over: Partial<CronHeartbeatRow>): CronHeartbeatRow => ({
  job_name: 'alert-dispatcher',
  last_run_at: '2026-12-06T04:29:00.000Z',
  last_status: 'success',
  last_error: null,
  run_count: '20768',
  success_count: '20768',
  error_count: '0',
  ...over,
});

describe('inteiro', () => {
  it('aceita bigint vindo como string', () => {
    expect(inteiro('20768')).toBe(20768);
    expect(inteiro(3)).toBe(3);
    expect(inteiro('x')).toBe(0);
    expect(inteiro(null)).toBe(0);
  });
});

describe('jobDoAlerta', () => {
  it('extrai o job dos dois prefixos que o banco usa', () => {
    expect(jobDoAlerta('cron_heartbeat.stale.check-sla-alerts')).toBe('check-sla-alerts');
    expect(jobDoAlerta('cron_watchdog.stalled.weekly-summary-report-job')).toBe(
      'weekly-summary-report-job',
    );
  });

  it('ignora alerta de outro assunto e prefixo sem nome', () => {
    expect(jobDoAlerta('rls_drift')).toBeNull();
    expect(jobDoAlerta('cron_heartbeat.stale.')).toBeNull();
    expect(jobDoAlerta(null)).toBeNull();
  });
});

describe('minutosDesde', () => {
  it('conta minutos e nao devolve negativo', () => {
    expect(minutosDesde('2026-12-06T04:00:00.000Z', AGORA)).toBe(30);
    expect(minutosDesde('2026-12-06T05:00:00.000Z', AGORA)).toBe(0);
  });

  it('data ausente ou invalida nao vira zero', () => {
    expect(minutosDesde(null, AGORA)).toBeNull();
    expect(minutosDesde('nao-e-data', AGORA)).toBeNull();
  });
});

describe('estadoDaRotina', () => {
  it('alerta aberto do watchdog manda', () => {
    expect(estadoDaRotina({ alertaAberto: true, status: 'success', erros: 0 })).toBe('alerta');
  });

  it('ultimo status diferente de success e alerta', () => {
    expect(estadoDaRotina({ alertaAberto: false, status: 'failed', erros: 1 })).toBe('alerta');
  });

  it('erro em execucao passada com a ultima ok e atencao', () => {
    expect(estadoDaRotina({ alertaAberto: false, status: 'success', erros: 2 })).toBe('atencao');
  });

  it('sem status registrado nao passa por ok', () => {
    expect(estadoDaRotina({ alertaAberto: false, status: null, erros: 0 })).toBe('atencao');
  });

  it('rotina limpa fica ok', () => {
    expect(estadoDaRotina({ alertaAberto: false, status: 'success', erros: 0 })).toBe('ok');
  });
});

describe('resumoRotinas', () => {
  const alertas: CronAlertRow[] = [
    {
      alert_type: 'cron_heartbeat.stale.check-expiry-alerts',
      severity: 'HIGH',
      created_at: '2026-12-05T10:00:00.000Z',
      resolved_at: '2026-12-05T10:30:00.000Z',
    },
    {
      alert_type: 'cron_heartbeat.stale.check-expiry-alerts',
      severity: 'HIGH',
      created_at: '2026-12-04T10:00:00.000Z',
      resolved_at: '2026-12-04T11:00:00.000Z',
    },
    {
      alert_type: 'cron_watchdog.stalled.maintain-partitions',
      severity: 'HIGH',
      created_at: '2026-12-06T00:00:00.000Z',
      resolved_at: null,
    },
  ];

  it('casa alerta do watchdog com o batimento do mesmo job', () => {
    const r = resumoRotinas(
      [hb({ job_name: 'maintain-partitions', last_status: 'success', error_count: '2' })],
      alertas,
      AGORA,
    );
    expect(r[0].alertaAberto).toBe(true);
    expect(r[0].alertasAtraso).toBe(1);
    expect(r[0].ultimoAlertaEm).toBe('2026-12-06T00:00:00.000Z');
    expect(r[0].estado).toBe('alerta');
  });

  it('alerta ja resolvido conta no historico sem acender a rotina', () => {
    const r = resumoRotinas([hb({ job_name: 'check-expiry-alerts' })], alertas, AGORA);
    expect(r[0].alertaAberto).toBe(false);
    expect(r[0].alertasAtraso).toBe(2);
    expect(r[0].estado).toBe('ok');
  });

  it('alerta de job que nao tem batimento nao cria linha fantasma', () => {
    const r = resumoRotinas([hb({ job_name: 'alert-dispatcher' })], alertas, AGORA);
    expect(r).toHaveLength(1);
    expect(r[0].job).toBe('alert-dispatcher');
    expect(r[0].alertasAtraso).toBe(0);
  });

  it('ordena pior primeiro e, no empate, o mais tempo sem rodar', () => {
    const r = resumoRotinas(
      [
        hb({ job_name: 'ok-recente', last_run_at: '2026-12-06T04:29:00.000Z' }),
        hb({ job_name: 'ok-antigo', last_run_at: '2026-11-30T04:00:00.000Z' }),
        hb({ job_name: 'maintain-partitions' }),
      ],
      alertas,
      AGORA,
    );
    expect(r.map((x) => x.job)).toEqual(['maintain-partitions', 'ok-antigo', 'ok-recente']);
  });

  it('batimento sem execucao nenhuma nao finge idade', () => {
    const r = resumoRotinas(
      [hb({ job_name: 'nunca', last_run_at: null, last_status: null })],
      [],
      AGORA,
    );
    expect(r[0].minutosAtras).toBeNull();
    expect(r[0].estado).toBe('atencao');
  });
});

describe('contagemEstados', () => {
  it('conta por estado e aponta a rotina mais parada', () => {
    const rotinas = resumoRotinas(
      [
        hb({ job_name: 'a', last_run_at: '2026-12-06T04:29:00.000Z' }),
        hb({ job_name: 'b', last_run_at: '2026-11-21T18:58:00.000Z', error_count: '2' }),
        hb({ job_name: 'c', last_status: 'failed' }),
      ],
      [],
      AGORA,
    );
    const c = contagemEstados(rotinas);
    expect(c).toMatchObject({ total: 3, alerta: 1, atencao: 1, ok: 1 });
    expect(c.maisAntiga?.job).toBe('b');
  });

  it('lista vazia nao inventa rotina mais antiga', () => {
    expect(contagemEstados([])).toEqual({ total: 0, alerta: 0, atencao: 0, ok: 0, maisAntiga: null });
  });
});

describe('filtrarRotinas', () => {
  const rotinas = resumoRotinas(
    [
      hb({ job_name: 'maintain-partitions', last_status: 'failed', last_error: 'relation nao existe' }),
      hb({ job_name: 'alert-dispatcher' }),
    ],
    [],
    AGORA,
  );

  it('busca por nome, status e texto do erro', () => {
    expect(filtrarRotinas(rotinas, 'partitions')).toHaveLength(1);
    expect(filtrarRotinas(rotinas, 'failed')).toHaveLength(1);
    expect(filtrarRotinas(rotinas, 'relation')).toHaveLength(1);
  });

  it('ignora caixa e espaco, e busca vazia devolve tudo', () => {
    expect(filtrarRotinas(rotinas, '  ALERT-DISPATCHER ')).toHaveLength(1);
    expect(filtrarRotinas(rotinas, '   ')).toHaveLength(2);
  });

  it('termo sem resultado devolve lista vazia', () => {
    expect(filtrarRotinas(rotinas, 'nao-existe')).toHaveLength(0);
  });
});

describe('idadeCurta', () => {
  it('escolhe a unidade pela idade', () => {
    expect(idadeCurta(5)).toBe('5 min');
    expect(idadeCurta(59)).toBe('59 min');
    expect(idadeCurta(120)).toBe('2 h');
    expect(idadeCurta(60 * 24 * 14)).toBe('14 d');
    expect(idadeCurta(null)).toBe('—');
  });
});
