import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Auditoria 05/12 item #4: a trava de orcamento passou a existir no banco
// (trigger `guard_solicitacao_exige_orcamento`, migration 20261205120000) e
// recusa o INSERT com P0001. Este teste garante que o P0001 nao vira sucesso
// nem estoura cru na cara do usuario: o motivo do saldo tem que aparecer.

const h = vi.hoisted(() => ({
  inserir: vi.fn(),
  erro: vi.fn(),
  sucesso: vi.fn(),
  criarWorkflow: vi.fn(async () => ({ id: 'wf-1' })),
  logCreate: vi.fn(async () => undefined),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'compras@empresa.com' },
    organizationId: 'org-1',
    loading: false,
  }),
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({
  useApprovalWorkflow: () => ({ createWorkflow: h.criarWorkflow }),
}));
vi.mock('@/services/auditService', () => ({
  auditHelpers: { logCreate: h.logCreate },
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: h.sucesso, error: h.erro, warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/paginatedFetch', () => ({ fetchAllRows: vi.fn(async () => []) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    // A pre-checagem da tela responde "tem saldo": o teste quer provar que a
    // decisao final e do banco (trigger), nao do toast do navegador.
    rpc: vi.fn(async (fn: string) =>
      fn === 'check_budget_availability'
        ? { data: { available: true, has_budget: true, message: 'Saldo disponivel' }, error: null }
        : { data: 'SOL-0001', error: null }),
    from: vi.fn(() => ({
      insert: () => ({ select: () => ({ single: async () => h.inserir() }) }),
      select: vi.fn(() => ({ eq: vi.fn(() => ({ data: [], error: null })) })),
    })),
  },
}));

import { useSolicitacoes } from '../useSolicitacoes';

const entrada = {
  titulo: 'Compra acima do teto',
  tipo: 'produto',
  prioridade: 'media' as const,
  valor_estimado: 2000,
  quantidade: 1,
  unidade: 'un',
  cost_center_id: '5c0f5b64-0000-4000-8000-000000000001',
};

function wrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

async function criar() {
  const { result } = renderHook(() => useSolicitacoes(), { wrapper: wrapper() });
  let retorno: unknown;
  await act(async () => {
    retorno = await result.current.createSolicitacao(entrada as never);
  });
  return retorno;
}

beforeEach(() => {
  h.inserir.mockReset();
  h.erro.mockClear();
  h.sucesso.mockClear();
  h.criarWorkflow.mockClear();
  h.logCreate.mockClear();
});

afterEach(() => {
  cleanup();
});

describe('trava de orcamento do banco (item #4)', () => {
  it('P0001 do trigger vira toast com o motivo e nao devolve solicitacao', async () => {
    h.inserir.mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'orcamento_insuficiente: Saldo insuficiente no centro de custo Compras. Disponivel: 500' },
    });

    const retorno = await criar();

    expect(retorno).toBeNull();
    expect(h.erro).toHaveBeenCalledWith('Saldo insuficiente no centro de custo Compras. Disponivel: 500');
    expect(h.sucesso).not.toHaveBeenCalled();
    expect(h.criarWorkflow).not.toHaveBeenCalled();
    expect(h.logCreate).not.toHaveBeenCalled();
  });

  it('erro que nao e de orcamento nao vira "saldo insuficiente"', async () => {
    h.inserir.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate key value' } });

    const retorno = await criar();

    expect(retorno).toBeNull();
    expect(h.erro).toHaveBeenCalledTimes(1);
    expect(String(h.erro.mock.calls[0][0])).toContain('Erro ao criar solicita\u00e7\u00e3o');
    expect(String(h.erro.mock.calls[0][0])).not.toMatch(/Saldo insuficiente/i);
  });
});
