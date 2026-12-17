import { describe, it, expect } from 'vitest';
import { PAPEIS_ATRIBUIVEIS, ehPapelAtribuivel } from '../usuariosAdmin';
import { roleColors, roleLabels, type AppRole } from '@/features/auth';

/**
 * A alcada de solicitacao revisada pelo dono em 13/12/2026 depende dos papeis
 * 'diretor' e 'assistente', que a migration 20261213260000 criou no enum
 * app_role. A tela de usuarios so oferecia 5 papeis: a regra existia no banco e
 * nao havia a quem atribuir, entao aprovacao acima de R$ 10.000 so saia por
 * 'admin', fora da alcada e sem rastro do papel certo.
 */

// Valores de public.app_role no snapshot do banco (docs/contexto/supabase/types-enums.md).
const ENUM_APP_ROLE = [
  'admin',
  'coordinator',
  'buyer',
  'finance',
  'viewer',
  'diretor',
  'assistente',
];

describe('PAPEIS_ATRIBUIVEIS x enum app_role', () => {
  it('oferece exatamente os valores do enum do banco', () => {
    expect([...PAPEIS_ATRIBUIVEIS].sort()).toEqual([...ENUM_APP_ROLE].sort());
  });

  it('inclui os dois papeis que a alçada exige', () => {
    expect(PAPEIS_ATRIBUIVEIS).toContain('diretor');
    expect(PAPEIS_ATRIBUIVEIS).toContain('assistente');
    expect(ehPapelAtribuivel('diretor')).toBe(true);
    expect(ehPapelAtribuivel('assistente')).toBe(true);
  });

  it('não oferece supplier, que não existe no enum do banco', () => {
    expect(PAPEIS_ATRIBUIVEIS).not.toContain('supplier');
    expect(ehPapelAtribuivel('supplier')).toBe(false);
  });

  it('todo papel atribuível tem rótulo e cor para a tela mostrar', () => {
    for (const papel of PAPEIS_ATRIBUIVEIS) {
      expect(roleLabels[papel as AppRole]).toBeTruthy();
      expect(roleColors[papel as AppRole]).toBeTruthy();
    }
  });
});
