import { describe, expect, it } from 'vitest';
import { asImpact, asQuadrant, asRisk, montarEstrategia } from '../kraljic';

const valido = { categoriaId: 'c1', quadrant: 'strategic', spendImpact: 'high', riskLevel: 'critical', descricao: '  parceria  ' };

describe('montarEstrategia', () => {
  it('monta o payload com a descricao aparada', () => {
    expect(montarEstrategia(valido)).toEqual({
      ok: true,
      valor: {
        categoria_id: 'c1',
        kraljic_quadrant: 'strategic',
        spend_impact: 'high',
        risk_level: 'critical',
        strategy_description: 'parceria',
      },
    });
  });

  it('descricao vazia vira null', () => {
    const r = montarEstrategia({ ...valido, descricao: '   ' });
    expect(r.ok && r.valor.strategy_description).toBeNull();
  });

  it.each([
    ['categoriaId', '', 'categoria'],
    ['quadrant', 'x', 'quadrante'],
    ['spendImpact', 'critical', 'impacto'],
    ['riskLevel', 'enorme', 'risco'],
  ])('recusa %s invalido', (campo, valor, trecho) => {
    const r = montarEstrategia({ ...valido, [campo]: valor });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.erro.toLowerCase()).toContain(trecho);
  });
});

describe('leitura do banco', () => {
  it('spend_impact e um nivel: valor numerico ou lixo nao vira numero inventado', () => {
    expect(asImpact('high')).toBe('high');
    expect(asImpact('450000')).toBeNull();
    expect(asImpact(null)).toBeNull();
  });
  it('quadrante e risco desconhecidos caem no padrao conservador', () => {
    expect(asQuadrant('zzz')).toBe('routine');
    expect(asRisk(null)).toBe('low');
  });
});
