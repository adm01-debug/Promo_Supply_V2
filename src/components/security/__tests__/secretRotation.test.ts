import { describe, it, expect } from 'vitest';
import {
  avisosSegredo,
  bucketDoVencimento,
  diasAteVencer,
  filtrarSegredos,
  notificadosNaUltimaChecagem,
  ordenarSegredos,
  proximoVencimento,
  resumoSegredos,
  validarSegredo,
  DIAS_ROTACAO_MAXIMO,
  DIAS_ROTACAO_MINIMO,
  DIAS_ROTACAO_PADRAO,
  FORMULARIO_VAZIO,
  type SecretRotationRow,
} from '../secretRotation';

const AGORA = new Date('2026-12-06T12:00:00.000Z');

const seg = (over: Partial<SecretRotationRow>): SecretRotationRow => ({
  id: crypto.randomUUID(),
  secret_name: 'SUPABASE_SERVICE_ROLE_KEY',
  description: 'Chave de servico das edge functions',
  owner_user_id: '11111111-1111-1111-1111-111111111111',
  rotation_days: 90,
  last_rotated_at: '2026-10-01T00:00:00.000Z',
  next_due_at: '2026-12-30T00:00:00.000Z',
  last_notified_at: null,
  last_notified_bucket: null,
  notes: null,
  ...over,
});

describe('diasAteVencer', () => {
  it('conta dias inteiros e fica negativo depois do vencimento', () => {
    expect(diasAteVencer('2026-12-16T12:00:00.000Z', AGORA)).toBe(10);
    expect(diasAteVencer('2026-12-01T12:00:00.000Z', AGORA)).toBe(-5);
  });

  it('sem data ou com data invalida nao devolve zero', () => {
    expect(diasAteVencer(null, AGORA)).toBeNull();
    expect(diasAteVencer('amanha', AGORA)).toBeNull();
  });
});

describe('bucketDoVencimento', () => {
  it('reproduz as faixas que o banco usa para notificar', () => {
    expect(bucketDoVencimento('2026-12-01T12:00:00.000Z', AGORA)).toBe('vencido');
    expect(bucketDoVencimento('2026-12-06T12:00:00.000Z', AGORA)).toBe('vencido');
    expect(bucketDoVencimento('2026-12-07T13:00:00.000Z', AGORA)).toBe('vence_1d');
    expect(bucketDoVencimento('2026-12-12T12:00:00.000Z', AGORA)).toBe('vence_7d');
    expect(bucketDoVencimento('2026-12-30T12:00:00.000Z', AGORA)).toBe('vence_30d');
  });

  it('acima de 30 dias o banco nao notifica, entao a tela mostra em dia', () => {
    expect(bucketDoVencimento('2027-03-01T12:00:00.000Z', AGORA)).toBe('ok');
  });

  it('segredo sem prazo nao e confundido com em dia', () => {
    expect(bucketDoVencimento(null, AGORA)).toBe('sem_prazo');
  });
});

describe('proximoVencimento', () => {
  it('faz a mesma conta do gatilho: ultima rotacao + periodicidade', () => {
    expect(proximoVencimento('2026-10-01T00:00:00.000Z', 90)).toBe('2026-12-30T00:00:00.000Z');
    expect(proximoVencimento('2026-10-01T00:00:00.000Z', '30')).toBe('2026-10-31T00:00:00.000Z');
  });

  it('sem uma das duas pontas nao inventa previsao', () => {
    expect(proximoVencimento(null, 90)).toBeNull();
    expect(proximoVencimento('2026-10-01T00:00:00.000Z', null)).toBeNull();
    expect(proximoVencimento('2026-10-01T00:00:00.000Z', 'x')).toBeNull();
  });
});

describe('validarSegredo', () => {
  const base = {
    ...FORMULARIO_VAZIO,
    secret_name: 'XBZ_API_KEY',
    last_rotated_at: '2026-10-01',
    owner_user_id: '11111111-1111-1111-1111-111111111111',
  };

  it('formulario completo passa', () => {
    expect(validarSegredo(base, AGORA)).toEqual([]);
  });

  it('exige nome', () => {
    expect(validarSegredo({ ...base, secret_name: '  ' }, AGORA)).toContain('Informe o nome do segredo.');
  });

  it('exige a data da ultima rotacao, porque o prazo sai dela', () => {
    const erros = validarSegredo({ ...base, last_rotated_at: '' }, AGORA);
    expect(erros.some((e) => e.includes('última rotação'))).toBe(true);
  });

  it('recusa data futura e data invalida', () => {
    expect(validarSegredo({ ...base, last_rotated_at: '2027-01-01' }, AGORA)).toContain(
      'A data da última rotação não pode ser no futuro.',
    );
    expect(validarSegredo({ ...base, last_rotated_at: 'ontem' }, AGORA)).toContain(
      'Data da última rotação inválida.',
    );
  });

  it('recusa periodicidade zero, negativa e absurda', () => {
    expect(validarSegredo({ ...base, rotation_days: '0' }, AGORA)).toContain(
      'A periodicidade deve ser de pelo menos 7 dias.',
    );
    expect(validarSegredo({ ...base, rotation_days: '-5' }, AGORA)).toHaveLength(1);
    expect(validarSegredo({ ...base, rotation_days: '4000' }, AGORA)).toContain(
      'A periodicidade não pode passar de 730 dias.',
    );
  });

  // O CHECK do banco e rotation_days >= 7 AND rotation_days <= 730: o que a tela
  // aceitava fora disso so falhava no INSERT, com erro cru do Postgres.
  it('usa a mesma faixa do CHECK do banco nas bordas', () => {
    expect(validarSegredo({ ...base, rotation_days: '6' }, AGORA)).toContain(
      'A periodicidade deve ser de pelo menos 7 dias.',
    );
    expect(validarSegredo({ ...base, rotation_days: String(DIAS_ROTACAO_MINIMO) }, AGORA)).toEqual([]);
    expect(validarSegredo({ ...base, rotation_days: String(DIAS_ROTACAO_MAXIMO) }, AGORA)).toEqual([]);
    expect(validarSegredo({ ...base, rotation_days: '731' }, AGORA)).toContain(
      'A periodicidade não pode passar de 730 dias.',
    );
  });

  it('o padrao do formulario cabe na faixa do banco', () => {
    expect(DIAS_ROTACAO_PADRAO).toBeGreaterThanOrEqual(DIAS_ROTACAO_MINIMO);
    expect(DIAS_ROTACAO_PADRAO).toBeLessThanOrEqual(DIAS_ROTACAO_MAXIMO);
    expect(validarSegredo({ ...base, rotation_days: FORMULARIO_VAZIO.rotation_days }, AGORA)).toEqual([]);
  });
});

