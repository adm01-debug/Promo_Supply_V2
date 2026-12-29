/**
 * Consulta que falha nao pode virar quadro vazio: as sete colunas diziam
 * "Nenhum item" com o servidor respondendo 500.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KanbanWorkflow from '../KanbanWorkflow';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1', tenantId: 't1' }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.order = () => chain;
  chain.range = async () => ({ data: null, error: { message: 'falha no quadro' } });
  return { supabase: { from: () => chain } };
});

describe('KanbanWorkflow: erro do servidor', () => {
  it('avisa que a consulta falhou', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <KanbanWorkflow />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('falha no quadro');
  });
});
