import { describe, expect, it } from 'vitest';
import { exigeAcao, SEVERIDADES_QUE_EXIGEM_ACAO } from '../criticalAlertsSeverity';

describe('criticalAlertsSeverity', () => {
  it('cobre as tres severidades do topo da escada do painel de saude', () => {
    expect([...SEVERIDADES_QUE_EXIGEM_ACAO]).toEqual(['EMERGENCY', 'CRITICAL', 'HIGH']);
  });

  it('HIGH exige acao: e a severidade que o banco realmente grava', () => {
    expect(exigeAcao('HIGH')).toBe(true);
  });

  it('EMERGENCY e CRITICAL continuam exigindo acao', () => {
    expect(exigeAcao('EMERGENCY')).toBe(true);
    expect(exigeAcao('CRITICAL')).toBe(true);
  });

  it('MEDIUM, LOW e INFO nao acendem o sininho', () => {
    expect(exigeAcao('MEDIUM')).toBe(false);
    expect(exigeAcao('LOW')).toBe(false);
    expect(exigeAcao('INFO')).toBe(false);
  });

  it('normaliza caixa e espaco, como o CHECK canonico do banco', () => {
    expect(exigeAcao(' high ')).toBe(true);
    expect(exigeAcao('Critical')).toBe(true);
  });

  it('nao quebra com valor ausente ou de outro tipo', () => {
    expect(exigeAcao(undefined)).toBe(false);
    expect(exigeAcao(null)).toBe(false);
    expect(exigeAcao(7)).toBe(false);
    expect(exigeAcao('')).toBe(false);
  });
});
