import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

/**
 * A matriz de permissoes so deixava configurar admin, coordinator, buyer e
 * finance. 'diretor' e 'assistente' (enum app_role, migration 20261213260000) e
 * 'viewer' ficavam de fora, e a migration do enum nao semeou nenhuma linha em
 * role_permissions: a permissao desses papeis so podia ser dada por SQL.
 */

vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({}) } }));
vi.mock('@/features/auth', async () => {
  const real = await vi.importActual<typeof import('@/features/auth/types/authRoles')>(
    '@/features/auth/types/authRoles',
  );
  return { ...real, useAuth: () => ({ isAdmin: true }) };
});
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    permissions: [{ id: 'p1', module: 'solicitacoes', action: 'create' }],
    allRolePermissions: [],
    groupedPermissions: { solicitacoes: [{ id: 'p1', module: 'solicitacoes', action: 'create' }] },
    isLoading: false,
  }),
  moduleLabels: { solicitacoes: 'Solicitações' },
  actionLabels: { create: 'Criar' },
}));

import { PermissionMatrix } from '../PermissionMatrix';

const renderMatriz = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PermissionMatrix />
    </QueryClientProvider>,
  );

describe('PermissionMatrix - papéis configuráveis', () => {
  it('traz uma coluna para cada papel do enum app_role', () => {
    renderMatriz();
    for (const rotulo of ['Administrador', 'Diretor', 'Coordenador', 'Assistente', 'Comprador', 'Financeiro', 'Visualizador']) {
      expect(screen.getByText(rotulo)).toBeInTheDocument();
    }
  });

  it('não oferece Fornecedor, que não é valor do enum no banco', () => {
    renderMatriz();
    expect(screen.queryByText('Fornecedor')).not.toBeInTheDocument();
  });
});
