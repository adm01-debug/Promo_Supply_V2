import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from '@/lib/feedbackToast';

// Fix MFA: a tela de login ganhou o passo do codigo. O que esta travado aqui e
// o que o portao depende: com `mfaPendente` a tela NAO navega para o app (nem
// pelo useEffect de redirect, nem pelo handleLogin) e o formulario de senha sai
// de cena para dar lugar ao codigo de 6 digitos.

const h = vi.hoisted(() => ({
  user: null as null | { id: string },
  mfaPendente: false,
  signIn: vi.fn(),
  signOut: vi.fn(),
  revalidarMfa: vi.fn(),
  verifyMFA: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: h.user,
    loading: false,
    signIn: h.signIn,
    signOut: h.signOut,
    revalidarMfa: h.revalidarMfa,
    mfaPendente: h.mfaPendente,
  }),
}));

vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({ verifyMFA: { isPending: false, mutateAsync: h.verifyMFA } }),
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
    rpc: vi.fn(() => Promise.resolve({ error: null })),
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
    </MemoryRouter>
  );

describe('Auth: passo do segundo fator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.user = null;
    h.mfaPendente = false;
    h.signIn.mockResolvedValue({ error: null, mfaPendente: false });
  });

  it('com fator pendente a tela fica no codigo e nao abre o app', () => {
    h.user = { id: 'u1' };
    h.mfaPendente = true;
    renderAuth();

    expect(screen.getByRole('heading', { name: /Verificação em duas etapas/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Código de verificação/i)).toBeInTheDocument();
    // Nao navegou, apesar de haver `user` e `loading: false`.
    expect(screen.queryByText('app aberto')).not.toBeInTheDocument();
    // O formulario de senha saiu de cena: nao da para "voltar" ao login direto.
    expect(screen.queryByRole('button', { name: /Acessar Plataforma/i })).not.toBeInTheDocument();
  });

  it('senha certa com fator verificado nao navega: pede o codigo', async () => {
    h.signIn.mockResolvedValue({ error: null, mfaPendente: true });
    renderAuth();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'dono@promo.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-certa-123' } });
    fireEvent.click(screen.getByRole('button', { name: /Acessar Plataforma/i }));

    await waitFor(() => expect(h.signIn).toHaveBeenCalledWith('dono@promo.com', 'senha-certa-123'));
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(screen.queryByText('app aberto')).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('senha certa sem fator continua entrando direto', async () => {
    h.signIn.mockResolvedValue({ error: null, mfaPendente: false });
    renderAuth();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'dono@promo.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-certa-123' } });
    fireEvent.click(screen.getByRole('button', { name: /Acessar Plataforma/i }));

    await waitFor(() => expect(screen.getByText('app aberto')).toBeInTheDocument());
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('desistir do codigo encerra a sessao em vez de abrir o app', async () => {
    h.user = { id: 'u1' };
    h.mfaPendente = true;
    renderAuth();

    fireEvent.click(screen.getByRole('button', { name: /voltar para o login/i }));

    await waitFor(() => expect(h.signOut).toHaveBeenCalled());
    expect(screen.queryByText('app aberto')).not.toBeInTheDocument();
  });
});
