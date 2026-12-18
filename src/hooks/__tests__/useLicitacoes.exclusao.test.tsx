/**
 * Exclusao de licitacao: as FKs de licitacao_propostas/licitacao_lances sao ON DELETE CASCADE
 * e nao ha trigger de DELETE, entao a trava e do front e tem de falhar fechado.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Resp = { data?: unknown; error?: { message: string } | null; count?: number | null };

const toastError = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());
const banco = vi.hoisted(() => ({
  propostas: { count: 0 } as { count: number | null; error?: { message: string } },
  lances: { count: 0 } as { count: number | null; error?: { message: string } },
  vencedoras: { count: 0 } as { count: number | null; error?: { message: string } },
  licitacao: { data: { status: 'rascunho', fornecedor_vencedor_id: null } } as {
    data: { status: string; fornecedor_vencedor_id: string | null } | null;
  },
  deleteResp: { data: [{ id: 'l1' }], error: null } as Resp,
  deletes: 0,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 'o1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: toastError, success: toastSuccess, warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/realtime', () => ({ abrirCanalPostgres: vi.fn() }));
vi.mock('@/lib/tenant', () => ({ resolverTenantId: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => {
  function builder(tabela: string) {
    const filtros: Record<string, unknown> = {};
    let modo: 'select' | 'delete' = 'select';
    const q: Record<string, unknown> = {
      select: () => q,
      delete: () => { modo = 'delete'; banco.deletes += 1; return q; },
      eq: (c: string, v: unknown) => { filtros[c] = v; return q; },
      maybeSingle: () => Promise.resolve({ ...banco.licitacao, error: null }),
      then: (ok: (r: Resp) => unknown, ko?: (e: unknown) => unknown) => {
        let r: Resp;
        if (modo === 'delete') r = banco.deleteResp;
        else if (tabela === 'licitacao_lances') r = { error: null, ...banco.lances };
        else if (filtros.vencedora === true) r = { error: null, ...banco.vencedoras };
        else r = { error: null, ...banco.propostas };
        return Promise.resolve(r).then(ok, ko);
      },
    };
    return q;
  }
  return { supabase: { from: (t: string) => builder(t), rpc: vi.fn() } };
});

import { useLicitacoes, contarDependentesLicitacao, motivoBloqueioExclusao } from '../useLicitacoes';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  toastError.mockClear();
  toastSuccess.mockClear();
  banco.propostas = { count: 3 };
  banco.lances = { count: 0 };
  banco.vencedoras = { count: 0 };
  banco.licitacao = { data: { status: 'rascunho', fornecedor_vencedor_id: null } };
  banco.deleteResp = { data: [{ id: 'l1' }], error: null };
  banco.deletes = 0;
});

describe('contarDependentesLicitacao', () => {
  it('conta propostas e lances e le status/vencedor', async () => {
    banco.lances = { count: 2 };
    const d = await contarDependentesLicitacao('l1');
    expect(d).toEqual({ propostas: 3, lances: 2, homologada: false, temVencedor: false });
  });

  it('falha fechado quando uma contagem devolve erro', async () => {
    banco.propostas = { count: null, error: { message: 'rls' } };
    await expect(contarDependentesLicitacao('l1')).rejects.toMatchObject({ message: 'rls' });
  });

  it('falha fechado quando a contagem vem nula sem erro', async () => {
    banco.lances = { count: null };
    await expect(contarDependentesLicitacao('l1')).rejects.toThrow(/conferir/);
  });
});

describe('motivoBloqueioExclusao', () => {
  it('bloqueia homologada ou com vencedor; libera o resto', () => {
    expect(motivoBloqueioExclusao({ propostas: 1, lances: 0, homologada: true, temVencedor: false })).toMatch(/homologada/);
    expect(motivoBloqueioExclusao({ propostas: 1, lances: 0, homologada: false, temVencedor: true })).toMatch(/vencedora/);
    expect(motivoBloqueioExclusao({ propostas: 1, lances: 0, homologada: false, temVencedor: false })).toBeNull();
  });
});

describe('deleteLicitacao', () => {
  it('apaga licitacao sem vencedor e confirma', async () => {
    const { result } = renderHook(() => useLicitacoes(), { wrapper });
    let ok = false;
    await act(async () => { ok = await result.current.deleteLicitacao('l1'); });
    expect(ok).toBe(true);
    expect(banco.deletes).toBe(1);
    expect(toastSuccess).toHaveBeenCalled();
  });

  it('NAO apaga licitacao homologada', async () => {
    banco.licitacao = { data: { status: 'homologada', fornecedor_vencedor_id: 'f1' } };
    const { result } = renderHook(() => useLicitacoes(), { wrapper });
    let ok = true;
    await act(async () => { ok = await result.current.deleteLicitacao('l1'); });
    expect(ok).toBe(false);
    expect(banco.deletes).toBe(0);
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/homologada/));
  });

  it('NAO apaga quando a contagem de dependentes falha', async () => {
    banco.propostas = { count: null, error: { message: 'rede' } };
    const { result } = renderHook(() => useLicitacoes(), { wrapper });
    let ok = true;
    await act(async () => { ok = await result.current.deleteLicitacao('l1'); });
    expect(ok).toBe(false);
    expect(banco.deletes).toBe(0);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('rede'));
  });

  it('nao declara sucesso quando o delete remove 0 linhas', async () => {
    banco.deleteResp = { data: [], error: null };
    const { result } = renderHook(() => useLicitacoes(), { wrapper });
    let ok = true;
    await act(async () => { ok = await result.current.deleteLicitacao('l1'); });
    expect(ok).toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('trata erro do banco no delete', async () => {
    banco.deleteResp = { data: null, error: { message: 'fk violation' } };
    const { result } = renderHook(() => useLicitacoes(), { wrapper });
    let ok = true;
    await act(async () => { ok = await result.current.deleteLicitacao('l1'); });
    expect(ok).toBe(false);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('fk violation'));
  });
});
