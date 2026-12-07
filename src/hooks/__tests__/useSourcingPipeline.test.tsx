import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAlterarStatusProjeto, useExcluirSaving, useSalvarProjeto, useSalvarSaving } from '../useSourcingPipeline';
import { useSalvarEstrategia } from '../useCategoryStrategies';

const h = vi.hoisted(() => ({
  auth: { organizationId: 'org-1' as string | null, tenantId: 'ten-1' as string | null },
  afetadas: [{ id: 'x' }] as { id: string }[],
  operacoes: [] as { op: string; tabela: string; valores?: unknown; id?: string }[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/auth', () => ({ useAuth: () => h.auth }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      let op = '';
      let valores: unknown;
      let id: string | undefined;
      const c: Record<string, unknown> = {};
      c.insert = (v: unknown) => { op = 'insert'; valores = v; return c; };
      c.update = (v: unknown) => { op = 'update'; valores = v; return c; };
      c.delete = () => { op = 'delete'; return c; };
      c.select = () => c;
      c.eq = (_col: string, v: string) => { id = v; return c; };
      c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => {
        h.operacoes.push({ op, tabela, valores, id });
        return Promise.resolve({ data: h.afetadas, error: null }).then(ok, ko);
      };
      return c;
    },
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  h.auth = { organizationId: 'org-1', tenantId: 'ten-1' };
  h.afetadas = [{ id: 'x' }];
  h.operacoes = [];
  vi.clearAllMocks();
});

const projeto = {
  title: 'Embalagens 2027', category_id: null, status: 'planning' as const,
  target_saving_pct: 10, estimated_spend: 1000, description: null,
};
const saving = {
  title: 'Frete', type: 'negotiated' as const, project_id: null,
  baseline_value: 100, negotiated_value: 80, realized_date: null,
};

describe('escrita do pipeline de sourcing', () => {
  it('projeto novo e gravado com o tenant do usuario', async () => {
    const { result } = renderHook(() => useSalvarProjeto(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ payload: projeto }); });

    expect(h.operacoes).toEqual([
      { op: 'insert', tabela: 'sourcing_projects', valores: { ...projeto, tenant_id: 'ten-1' }, id: undefined },
    ]);
    expect(h.toast.success).toHaveBeenCalledWith('Projeto de sourcing criado');
  });

  it('sem tenant nem organizacao falha em vez de gravar linha sem empresa', async () => {
    h.auth = { organizationId: null, tenantId: null };
    const { result } = renderHook(() => useSalvarProjeto(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ payload: projeto }).catch(() => undefined); });

    expect(h.operacoes).toEqual([]);
    expect(h.toast.error).toHaveBeenCalledWith('Sua sessão não está vinculada a nenhuma empresa');
  });

  it('editar atualiza pelo id e nunca reenvia tenant_id', async () => {
    const { result } = renderHook(() => useSalvarProjeto(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ id: 'p1', payload: projeto }); });

    expect(h.operacoes).toEqual([{ op: 'update', tabela: 'sourcing_projects', valores: projeto, id: 'p1' }]);
  });

  it('arquivar grava status cancelled; RLS que filtra em silencio vira erro', async () => {
    const { result } = renderHook(() => useAlterarStatusProjeto(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ id: 'p1', status: 'cancelled' }); });
    expect(h.operacoes[0]).toMatchObject({ op: 'update', valores: { status: 'cancelled' }, id: 'p1' });
    expect(h.toast.success).toHaveBeenCalledWith('Projeto arquivado');

    h.afetadas = [];
    await act(async () => { await result.current.mutateAsync({ id: 'p1', status: 'backlog' }).catch(() => undefined); });
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para alterar este projeto'));
  });

  it('saving novo nao envia actual_saving e leva o tenant', async () => {
    const { result } = renderHook(() => useSalvarSaving(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ payload: saving }); });

    const gravado = h.operacoes[0].valores as Record<string, unknown>;
    expect(h.operacoes[0]).toMatchObject({ op: 'insert', tabela: 'savings_tracker' });
    expect(gravado.tenant_id).toBe('ten-1');
    expect('actual_saving' in gravado).toBe(false);
  });

  it('excluir saving filtrado pelo RLS nao anuncia sucesso', async () => {
    h.afetadas = [];
    const { result } = renderHook(() => useExcluirSaving(), { wrapper });
    await act(async () => { await result.current.mutateAsync('s1').catch(() => undefined); });

    expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para excluir este saving');
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});

describe('escrita da matriz de Kraljic', () => {
  const estrategia = {
    categoria_id: 'cat-1', kraljic_quadrant: 'strategic' as const, spend_impact: 'high' as const,
    risk_level: 'critical' as const, strategy_description: null,
  };

  it('estrategia nova leva organization_id (exigido pela policy) e tenant_id', async () => {
    const { result } = renderHook(() => useSalvarEstrategia(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ payload: estrategia }); });

    expect(h.operacoes[0]).toMatchObject({ op: 'insert', tabela: 'category_strategies' });
    expect(h.operacoes[0].valores).toMatchObject({ ...estrategia, organization_id: 'org-1', tenant_id: 'ten-1' });
  });

  it('editar filtrado pelo RLS vira erro', async () => {
    h.afetadas = [];
    const { result } = renderHook(() => useSalvarEstrategia(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ id: 'e1', payload: estrategia }).catch(() => undefined); });

    expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para alterar esta estratégia');
  });
});
