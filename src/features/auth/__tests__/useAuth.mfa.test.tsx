import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { useAuth, AuthProvider } from '@/features/auth';
import { supabase } from '@/integrations/supabase/client';

// Fix MFA: o cadastro de TOTP ja existia (MFASettings), mas o login entrava so
// com e-mail e senha. Estes testes travam o contrario: sessao aal1 de quem tem
// fator verificado nao conta como login concluido.
let authCallback: ((event: string, session: unknown) => void) | null = null;
let sessaoInicial: unknown = null;

const sessaoFake = {
  user: { id: 'u1', email: 'dono@promo.com' },
  expires_at: Math.floor(Date.now() / 1000) + 3600,
};

vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
        authCallback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      getSession: vi.fn(() => Promise.resolve({ data: { session: sessaoInicial }, error: null })),
      signInWithPassword: vi.fn(() => Promise.resolve({ data: { session: sessaoFake }, error: null })),
      signUp: vi.fn(),
      signOut: vi.fn(() => Promise.resolve({ error: null })),
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn(() =>
          Promise.resolve({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null })
        ),
      },
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
    })),
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
  },
}));

const aal = (currentLevel: string, nextLevel: string) =>
  vi.mocked(supabase.auth.mfa.getAuthenticatorAssuranceLevel).mockResolvedValue({
    data: { currentLevel, nextLevel, currentAuthenticationMethods: [] },
    error: null,
  } as unknown as Awaited<ReturnType<typeof supabase.auth.mfa.getAuthenticatorAssuranceLevel>>);

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe('useAuth: segundo fator no login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authCallback = null;
    sessaoInicial = null;
    window.localStorage.clear();
    aal('aal1', 'aal1');
  });

  it('usuario sem fator entra normalmente (nada de passo extra)', async () => {
    aal('aal1', 'aal1');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      const resposta = await result.current.signIn('dono@promo.com', 'senha-certa');
      expect(resposta.error).toBeNull();
      expect(resposta.mfaPendente).toBe(false);
    });

    expect(result.current.mfaPendente).toBe(false);
  });

  it('usuario com fator verificado nao conclui o login sem o codigo', async () => {
    aal('aal1', 'aal2');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      const resposta = await result.current.signIn('dono@promo.com', 'senha-certa');
      expect(resposta.error).toBeNull();
      expect(resposta.mfaPendente).toBe(true);
    });

    expect(result.current.mfaPendente).toBe(true);
  });

  it('codigo errado mantem a sessao retida: revalidar com aal1 nao libera o app', async () => {
    aal('aal1', 'aal2');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signIn('dono@promo.com', 'senha-certa');
    });
    expect(result.current.mfaPendente).toBe(true);

    // `verify` recusou o codigo: o AAL continua em aal1.
    await act(async () => {
      await result.current.revalidarMfa();
    });
    expect(result.current.mfaPendente).toBe(true);
  });

  it('codigo aceito sobe para aal2 e libera o app', async () => {
    aal('aal1', 'aal2');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signIn('dono@promo.com', 'senha-certa');
    });
    expect(result.current.mfaPendente).toBe(true);

    aal('aal2', 'aal2');
    await act(async () => {
      await result.current.revalidarMfa();
    });
    expect(result.current.mfaPendente).toBe(false);
  });

  it('recarregar a pagina no meio do passo nao abre o app', async () => {
    sessaoInicial = sessaoFake;
    aal('aal1', 'aal2');

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.mfaPendente).toBe(true);
  });

  it('desistir do passo encerra a sessao em vez de deixa-la meio-aberta', async () => {
    aal('aal1', 'aal2');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signIn('dono@promo.com', 'senha-certa');
    });
    expect(result.current.mfaPendente).toBe(true);

    await act(async () => {
      await result.current.signOut();
    });

    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(result.current.mfaPendente).toBe(false);
  });

  it('MFA_CHALLENGE_VERIFIED do Supabase encerra o passo', async () => {
    aal('aal1', 'aal2');
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signIn('dono@promo.com', 'senha-certa');
    });
    expect(result.current.mfaPendente).toBe(true);

    await act(async () => {
      authCallback?.('MFA_CHALLENGE_VERIFIED', sessaoFake);
    });

    expect(result.current.mfaPendente).toBe(false);
  });

  it('falha ao ler o AAL nao tranca quem nao tem fator', async () => {
    vi.mocked(supabase.auth.mfa.getAuthenticatorAssuranceLevel).mockResolvedValue({
      data: null,
      error: { message: 'network' },
    } as unknown as Awaited<ReturnType<typeof supabase.auth.mfa.getAuthenticatorAssuranceLevel>>);

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      const resposta = await result.current.signIn('dono@promo.com', 'senha-certa');
      expect(resposta.mfaPendente).toBe(false);
    });

    expect(result.current.mfaPendente).toBe(false);
  });
});
