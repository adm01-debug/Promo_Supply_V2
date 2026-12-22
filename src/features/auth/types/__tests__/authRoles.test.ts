import { describe, it, expect } from 'vitest';
import { roleLabels, roleColors } from '../authRoles';
import type { AppRole } from '../authRoles';

// ─── authRoles ────────────────────────────────────────────────────────────────

// 'diretor' e 'assistente' entraram no enum app_role pela migration
// 20261213260000 e sao os papeis da alcada de solicitacao; 'supplier' e o
// contrario: existe no front e nao no enum do banco.
const ALL_ROLES: AppRole[] = ['admin', 'diretor', 'coordinator', 'assistente', 'buyer', 'finance', 'viewer', 'supplier'];

describe('roleLabels', () => {
  it('covers all 8 roles', () => {
    ALL_ROLES.forEach(role => {
      expect(roleLabels[role]).toBeDefined();
    });
  });

  it('has exactly 8 entries', () => {
    expect(Object.keys(roleLabels)).toHaveLength(8);
  });

  it('all labels are non-empty strings', () => {
    ALL_ROLES.forEach(role => {
      expect(typeof roleLabels[role]).toBe('string');
      expect(roleLabels[role].length).toBeGreaterThan(0);
    });
  });

  it('admin label is "Administrador"', () => {
    expect(roleLabels.admin).toBe('Administrador');
  });

  it('coordinator label is "Coordenador"', () => {
    expect(roleLabels.coordinator).toBe('Coordenador');
  });

  it('buyer label is "Comprador"', () => {
    expect(roleLabels.buyer).toBe('Comprador');
  });

  it('finance label is "Financeiro"', () => {
    expect(roleLabels.finance).toBe('Financeiro');
  });

  it('viewer label is "Visualizador"', () => {
    expect(roleLabels.viewer).toBe('Visualizador');
  });

  it('supplier label is "Fornecedor"', () => {
    expect(roleLabels.supplier).toBe('Fornecedor');
  });

  it('diretor label is "Diretor"', () => {
    expect(roleLabels.diretor).toBe('Diretor');
  });

  it('assistente label is "Assistente"', () => {
    expect(roleLabels.assistente).toBe('Assistente');
  });
});

describe('roleColors', () => {
  it('covers all 8 roles', () => {
    ALL_ROLES.forEach(role => {
      expect(roleColors[role]).toBeDefined();
    });
  });

  it('has exactly 8 entries', () => {
    expect(Object.keys(roleColors)).toHaveLength(8);
  });

  it('all color values are non-empty strings', () => {
    ALL_ROLES.forEach(role => {
      expect(typeof roleColors[role]).toBe('string');
      expect(roleColors[role].length).toBeGreaterThan(0);
    });
  });

  it('admin color contains "destructive"', () => {
    expect(roleColors.admin).toContain('destructive');
  });

  it('coordinator color contains "purple"', () => {
    expect(roleColors.coordinator).toContain('purple');
  });

  it('buyer color contains "primary"', () => {
    expect(roleColors.buyer).toContain('primary');
  });

  it('finance color contains "emerald"', () => {
    expect(roleColors.finance).toContain('emerald');
  });

  it('viewer color contains "muted"', () => {
    expect(roleColors.viewer).toContain('muted');
  });

  it('supplier color contains "orange"', () => {
    expect(roleColors.supplier).toContain('orange');
  });

  it('diretor color contains "amber"', () => {
    expect(roleColors.diretor).toContain('amber');
  });

  it('assistente color contains "sky"', () => {
    expect(roleColors.assistente).toContain('sky');
  });

  it('every color value contains at least two CSS class segments', () => {
    ALL_ROLES.forEach(role => {
      expect(roleColors[role].split(' ').length).toBeGreaterThanOrEqual(2);
    });
  });
});
