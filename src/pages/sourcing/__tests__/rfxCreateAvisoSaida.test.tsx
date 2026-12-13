import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }) },
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ tenantId: 'org-1', organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useLicitacoes', () => ({
  useSourcingEvents: () => ({ createEvent: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import RFxCreate from '../RFxCreate';

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <RFxCreate />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const tentarSairDaAba = () => {
  const evento = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(evento);
  return evento.defaultPrevented;
};

describe('RFxCreate - aviso de saida com rascunho', () => {
  it('nao bloqueia a saida antes de qualquer edicao', () => {
    montar();
    expect(tentarSairDaAba()).toBe(false);
    cleanup();
  });

  it('bloqueia a saida depois que o usuario digita', () => {
    montar();
    fireEvent.change(screen.getByLabelText(/Título do Evento/i), {
      target: { value: 'Cotacao de canetas' },
    });
    expect(tentarSairDaAba()).toBe(true);
    cleanup();
  });
});
