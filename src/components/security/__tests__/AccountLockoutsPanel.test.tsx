import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// `account_lockouts` tinha 4 linhas em producao e nenhuma tela: o admin nao via
// quem estava trancado nem tinha como liberar (o hook de login so limpa o e-mail
// da propria sessao). Aqui provamos a leitura, o filtro de bloqueio vigente e que
// "Liberar" chama a RPC com o e-mail DA LINHA, nao o da sessao.

const rpc = vi.fn();
let linhas: Array<Record<string, unknown>> = [];

vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    from: () => {
      const b = {
        select: () => b,
        order: () => b,
        limit: () => Promise.resolve({ data: linhas, error: null }),
      };
      return b;
    },
  },
}));

import { AccountLockoutsPanel } from '../AccountLockoutsPanel';
import { bloqueioVigente } from '@/hooks/useAccountLockouts';

const renderPanel = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AccountLockoutsPanel />
    </QueryClientProvider>,
  );
};
const futuro = () => new Date(Date.now() + 20 * 60_000).toISOString();
const passado = () => new Date(Date.now() - 20 * 60_000).toISOString();

describe('AccountLockoutsPanel', () => {
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ error: null });
    linhas = [];
  });

  it('bloqueioVigente so conta locked_until no futuro', () => {
    expect(bloqueioVigente({ locked_until: futuro() })).toBe(true);
    expect(bloqueioVigente({ locked_until: passado() })).toBe(false);
    expect(bloqueioVigente({ locked_until: null })).toBe(false);
  });

  it('estado vazio quando ninguem esta trancado', async () => {
    linhas = [
      { email: 'a@x.com', failed_attempts: 2, lockout_count: 0, locked_until: null, last_failed_attempt: passado() },
    ];
    renderPanel();
    expect(await screen.findByText('Nenhuma conta bloqueada no momento')).toBeTruthy();
    expect(screen.getByText(/sem bloqueio em vigor/)).toBeTruthy();
  });

  it('lista so a conta trancada e Liberar chama a RPC com o e-mail da linha', async () => {
    linhas = [
      { email: 'preso@x.com', failed_attempts: 5, lockout_count: 1, locked_until: futuro(), last_failed_attempt: passado() },
      { email: 'livre@x.com', failed_attempts: 1, lockout_count: 0, locked_until: null, last_failed_attempt: passado() },
    ];
    renderPanel();
    expect(await screen.findByText('preso@x.com')).toBeTruthy();
    expect(screen.queryByText('livre@x.com')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Liberar/ }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith('clear_login_lockout', { _email: 'preso@x.com' }),
    );
  });
});
