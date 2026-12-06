import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrilhaFinanceiraPanel } from '../TrilhaFinanceiraPanel';

/**
 * public.financial_audit_logs e alimentada pelo gatilho trg_audit_pagamentos em
 * public.pagamentos e nao tinha nenhuma tela: ninguem via quem alterou pagamento.
 * O painel le a tabela, nunca grava, e esconde dados bancarios no diff.
 */

type Resposta = { data: unknown; error: { message: string } | null };
const respostas: Record<string, Resposta> = {};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const resultado = () => respostas[tabela] ?? { data: [], error: null };
      const chain: Record<string, unknown> = {};
      const metodos = ['select', 'eq', 'order', 'limit'];
      for (const m of metodos) chain[m] = () => chain;
      (chain as { then: unknown }).then = (
        resolve: (v: Resposta) => unknown,
      ) => Promise.resolve(resultado()).then(resolve);
      return chain;
    },
  },
}));

const renderPanel = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TrilhaFinanceiraPanel />
    </QueryClientProvider>,
  );
};

const linha = {
  id: 'log-1',
  entity_type: 'pagamento',
  entity_id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  action: 'UPDATE',
  old_data: { numero: 'PAG-0007', valor: 100, status: 'pendente', dados_bancarios: { conta: '55555-6' } },
  new_data: { numero: 'PAG-0007', valor: 250, status: 'aprovado', dados_bancarios: { conta: '77777-8' } },
  user_id: 'user-1',
  ip_address: '200.10.0.3',
  created_at: '2026-12-05T13:45:00Z',
};

describe('TrilhaFinanceiraPanel', () => {
  beforeEach(() => {
    for (const k of Object.keys(respostas)) delete respostas[k];
  });

  it('avisa que nada foi registrado quando a trilha esta vazia', async () => {
    respostas.financial_audit_logs = { data: [], error: null };
    respostas.profiles = { data: [], error: null };
    renderPanel();
    await waitFor(() => expect(screen.getByText(/Nenhuma alteracao registrada ainda/)).toBeTruthy());
    expect(screen.getByText('Nunca')).toBeTruthy();
  });

  it('lista a alteracao com autor, IP e valor do banco', async () => {
    respostas.financial_audit_logs = { data: [linha], error: null };
    respostas.profiles = { data: [{ user_id: 'user-1', full_name: 'Maria Souza' }], error: null };
    renderPanel();
    await waitFor(() => expect(screen.getByText('PAG-0007')).toBeTruthy());
    expect(screen.getByText('Alterado')).toBeTruthy();
    expect(screen.getByText('Maria Souza')).toBeTruthy();
    expect(screen.getByText('200.10.0.3')).toBeTruthy();
  });

  it('mostra o que mudou e nao expoe a conta bancaria', async () => {
    respostas.financial_audit_logs = { data: [linha], error: null };
    respostas.profiles = { data: [{ user_id: 'user-1', full_name: 'Maria Souza' }], error: null };
    const { container } = renderPanel();
    await waitFor(() => expect(screen.getByText('PAG-0007')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Ver o que mudou/i }));
    await waitFor(() => expect(screen.getByText('Valor:')).toBeTruthy());
    expect(screen.getByText('250')).toBeTruthy();
    expect(screen.getByText(/conteudo nao exibido/)).toBeTruthy();
    expect(container.textContent).not.toContain('77777-8');
    expect(container.textContent).not.toContain('55555-6');
  });

  it('mostra o erro do banco em vez de tela vazia', async () => {
    respostas.financial_audit_logs = { data: null, error: { message: 'permission denied for table financial_audit_logs' } };
    respostas.profiles = { data: [], error: null };
    renderPanel();
    await waitFor(() => expect(screen.getByText(/Nao foi possivel ler a trilha/)).toBeTruthy());
    expect(screen.getByText(/permission denied/)).toBeTruthy();
  });
});
