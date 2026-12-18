import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from '@/lib/feedbackToast';

// Bloqueio de IP e geo-restricao: /seguranca cadastrava e nenhum ponto do login
// lia (`is_ip_blocked` nao tinha um unico chamador). Aqui fica travado que a
// tela consulta `check_login_access` ANTES de gastar a tentativa, que barra
// quando o banco nega, e que falha de rede nao tranca ninguem (fail-open).

const h = vi.hoisted(() => ({
  signIn: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    signIn: h.signIn,
    signOut: vi.fn(),
    revalidarMfa: vi.fn(),
    mfaPendente: false,
  }),
}));
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({ verifyMFA: { isPending: false, mutateAsync: vi.fn() } }),
}));
vi.mock('@/hooks/useWebAuthn', () => ({
  useWebAuthn: () => ({ isSupported: false, isLoading: false, authenticateWithPasskey: vi.fn() }),
}));
vi.mock('@/hooks/useAccountLockout', () => ({
  useAccountLockout: () => ({
    isLocked: false,
    countdown: 0,
    formatCountdown: () => '0s',
    checkLockout: vi.fn(async () => ({ locked: false, remainingSeconds: 0 })),
    recordFailedAttempt: vi.fn(),
    clearLockout: vi.fn(),
  }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => h.rpc(...args),
    auth: { signInWithOtp: vi.fn(), verifyOtp: vi.fn(), resetPasswordForEmail: vi.fn() },
  },
}));

import Auth from '../Auth';

const renderAuth = () =>
  render(
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/" element={<div>app aberto</div>} />
      </Routes>
    </MemoryRouter>,
  );

const entrar = () => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'dono@promo.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-certa-123' } });
  fireEvent.click(screen.getByRole('button', { name: /Acessar Plataforma/i }));
};

const respostaDe = (fn: string, resultados: Record<string, unknown>) =>
  (resultados[fn] ?? { data: null, error: null }) as unknown;

beforeEach(() => {
  vi.clearAllMocks();
  h.signIn.mockResolvedValue({ error: null, mfaPendente: false });
});

describe('Auth: bloqueio de IP e de pais barram o login', () => {
  it('IP bloqueado pelo admin nao chega a tentar a senha', async () => {
    h.rpc.mockImplementation((fn: string) =>
      Promise.resolve(
        respostaDe(fn, {
          check_login_access: { data: { allowed: false, reason: 'ip', ip_conhecido: true }, error: null },
        }),
      ),
    );

    renderAuth();
    entrar();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/rede/i)));
    expect(h.signIn).not.toHaveBeenCalled();
    expect(screen.queryByText('app aberto')).not.toBeInTheDocument();
    // A tentativa barrada tem de ficar registrada com o motivo.
    expect(h.rpc).toHaveBeenCalledWith(
      'log_login_attempt',
      expect.objectContaining({ _success: false, _failure_reason: 'ip_bloqueado' }),
    );
  });

  it('pais bloqueado mostra o motivo certo', async () => {
    h.rpc.mockImplementation((fn: string) =>
      Promise.resolve(
        respostaDe(fn, {
          check_login_access: { data: { allowed: false, reason: 'pais', ip_conhecido: true }, error: null },
        }),
      ),
    );

    renderAuth();
    entrar();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/pais/i)));
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.rpc).toHaveBeenCalledWith(
      'log_login_attempt',
      expect.objectContaining({ _failure_reason: 'geo_bloqueado' }),
    );
  });

  it('acesso liberado segue o login normal', async () => {
    h.rpc.mockImplementation((fn: string) =>
      Promise.resolve(
        respostaDe(fn, {
          check_login_access: { data: { allowed: true, reason: null, ip_conhecido: true }, error: null },
        }),
      ),
    );

    renderAuth();
    entrar();

    await waitFor(() => expect(h.signIn).toHaveBeenCalledWith('dono@promo.com', 'senha-certa-123'));
  });

  it('erro na consulta nao tranca o usuario legitimo (fail-open)', async () => {
    h.rpc.mockImplementation((fn: string) =>
      Promise.resolve(
        respostaDe(fn, {
          check_login_access: { data: null, error: { code: '42883', message: 'function does not exist' } },
        }),
      ),
    );

    renderAuth();
    entrar();

    await waitFor(() => expect(h.signIn).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalledWith(expect.stringMatching(/bloqueado/i));
  });
});
