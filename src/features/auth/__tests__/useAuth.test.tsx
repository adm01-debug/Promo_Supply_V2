import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAuth, AuthProvider } from '@/features/auth';
import { ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

// QA-043 (AUT-08): useAuth avisa quando a sessao expira, mas nao quando o
// proprio usuario pediu para sair.
let authCallback: ((event: string, session: unknown) => void) | null = null;

vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

// Mock Supabase
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
        authCallback = cb;
        return {
          data: { subscription: { unsubscribe: vi.fn() } },
        };
      }),
      getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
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

const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authCallback = null;
  });

  it('should throw error when used outside AuthProvider', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used within an AuthProvider');
    consoleSpy.mockRestore();
  });

  it('should provide initial loading state', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('should sign in successfully', async () => {
    const mockSession = { user: { id: '123', email: 'test@example.com' } };
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(
      { data: mockSession, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      const response = await result.current.signIn('test@example.com', 'password');
      expect(response.error).toBeNull();
    });

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password',
    });
  });

  it('should sign out successfully', async () => {
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signOut();
    });

    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  it('avisa que a sessao expirou quando o SIGNED_OUT nao foi pedido pelo usuario', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      authCallback?.('SIGNED_OUT', null);
    });

    expect(toast.warning).toHaveBeenCalledWith(
      'Sua sessao expirou. Entre novamente para continuar.',
      { id: 'sessao-expirada' },
    );
  });

  it('nao avisa sessao expirada quando o proprio usuario clicou em sair', async () => {
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signOut();
      authCallback?.('SIGNED_OUT', null);
    });

    expect(toast.warning).not.toHaveBeenCalled();
  });
describe('useAuth - hasRole (L08 G13)', () => {
  const mockSupabaseAdmin = () => {
    const client = vi.mocked(supabase);
    const authMock = client.auth as unknown as Record<string, ReturnType<typeof vi.fn>>;
    authMock.getSession.mockResolvedValue({ data: { session: { user: { id: 'u-admin' } } }, error: null });
    authMock.onAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
      authCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    client.from = vi.fn((tabela: string) => {
      const resultado =
        tabela === 'user_roles'
          ? { data: { role: 'admin' }, error: null }
          : tabela === 'profiles'
            ? { data: { user_id: 'u-admin', full_name: 'Admin' }, error: null }
            : { data: [], error: null };
      const builder: Record<string, unknown> = {};
      builder['select'] = vi.fn(() => builder);
      builder['eq'] = vi.fn(() => builder);
      builder['maybeSingle'] = vi.fn(() => Promise.resolve(resultado));
      const thenable = (onFulfilled?: (v: unknown) => unknown) => Promise.resolve(resultado).then(onFulfilled);
      builder['then'] = thenable;
      return builder;
    }) as unknown as typeof client.from;
  };

  beforeEach(() => {
    mockSupabaseAdmin();
  });

  it('admin entra em rota de papel do sistema', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.role).toBe('admin'));

    expect(result.current.hasRole('buyer')).toBe(true);
    expect(result.current.hasRole(['finance', 'viewer'])).toBe(true);
  });

  it('admin nao vira fornecedor em rota que exige supplier', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.role).toBe('admin'));

    expect(result.current.hasRole('supplier')).toBe(false);
  });
});
});
