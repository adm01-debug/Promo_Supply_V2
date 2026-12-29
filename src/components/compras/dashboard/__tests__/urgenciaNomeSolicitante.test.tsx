/**
 * O painel de urgencia mostrava "Solicitante: Desconhecido" em todo pedido: a
 * consulta nunca buscava o nome, e sem FK para `profiles` ele nao vem embutido.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UrgencyDetailsSheet } from '../UrgencyDetailsSheet';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1', tenantId: 't1' }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const filtros: Record<string, unknown> = {};
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = (coluna: string, valor: unknown) => { filtros[coluna] = valor; return chain; };
    chain.single = async () => ({
      data: { id: 'sol-1', numero: 'SOL-1', titulo: 'Brindes', status: 'pendente', prioridade: 'alta', solicitante_id: 'u-9', created_at: '2026-11-01T12:00:00Z', cotacoes: [] },
      error: null,
    });
    chain.maybeSingle = async () => ({
      data: tabela === 'profiles' && filtros.user_id === 'u-9' ? { full_name: 'Carla Dias' } : null,
      error: null,
    });
    return chain;
  };
  return { supabase: { from: criarChain } };
});

describe('painel de urgencia: quem pediu', () => {
  it('mostra o nome do solicitante', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <UrgencyDetailsSheet itemId="sol-1" isOpen onClose={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Carla Dias')).toBeInTheDocument();
  });
});
