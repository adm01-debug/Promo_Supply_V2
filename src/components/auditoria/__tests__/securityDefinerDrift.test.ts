import { describe, it, expect } from 'vitest';
import {
  filtrarBaseline,
  gravidadeDoDrift,
  resumoBaseline,
  scoreConformidadeDrift,
  resumoUltimaVarredura,
  semSchema,
  type BaselineRow,
} from '../securityDefinerDrift';

// Linhas no formato real de public.security_definer_baseline (producao, 06/12/2026:
// 117 linhas, todas aprovadas por 'system_baseline_2026Q3').
const linha = (over: Partial<BaselineRow>): BaselineRow => ({
  id: crypto.randomUUID(),
  schema_name: 'public',
  function_name: 'has_role',
  function_signature: 'public.has_role(_user_id uuid, _role app_role)',
  approved_by: 'system_baseline_2026Q3',
  approved_at: '2026-07-12T21:55:49.000Z',
  justification: 'Baseline inicial — auditado durante Onda 52',
  ...over,
});

describe('semSchema', () => {
  it('tira o schema e mantem os argumentos', () => {
    expect(semSchema('public.has_role(_user_id uuid, _role app_role)')).toBe(
      'has_role(_user_id uuid, _role app_role)',
    );
  });

  it('nao corta nada quando o ponto esta dentro dos argumentos', () => {
    expect(semSchema('f(a numeric)')).toBe('f(a numeric)');
    expect(semSchema('f(x public.tipo)')).toBe('f(x public.tipo)');
  });

  it('assinatura ausente vira travessao', () => {
    expect(semSchema(null)).toBe('—');
    expect(semSchema('')).toBe('—');
  });
});

describe('gravidadeDoDrift', () => {
  it('funcao sem aprovacao e o caso grave', () => {
    expect(gravidadeDoDrift({ added: 85, removed: 0 })).toBe('alto');
    expect(gravidadeDoDrift({ added: 1, removed: 11 })).toBe('alto');
  });

  it('aprovacao sem funcao e sujeira de inventario, nao risco de acesso', () => {
    expect(gravidadeDoDrift({ added: 0, removed: 11 })).toBe('medio');
  });

  it('inventario em dia nao gera alarme', () => {
    expect(gravidadeDoDrift({ added: 0, removed: 0 })).toBe('ok');
  });
});

describe('resumoUltimaVarredura', () => {
  it('sem linha nenhuma, a varredura nunca executou', () => {
    const r = resumoUltimaVarredura(null);
    expect(r.executou).toBe(false);
    expect(r.quando).toBeNull();
    expect(r.added).toBeNull();
    expect(r.removed).toBeNull();
  });

  it('le added e removed do jsonb de details', () => {
    const r = resumoUltimaVarredura({
      started_at: '2026-12-06T04:20:00.000Z',
      status: 'success',
      duration_ms: 42,
      details: { added: 85, removed: 11 },
    });
    expect(r.executou).toBe(true);
    expect(r.added).toBe(85);
    expect(r.removed).toBe(11);
    expect(r.status).toBe('success');
  });

  it('details em outro formato nao viram zero silencioso', () => {
    const r = resumoUltimaVarredura({
      started_at: '2026-12-06T04:20:00.000Z',
      status: 'success',
      duration_ms: 1,
      details: ['added', 2],
    });
    expect(r.executou).toBe(true);
    expect(r.added).toBeNull();
    expect(r.removed).toBeNull();
  });

  it('numero como string ainda conta', () => {
    const r = resumoUltimaVarredura({
      started_at: null,
      status: null,
      duration_ms: null,
      details: { added: '3', removed: '0' },
    });
    expect(r.added).toBe(3);
    expect(r.removed).toBe(0);
  });
});

describe('resumoBaseline', () => {
  it('conta por aprovador, do maior para o menor', () => {
    const r = resumoBaseline([
      linha({ approved_by: 'system_baseline_2026Q3' }),
      linha({ approved_by: 'system_baseline_2026Q3' }),
      linha({ approved_by: 'dono' }),
    ]);
    expect(r.total).toBe(3);
    expect(r.porAprovador).toEqual([
      { aprovador: 'system_baseline_2026Q3', total: 2 },
      { aprovador: 'dono', total: 1 },
    ]);
  });

  it('aprovador vazio aparece como sem registro em vez de desaparecer', () => {
    const r = resumoBaseline([linha({ approved_by: null }), linha({ approved_by: '   ' })]);
    expect(r.porAprovador).toEqual([{ aprovador: 'sem registro', total: 2 }]);
  });

  it('guarda a aprovacao mais recente', () => {
    const r = resumoBaseline([
      linha({ approved_at: '2026-07-12T21:55:49.000Z' }),
      linha({ approved_at: '2026-11-30T10:00:00.000Z' }),
      linha({ approved_at: null }),
    ]);
    expect(r.aprovadoMaisRecente).toBe('2026-11-30T10:00:00.000Z');
  });

  it('inventario vazio nao inventa aprovador nem data', () => {
    const r = resumoBaseline([]);
    expect(r.total).toBe(0);
    expect(r.porAprovador).toEqual([]);
    expect(r.aprovadoMaisRecente).toBeNull();
  });
});

describe('filtrarBaseline', () => {
  const linhas = [
    linha({ function_name: 'has_role', function_signature: 'public.has_role(_user_id uuid, _role app_role)' }),
    linha({
      function_name: 'xbz_test_probe',
      function_signature: 'public.xbz_test_probe()',
      justification: 'sonda de depuracao',
      approved_by: 'dono',
    }),
  ];

  it('busca por nome, assinatura, aprovador e justificativa', () => {
    expect(filtrarBaseline(linhas, 'probe')).toHaveLength(1);
    expect(filtrarBaseline(linhas, 'app_role')).toHaveLength(1);
    expect(filtrarBaseline(linhas, 'dono')).toHaveLength(1);
    expect(filtrarBaseline(linhas, 'depuracao')).toHaveLength(1);
  });

  it('ignora caixa e espaco em volta', () => {
    expect(filtrarBaseline(linhas, '  HAS_ROLE ')).toHaveLength(1);
  });

  it('busca vazia devolve tudo', () => {
    expect(filtrarBaseline(linhas, '   ')).toHaveLength(2);
  });

  it('termo sem resultado devolve lista vazia, nao a lista toda', () => {
    expect(filtrarBaseline(linhas, 'nao-existe')).toHaveLength(0);
  });
});

describe('scoreConformidadeDrift', () => {
  it('devolve null quando a varredura nunca rodou', () => {
    expect(scoreConformidadeDrift(null)).toBeNull();
  });

  it('devolve 100 quando o inventario bate com o banco', () => {
    expect(scoreConformidadeDrift({ added: 0, removed: 0 })).toBe(100);
  });

  it('funcao sem aprovacao pesa mais que aprovacao orfa', () => {
    expect(scoreConformidadeDrift({ added: 1, removed: 0 })).toBe(94);
    expect(scoreConformidadeDrift({ added: 0, removed: 1 })).toBe(98);
  });

  it('nao desce abaixo de 0', () => {
    expect(scoreConformidadeDrift({ added: 50, removed: 50 })).toBe(0);
  });
});
