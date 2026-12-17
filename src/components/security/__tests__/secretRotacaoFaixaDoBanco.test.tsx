import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// secret_rotation_schedule tem CHECK (rotation_days >= 7 AND rotation_days <= 730).
// O formulario aceitava 1 dia (min={1}) e o erro so aparecia depois, cru do
// Postgres, com o INSERT ja recusado. Aqui provamos que a tela barra antes.

const insert = vi.fn((_payload: unknown) => Promise.resolve({ error: null }));

vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const b = {
        select: () => b,
        order: () => (tabela === 'health_scan_runs' ? b : Promise.resolve({ data: [], error: null })),
        eq: () => b,
        limit: () => b,
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        insert: (p: unknown) => insert(p),
        update: () => b,
        delete: () => b,
      };
      return b;
    },
  },
}));

import { SecretRotationPanel } from '../SecretRotationPanel';

const renderPanel = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SecretRotationPanel />
    </QueryClientProvider>,
  );
};

const abrirFormulario = async () => {
  renderPanel();
  fireEvent.click(await screen.findByRole('button', { name: /cadastrar segredo/i }));
  await screen.findByText('Cadastrar segredo', { selector: 'h2, [role="heading"]' });
};

const preencher = (dias: string) => {
  fireEvent.change(screen.getByLabelText('Nome do segredo'), {
    target: { value: 'SUPABASE_SERVICE_ROLE_KEY' },
  });
  fireEvent.change(screen.getByLabelText('Última rotação'), { target: { value: '2026-12-01' } });
  fireEvent.change(screen.getByLabelText('Trocar a cada (dias)'), { target: { value: dias } });
};

describe('SecretRotationPanel — faixa de rotation_days', () => {
  beforeEach(() => {
    insert.mockClear();
  });

  it('o campo anuncia a faixa que o banco aceita', async () => {
    await abrirFormulario();
    const campo = screen.getByLabelText('Trocar a cada (dias)');
    expect(campo).toHaveAttribute('min', '7');
    expect(campo).toHaveAttribute('max', '730');
    expect(screen.getByText(/De 7 a 730 dias/)).toBeInTheDocument();
  });

  it('1 dia nao vira INSERT e a tela diz o porque', async () => {
    await abrirFormulario();
    preencher('1');
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(await screen.findByText('A periodicidade deve ser de pelo menos 7 dias.')).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
  });

  it('731 dias tambem para antes do banco', async () => {
    await abrirFormulario();
    preencher('731');
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(await screen.findByText('A periodicidade não pode passar de 730 dias.')).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
  });

  it('7 dias, a borda de baixo do CHECK, grava', async () => {
    await abrirFormulario();
    preencher('7');
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0][0]).toMatchObject({ rotation_days: 7 });
  });

  it('730 dias, a borda de cima do CHECK, grava', async () => {
    await abrirFormulario();
    preencher('730');
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0][0]).toMatchObject({ rotation_days: 730 });
  });
});
