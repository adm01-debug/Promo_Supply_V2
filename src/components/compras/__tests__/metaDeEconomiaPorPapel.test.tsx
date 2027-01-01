import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SavingsGoalPanel } from '../SavingsGoalPanel';

const papel = vi.hoisted(() => ({ atual: 'buyer' }));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    tenantId: 't1',
    hasRole: (exigidos: string | string[]) => [exigidos].flat().includes(papel.atual),
  }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const resposta = Promise.resolve({ data: null, error: null });
  const consulta: Record<string, unknown> = { then: resposta.then.bind(resposta) };
  for (const metodo of ['select', 'eq', 'in', 'gte', 'lte', 'order', 'limit', 'range', 'maybeSingle', 'single']) {
    consulta[metodo] = () => consulta;
  }
  return { supabase: { from: () => consulta, rpc: () => resposta } };
});

function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SavingsGoalPanel />
    </QueryClientProvider>,
  );
}

describe('SavingsGoalPanel - quem muda a meta', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(['admin', 'coordinator'])('%s abre a configuração da meta', (quem) => {
    papel.atual = quem;
    abrir();
    expect(screen.getByRole('button', { name: 'Configurar meta de economia' })).toBeInTheDocument();
  });

  it('quem compra vê a meta, sem o botão de mudar', () => {
    papel.atual = 'buyer';
    abrir();
    expect(screen.getByText('Meta de Economia Mensal')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Configurar meta de economia' })).toBeNull();
  });
});
