import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useDevolucoes } from '../useDevolucoes';

// QA J8-05: a empresa era resolvida DEPOIS do insert do cabecalho, dentro do
// `.map()` que monta os itens, e `resolverTenantId` LANCA quando nao ha empresa
// (src/lib/tenant.ts:16). O throw ia direto para o catch do fim, que so mostra
// toast -- o `delete` de desfazer nunca rodava, porque vive dentro do
// `if (itensError)`. O cabecalho entrava mesmo sem empresa no cliente, porque
// `tenant_id: tenantId || organizationId` aceita null e o gatilho BEFORE INSERT
// `a_fill_tenant_id` preenche a partir de user_tenants/profiles.
//
// Medido em producao: `devolucoes` com 3 linhas e `devolucao_itens` com 0 --
// tres devolucoes orfas somando R$ 4.481,25, com valor_total cheio e zero itens.

const h = vi.hoisted(() => ({
  temEmpresa: true,
  inseridosEmDevolucoes: [] as Array<Record<string, unknown>>,
  inseridosEmItens: [] as Array<Record<string, unknown>>,
  apagadosDeDevolucoes: [] as string[],
  erroNosItens: null as null | { message: string },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    organizationId: h.temEmpresa ? 'org-1' : null,
    tenantId: h.temEmpresa ? 'tenant-1' : null,
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));

vi.mock('@/integrations/supabase/client', () => {
  const from = (tabela: string) => {
    const api: Record<string, unknown> = {};
    Object.assign(api, {
      select: () => api,
      order: () => Promise.resolve({ data: [], error: null, count: 0 }),
      eq: (_c: string, v: unknown) => {
        if (tabela === 'devolucoes' && (api as { _delete?: boolean })._delete) {
          h.apagadosDeDevolucoes.push(String(v));
        }
        return Promise.resolve({ data: [], error: null });
      },
      in: () => Promise.resolve({ data: [], error: null }),
      limit: () => api,
      range: () => Promise.resolve({ data: [], error: null, count: 0 }),
      delete: () => {
        (api as { _delete?: boolean })._delete = true;
        return api;
      },
      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        if (tabela === 'devolucoes') {
          h.inseridosEmDevolucoes.push(payload as Record<string, unknown>);
          return {
            select: () => ({ single: () => Promise.resolve({ data: { id: 'dev-1' }, error: null }) }),
          };
        }
        if (Array.isArray(payload)) h.inseridosEmItens.push(...payload);
        return {
          select: () => Promise.resolve({
            data: h.erroNosItens ? null : (payload as Array<Record<string, unknown>>).map((_, idx) => ({ id: `item-${idx}` })),
            error: h.erroNosItens,
          }),
        };
      },
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok),
    });
    return api;
  };
  return { supabase: { from, rpc: () => Promise.resolve({ data: 'DEV-001', error: null }) } };
});

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const criar = async () => {
  const { result } = renderHook(() => useDevolucoes(), { wrapper });
  let retorno: unknown;
  await act(async () => {
    retorno = await result.current.createDevolucao({
      pedido_id: 'ped-1',
      fornecedor_id: 'for-1',
      motivo: 'avaria',
      itens: [{ pedido_item_id: 'it-1', descricao: 'Caneca', quantidade: 2, valor_unitario: 10 }],
    } as never);
  });
  return retorno;
};

describe('useDevolucoes - nao deixa devolucao orfa (QA J8-05)', () => {
  beforeEach(() => {
    h.temEmpresa = true;
    h.inseridosEmDevolucoes.length = 0;
    h.inseridosEmItens.length = 0;
    h.apagadosDeDevolucoes.length = 0;
    h.erroNosItens = null;
  });

  it('sem empresa vinculada, NAO grava o cabecalho', async () => {
    h.temEmpresa = false;

    const retorno = await criar();

    expect(retorno).toBeNull();
    expect(h.inseridosEmDevolucoes).toHaveLength(0);
    expect(h.inseridosEmItens).toHaveLength(0);
  });

  it('com empresa, grava cabecalho e itens com o mesmo tenant', async () => {
    const retorno = await criar();

    expect(retorno).not.toBeNull();
    expect(h.inseridosEmDevolucoes).toHaveLength(1);
    expect(h.inseridosEmDevolucoes[0].tenant_id).toBe('tenant-1');
    expect(h.inseridosEmItens).toHaveLength(1);
    expect(h.inseridosEmItens[0].tenant_id).toBe('tenant-1');
  });

  it('se os itens falharem, o cabecalho e desfeito', async () => {
    h.erroNosItens = { message: 'RLS negou' };

    const retorno = await criar();

    expect(retorno).toBeNull();
    expect(h.apagadosDeDevolucoes).toContain('dev-1');
  });
});
