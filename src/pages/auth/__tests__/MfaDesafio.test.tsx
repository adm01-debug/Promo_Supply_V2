import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';

// Fix MFA: passo do codigo na tela de login. O componente usa o verifyMFA do
// useMFA de verdade; so o client do Supabase e simulado.
const { verify, challenge, listFactors } = vi.hoisted(() => ({
  verify: vi.fn(),
  challenge: vi.fn(),
  listFactors: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { mfa: { listFactors, challenge, verify } },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({ maybeSingle: vi.fn(() => Promise.resolve({ data: null, error: null })) })),
      })),
      update: vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ data: null, error: null })) })),
    })),
  },
}));

import { MfaDesafio } from '../MfaDesafio';

const renderDesafio = (onVerificado = vi.fn(), onCancelar = vi.fn()) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<MfaDesafio onVerificado={onVerificado} onCancelar={onCancelar} />, { wrapper });
  return { onVerificado, onCancelar };
};

const digitar = (codigo: string) => {
  const campo = screen.getByLabelText('Código de verificação');
  fireEvent.change(campo, { target: { value: codigo } });
};

describe('MfaDesafio (passo do segundo fator no login)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    challenge.mockResolvedValue({ data: { id: 'c1' }, error: null });
    listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1' }], all: [{ id: 'f1' }] },
      error: null,
    });
  });

  it('codigo correto verifica no Supabase e conclui o login', async () => {
    verify.mockResolvedValue({ data: { access_token: 'aal2' }, error: null });
    const { onVerificado } = renderDesafio();

    digitar('123456');
    fireEvent.click(screen.getByRole('button', { name: /confirmar código/i }));

    await waitFor(() => expect(onVerificado).toHaveBeenCalled());
    expect(verify).toHaveBeenCalledWith({ factorId: 'f1', challengeId: 'c1', code: '123456' });
  });

  it('codigo errado nao autentica: erro na tela e nenhum acesso liberado', async () => {
    verify.mockResolvedValue({ data: null, error: { message: 'Invalid TOTP code entered' } });
    const { onVerificado, onCancelar } = renderDesafio();

    digitar('000000');
    fireEvent.click(screen.getByRole('button', { name: /confirmar código/i }));

    await waitFor(() => expect(screen.getByText(/Código inválido ou expirado/i)).toBeInTheDocument());
    expect(onVerificado).not.toHaveBeenCalled();
    // Ainda da para tentar de novo; a sessao segue retida, nao liberada.
    expect(onCancelar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /confirmar código/i })).toBeInTheDocument();
  });

  it('errar 3 vezes encerra a sessao em vez de deixa-la meio-aberta', async () => {
    verify.mockResolvedValue({ data: null, error: { message: 'Invalid TOTP code entered' } });
    const { onVerificado, onCancelar } = renderDesafio();

    for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
      digitar('000000');
      fireEvent.click(screen.getByRole('button', { name: /confirmar código/i }));
      if (tentativa < 3) {
        await waitFor(() => expect(screen.getByText(/Código inválido ou expirado/i)).toBeInTheDocument());
      }
    }

    await waitFor(() => expect(onCancelar).toHaveBeenCalled());
    expect(onVerificado).not.toHaveBeenCalled();
  });

  it('fator que nao e TOTP: explica e nao gasta tentativa nem derruba a sessao', async () => {
    // Fator verificado de outro tipo: o portao liga pelo AAL, mas `verifyMFA`
    // nao acha TOTP. Repetir nao resolve, entao a tela nao pode sair em loop.
    listFactors.mockResolvedValue({ data: { totp: [], all: [{ id: 'f9' }] }, error: null });
    const { onVerificado, onCancelar } = renderDesafio();

    for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
      digitar('123456');
      fireEvent.click(screen.getByRole('button', { name: /confirmar código/i }));
      await waitFor(() =>
        expect(screen.getByText(/não sabe validar/i)).toBeInTheDocument()
      );
    }

    expect(onCancelar).not.toHaveBeenCalled();
    expect(onVerificado).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /voltar para o login/i })).toBeInTheDocument();
  });

  it('desistir chama o encerramento da sessao', async () => {
    const { onCancelar } = renderDesafio();

    fireEvent.click(screen.getByRole('button', { name: /voltar para o login/i }));

    await waitFor(() => expect(onCancelar).toHaveBeenCalled());
    expect(verify).not.toHaveBeenCalled();
  });
});
