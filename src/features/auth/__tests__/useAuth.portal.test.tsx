import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { useAuth, AuthProvider } from '@/features/auth';
import { supabase } from '@/integrations/supabase/client';

// Portal do fornecedor: a conta `supplier` nao tem privilegio em tabela nenhuma.
const sessao = { user: { id: 'f1', email: 'vendas@forn.com', role: 'supplier' } };
let authCallback: ((event: string, session: unknown) => void) | null = null;

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
        authCallback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      getSession: vi.fn(() => Promise.resolve({ data: { session: sessao }, error: null })),
      mfa: { getAuthenticatorAssuranceLevel: vi.fn(() => Promise.resolve({ data: null, error: null })) },
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe('useAuth com a conta do portal do fornecedor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('vira papel supplier sem ler tabela nem registrar sessao ativa', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.role).toBe('supplier');
    expect(result.current.profile).toBeNull();
    expect(result.current.tenantId).toBeNull();
    expect(result.current.erroDadosDaConta).toBeNull();

    await act(async () => {
      authCallback?.('SIGNED_IN', sessao);
      await new Promise((r) => setTimeout(r, 10));
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(supabase.from).not.toHaveBeenCalled();
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(result.current.hasRole(['admin', 'coordinator', 'buyer'])).toBe(false);
  });
});
