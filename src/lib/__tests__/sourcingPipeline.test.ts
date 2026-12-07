import { describe, expect, it } from 'vitest';
import { lerNumero, montarProjeto, montarSaving } from '../sourcingPipeline';

describe('lerNumero', () => {
  it('aceita ponto decimal e formato pt-BR', () => {
    expect(lerNumero('1234.5')).toBe(1234.5);
    expect(lerNumero('1.234,50')).toBe(1234.5);
    expect(lerNumero('12,5')).toBe(12.5);
  });
  it('vazio vira null e lixo vira NaN', () => {
    expect(lerNumero('  ')).toBeNull();
    expect(Number.isNaN(lerNumero('abc'))).toBe(true);
  });
});

const projeto = { title: 'Embalagens 2027', categoryId: '', status: 'planning', targetSavingPct: '12,5', estimatedSpend: '150.000,00', description: '' };

describe('montarProjeto', () => {
  it('monta o payload e troca vazios por null', () => {
    expect(montarProjeto(projeto)).toEqual({
      ok: true,
      valor: {
        title: 'Embalagens 2027',
        category_id: null,
        status: 'planning',
        target_saving_pct: 12.5,
        estimated_spend: 150000,
        description: null,
      },
    });
  });
  it('meta e gasto sao opcionais', () => {
    const r = montarProjeto({ ...projeto, targetSavingPct: '', estimatedSpend: '' });
    expect(r.ok && [r.valor.target_saving_pct, r.valor.estimated_spend]).toEqual([null, null]);
  });
  it.each([
    [{ title: 'ab' }, 'título'],
    [{ status: 'arquivado' }, 'status'],
    [{ targetSavingPct: '101' }, 'meta'],
    [{ targetSavingPct: 'x' }, 'meta'],
    [{ estimatedSpend: '-5' }, 'gasto'],
  ])('recusa %j', (parcial, trecho) => {
    const r = montarProjeto({ ...projeto, ...parcial });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.erro.toLowerCase()).toContain(trecho);
  });
});

const saving = { title: 'Renegociação frete', type: 'negotiated', projectId: 'p1', baselineValue: '10000', negotiatedValue: '8500,50', realizedDate: '2026-12-01' };

describe('montarSaving', () => {
  it('nao envia actual_saving (coluna gerada)', () => {
    const r = montarSaving(saving);
    expect(r).toEqual({
      ok: true,
      valor: {
        title: 'Renegociação frete',
        type: 'negotiated',
        project_id: 'p1',
        baseline_value: 10000,
        negotiated_value: 8500.5,
        realized_date: '2026-12-01',
      },
    });
    expect(r.ok && 'actual_saving' in r.valor).toBe(false);
  });
  it('recusa negociado acima do baseline', () => {
    const r = montarSaving({ ...saving, negotiatedValue: '10000,01' });
    expect(r.ok).toBe(false);
  });
  it.each([
    [{ baselineValue: '' }, 'baseline'],
    [{ negotiatedValue: '' }, 'negociado'],
    [{ type: 'outro' }, 'tipo'],
    [{ title: ' ' }, 'iniciativa'],
  ])('recusa %j', (parcial, trecho) => {
    const r = montarSaving({ ...saving, ...parcial });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.erro.toLowerCase()).toContain(trecho);
  });
});
