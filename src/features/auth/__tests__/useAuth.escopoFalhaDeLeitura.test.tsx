/**
 * J13-09, revisao de escopo: a falha de LEITURA dos dados da conta vira
 * `erroDadosDaConta`, e a ProtectedRoute bloqueia TODAS as rotas nesse estado
 * (ProtectedRoute.tsx:113). Logo, so pode entrar nesse estado a falha das duas
 * leituras que definem o vinculo de empresa: `profiles` e `current_tenant_id()`.
 *
 * Erro em `user_roles` ou em `user_tenants` nao tem nada a ver com vinculo de
 * empresa e sempre degradou de forma parcial (papel nulo barra apenas as rotas
 * com papel exigido; lista de empresas vazia some do seletor do topo). Jogar as
 * quatro leituras no mesmo estado trancava o usuario fora do sistema inteiro por
 * uma falha transitoria de leitura secundaria.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';

type Resposta = { data: unknown; error: { message: string } | null };

const { respostas } = vi.hoisted(() => ({
  respostas: {
    profiles: { data: { user_id: 'u1', current_organization_id: 'org-1' }, error: null } as Resposta,
    user_roles: { data: { role: 'comprador' }, error: null } as Resposta,
    user_tenants: { data: [], error: null } as Resposta,
    current_tenant_id: { data: 't1', error: null } as Resposta,
  },
}));

vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const paraTabela = (tabela: keyof typeof respostas) => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'limit']) chain[m] = vi.fn(() => chain);
    chain.maybeSingle = vi.fn(() => Promise.resolve(respostas[tabela]));
    chain.single = chain.maybeSingle;
    // `user_tenants` e aguardado direto depois do `.eq(...)`, sem maybeSingle.
    chain.then = (ok: (v: Resposta) => unknown) => Promise.resolve(respostas[tabela]).then(ok);
    return chain;
  };
  return {
    supabase: {
      auth: {
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        getSession: vi.fn(() =>
          Promise.resolve({ data: { session: { user: { id: 'u1', email: 'u1@x.com' } } }, error: null }),
        ),
        getUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'u1' } }, error: null })),
        signOut: vi.fn(),
        mfa: {
          listFactors: vi.fn(() => Promise.resolve({ data: { totp: [], all: [] }, error: null })),
          getAuthenticatorAssuranceLevel: vi.fn(() =>
            Promise.resolve({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }),
          ),
        },
      },
      from: vi.fn((tabela: string) => paraTabela(tabela as keyof typeof respostas)),
      rpc: vi.fn(() => Promise.resolve(respostas.current_tenant_id)),
      channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })), subscribe: vi.fn() })),
      removeChannel: vi.fn(),
    },
  };
});

import { useAuth, AuthProvider } from '@/features/auth';

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe('useAuth — so a falha do vinculo de empresa bloqueia as rotas', () => {
  beforeEach(() => {
    respostas.profiles = { data: { user_id: 'u1', current_organization_id: 'org-1' }, error: null };
    respostas.user_roles = { data: { role: 'comprador' }, error: null };
    respostas.user_tenants = { data: [], error: null };
    respostas.current_tenant_id = { data: 't1', error: null };
  });

  it('falha ao ler o papel degrada: papel nulo, sem bloquear todas as rotas', async () => {
    respostas.user_roles = { data: null, error: { message: 'permission denied for table user_roles' } };

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.tenantId).toBe('t1'));

    expect(result.current.erroDadosDaConta).toBeNull();
    expect(result.current.role).toBeNull();
  });

  it('falha ao ler as empresas disponiveis nao bloqueia as rotas', async () => {
    respostas.user_tenants = { data: null, error: { message: 'timeout' } };

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.tenantId).toBe('t1'));

    expect(result.current.erroDadosDaConta).toBeNull();
  });

  it('falha ao ler o perfil bloqueia e diz que foi o perfil', async () => {
    respostas.profiles = { data: null, error: { message: 'network error' } };

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.erroDadosDaConta).not.toBeNull());

    expect(result.current.erroDadosDaConta).toContain('perfil');
  });

  it('falha ao ler a empresa atual bloqueia e diz que foi a empresa', async () => {
    respostas.current_tenant_id = { data: null, error: { message: 'rpc failed' } };

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.erroDadosDaConta).not.toBeNull());

    expect(result.current.erroDadosDaConta).toContain('empresa');
  });
});
