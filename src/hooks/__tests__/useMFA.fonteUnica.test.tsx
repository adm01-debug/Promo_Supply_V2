import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { useMFA } from '../useMFA';

// Fix MFA: com o portao de login ligado, "esta ativo?" tem de sair da MESMA
// fonte que o portao (fatores verificados em auth.mfa_factors). O espelho em
// public.mfa_settings divergia em silencio (upsert sem onConflict batia na
// UNIQUE(user_id) e o erro era engolido) e a tela de Seguranca escondia o
// botao Desativar — usuario com o portao ligado e sem saida.

const h = vi.hoisted(() => ({
  fatores: [] as Array<{ id: string; factor_type: string; status: string }>,
  erroListFactors: null as null | { message: string },
  erroUnenroll: null as null | { message: string },
  erroUpsert: null as null | { message: string },
  espelho: null as null | Record<string, unknown>,
  upsertChamadas: [] as Array<{ linha: unknown; opcoes: unknown }>,
  unenrolled: [] as string[],
  updates: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'dono@promo.com' } }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/mfaSessao', () => ({
  sessaoExigeSegundoFator: vi.fn(() => Promise.resolve(false)),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      mfa: {
        listFactors: vi.fn(() =>
          Promise.resolve(
            h.erroListFactors
              ? { data: null, error: h.erroListFactors }
              : {
                  data: {
                    all: h.fatores,
                    totp: h.fatores.filter((f) => f.factor_type === 'totp' && f.status === 'verified'),
                  },
                  error: null,
                }
          )
        ),
        unenroll: vi.fn(({ factorId }: { factorId: string }) => {
          h.unenrolled.push(factorId);
          return Promise.resolve({ data: null, error: h.erroUnenroll });
        }),
        challenge: vi.fn(() => Promise.resolve({ data: { id: 'c1' }, error: null })),
        verify: vi.fn(() => Promise.resolve({ data: { access_token: 'aal2' }, error: null })),
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: h.espelho, error: null }) }),
      }),
      upsert: (linha: unknown, opcoes: unknown) => {
        h.upsertChamadas.push({ linha, opcoes });
        return Promise.resolve({ data: null, error: h.erroUpsert });
      },
      update: (linha: Record<string, unknown>) => {
        h.updates.push(linha);
        return { eq: () => Promise.resolve({ data: null, error: null }) };
      },
    }),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

const fatorVerificado = { id: 'f1', factor_type: 'totp', status: 'verified' };

describe('useMFA: fonte unica do estado de 2FA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.fatores = [];
    h.erroListFactors = null;
    h.erroUnenroll = null;
    h.erroUpsert = null;
    h.espelho = null;
    h.upsertChamadas = [];
    h.unenrolled = [];
    h.updates = [];
  });

  it('espelho dizendo false com fator verificado = ATIVO (o botao Desativar existe)', async () => {
    h.fatores = [fatorVerificado];
    h.espelho = { id: 'e1', user_id: 'u1', mfa_enabled: false, mfa_method: 'totp' };

    const { result } = renderHook(() => useMFA(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isMFAEnabled).toBe(true);
    expect(result.current.mfaSettings?.mfa_enabled).toBe(false);
  });

  it('espelho dizendo true sem fator nenhum = INATIVO (espelho orfao nao prende)', async () => {
    h.fatores = [];
    h.espelho = { id: 'e1', user_id: 'u1', mfa_enabled: true, mfa_method: 'totp' };

    const { result } = renderHook(() => useMFA(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isMFAEnabled).toBe(false);
  });

  it('fator verificado de outro tipo (webauthn) tambem conta: o AAL sobe por ele', async () => {
    h.fatores = [{ id: 'f9', factor_type: 'webauthn', status: 'verified' }];

    const { result } = renderHook(() => useMFA(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isMFAEnabled).toBe(true);
  });

  it('fator ainda nao verificado nao liga o 2FA', async () => {
    h.fatores = [{ id: 'f2', factor_type: 'totp', status: 'unverified' }];

    const { result } = renderHook(() => useMFA(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isMFAEnabled).toBe(false);
  });

  it('falha ao ler os fatores e erro, nao "inativo"', async () => {
    h.erroListFactors = { message: 'network' };

    const { result } = renderHook(() => useMFA(), { wrapper });

    await waitFor(() => expect(result.current.erroFatores).not.toBeNull());
    expect(result.current.erroFatores?.message).toBe('network');
    expect(result.current.isMFAEnabled).toBe(false);
  });

  it('cadastro grava o espelho resolvendo o conflito por user_id', async () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.verifyEnrollment.mutateAsync({ factorId: 'f1', code: '123456' });
    });

    expect(h.upsertChamadas).toHaveLength(1);
    expect(h.upsertChamadas[0].opcoes).toEqual({ onConflict: 'user_id' });
  });

  it('cadastro nao morre se o espelho falhar (o fator ja esta verificado)', async () => {
    h.erroUpsert = { message: 'duplicate key value violates unique constraint' };
    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.verifyEnrollment.mutateAsync({ factorId: 'f1', code: '123456' })
      ).resolves.toBeTruthy();
    });
  });

  it('desativar remove todos os fatores, inclusive os nao verificados', async () => {
    h.fatores = [
      fatorVerificado,
      { id: 'f2', factor_type: 'totp', status: 'unverified' },
      { id: 'f3', factor_type: 'webauthn', status: 'verified' },
    ];
    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.disableMFA.mutateAsync();
    });

    expect(h.unenrolled).toEqual(['f1', 'f2', 'f3']);
    expect(h.updates[0]).toMatchObject({ mfa_enabled: false });
  });

  it('unenroll que falha nao pode anunciar "desativado" nem mexer no espelho', async () => {
    h.fatores = [fatorVerificado];
    h.erroUnenroll = { message: 'AAL2 required' };
    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(result.current.disableMFA.mutateAsync()).rejects.toThrow(/AAL2/);
    });

    expect(h.updates).toHaveLength(0);
  });
});