describe('avisosSegredo', () => {
  it('sem responsavel o banco nao tem a quem notificar', () => {
    expect(avisosSegredo({ ...FORMULARIO_VAZIO, owner_user_id: '' })).toHaveLength(1);
    expect(avisosSegredo({ ...FORMULARIO_VAZIO, owner_user_id: 'abc' })).toEqual([]);
  });
});

describe('resumoSegredos', () => {
  it('conta vencidos, vencendo em 30 dias, sem responsavel e sem prazo', () => {
    const r = resumoSegredos(
      [
        seg({ next_due_at: '2026-12-01T00:00:00.000Z' }),
        seg({ next_due_at: '2026-12-10T00:00:00.000Z' }),
        seg({ next_due_at: '2027-06-01T00:00:00.000Z', owner_user_id: null }),
        seg({ next_due_at: null, last_rotated_at: null }),
      ],
      AGORA,
    );
    expect(r).toEqual({ total: 4, vencidos: 1, vencendo30d: 1, semResponsavel: 1, semPrazo: 1 });
  });

  it('lista vazia nao inventa numero', () => {
    expect(resumoSegredos([], AGORA)).toEqual({
      total: 0, vencidos: 0, vencendo30d: 0, semResponsavel: 0, semPrazo: 0,
    });
  });
});

describe('ordenarSegredos', () => {
  it('pior primeiro e, na mesma faixa, o que vence antes', () => {
    const ordenado = ordenarSegredos(
      [
        seg({ secret_name: 'em-dia', next_due_at: '2027-06-01T00:00:00.000Z' }),
        seg({ secret_name: 'sem-prazo', next_due_at: null }),
        seg({ secret_name: 'vence-7d', next_due_at: '2026-12-12T00:00:00.000Z' }),
        seg({ secret_name: 'vencido-antigo', next_due_at: '2026-11-01T00:00:00.000Z' }),
        seg({ secret_name: 'vencido-recente', next_due_at: '2026-12-05T00:00:00.000Z' }),
      ],
      AGORA,
    );
    expect(ordenado.map((s) => s.secret_name)).toEqual([
      'vencido-antigo', 'vencido-recente', 'vence-7d', 'sem-prazo', 'em-dia',
    ]);
  });

  it('nao altera a lista recebida', () => {
    const entrada = [seg({ secret_name: 'b' }), seg({ secret_name: 'a' })];
    const copia = [...entrada];
    ordenarSegredos(entrada, AGORA);
    expect(entrada).toEqual(copia);
  });
});

describe('filtrarSegredos', () => {
  const linhas = [
    seg({ secret_name: 'XBZ_API_KEY', description: 'fornecedor XBZ', notes: null }),
    seg({ secret_name: 'RESEND_API_KEY', description: 'envio de e-mail', notes: 'girar com o time' }),
  ];

  it('busca por nome, descricao e observacao', () => {
    expect(filtrarSegredos(linhas, 'xbz')).toHaveLength(1);
    expect(filtrarSegredos(linhas, 'e-mail')).toHaveLength(1);
    expect(filtrarSegredos(linhas, 'girar')).toHaveLength(1);
  });

  it('busca vazia devolve tudo e termo sem resultado devolve nada', () => {
    expect(filtrarSegredos(linhas, '  ')).toHaveLength(2);
    expect(filtrarSegredos(linhas, 'nao-existe')).toHaveLength(0);
  });
});

describe('notificadosNaUltimaChecagem', () => {
  it('le o campo notified do jsonb da execucao', () => {
    expect(notificadosNaUltimaChecagem({ started_at: 'x', results: { scan: 'check_secret_rotation_due', notified: 3 } })).toBe(3);
    expect(notificadosNaUltimaChecagem({ started_at: 'x', results: { notified: '0' } })).toBe(0);
  });

  it('sem execucao ou com results em outro formato devolve null, nao zero', () => {
    expect(notificadosNaUltimaChecagem(null)).toBeNull();
    expect(notificadosNaUltimaChecagem({ started_at: 'x', results: ['notified', 1] })).toBeNull();
    expect(notificadosNaUltimaChecagem({ started_at: 'x', results: { outro: 1 } })).toBeNull();
  });
});
