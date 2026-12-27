/**
 * QA J3-24: aprovar compra em um clique, sem fluxo de aprovacao e sem registro de
 * quem decidiu. A lista de solicitacoes alcancava o furo por dois caminhos:
 * `updateStatus` (acao do cartao, inclusive o swipe "Aprovar") e `bulkUpdateStatus`
 * (acao em lote, que gravava `{ status }` em N linhas de uma vez).
 *
 * Agora os dois passam por `decidirSolicitacao`, a mesma regra do Kanban e do
 * painel de urgencia: com fluxo aberto nao decide, e sem fluxo decide e grava a
 * trilha. Este teste cobra a LIGACAO -- que a decisao nao volte a ser um
 * `update({ status })` cru.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Resultado =
  | { situacao: 'fluxo_aberto' }
  | { situacao: 'sem_permissao' }
  | { situacao: 'erro'; mensagem: string }
  | { situacao: 'decidida'; trilhaGravada: boolean };

const { dbResult, toastMock, decidirMock, updateSpy } = vi.hoisted(() => ({
  dbResult: { data: [{ id: 'sol-1' }] as { id: string }[] | null, error: null as { message: string } | null },
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  decidirMock: vi.fn(),
  updateSpy: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'comprador-1', email: 'comprador@x.com' },
    organizationId: 'org-1',
    tenantId: 'tenant-1',
  }),
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({ useApprovalWorkflow: () => ({ createWorkflow: vi.fn() }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: toastMock }));
vi.mock('@/lib/paginatedFetch', () => ({ fetchAllRows: vi.fn(async () => []) }));
vi.mock('@/features/aprovacoes/decidirSolicitacao', () => ({
  decidirSolicitacao: decidirMock,
}));

vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['delete', 'eq', 'in', 'order', 'range', 'limit', 'insert']) chain[m] = vi.fn(() => chain);
  chain.update = vi.fn((payload: unknown) => {
    updateSpy(payload);
    return chain;
  });
  chain.select = vi.fn(() => chain);
  chain.then = (onFulfilled: (v: typeof dbResult) => unknown) => Promise.resolve(dbResult).then(onFulfilled);
  return { supabase: { from: vi.fn(() => chain), rpc: vi.fn(async () => ({ data: null, error: null })) } };
});

import { useSolicitacoes } from '../useSolicitacoes';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const responde = (...r: Resultado[]) => {
  decidirMock.mockReset();
  r.forEach((item) => decidirMock.mockResolvedValueOnce(item));
  decidirMock.mockResolvedValue(r[r.length - 1]);
};

describe('useSolicitacoes — aprovar e rejeitar sao decisao de alcada (QA J3-24)', () => {
  beforeEach(() => {
    toastMock.success.mockClear();
    toastMock.error.mockClear();
    toastMock.warning.mockClear();
    updateSpy.mockClear();
    dbResult.data = [{ id: 'sol-1' }];
  });

  it('updateStatus para aprovada passa pela regra e nao grava status cru', async () => {
    responde({ situacao: 'decidida', trilhaGravada: true });
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    let ok = false;
    await act(async () => { ok = await result.current.updateStatus('sol-1', 'aprovada'); });

    expect(ok).toBe(true);
    expect(decidirMock).toHaveBeenCalledTimes(1);
    expect(decidirMock.mock.calls[0][0]).toMatchObject({
      solicitacaoId: 'sol-1',
      decisao: 'aprovada',
      tenantId: 'tenant-1',
      usuarioId: 'comprador-1',
      origem: 'lista-solicitacoes',
    });
    // o furo era exatamente este update
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('com fluxo de aprovacao aberto a lista nao decide e manda para Aprovacoes', async () => {
    responde({ situacao: 'fluxo_aberto' });
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    let ok = true;
    await act(async () => { ok = await result.current.updateStatus('sol-1', 'aprovada'); });

    expect(ok).toBe(false);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('Aprovações'));
  });

  it('decisao gravada sem trilha avisa em vez de comemorar', async () => {
    responde({ situacao: 'decidida', trilhaGravada: false });
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    await act(async () => { await result.current.updateStatus('sol-1', 'rejeitada'); });

    expect(toastMock.success).not.toHaveBeenCalled();
    expect(toastMock.warning).toHaveBeenCalledWith(expect.stringMatching(/trilha de auditoria n[ãa]o foi gravada/));
  });

  it('aprovacao em lote decide item por item, sem update em massa', async () => {
    responde(
      { situacao: 'decidida', trilhaGravada: true },
      { situacao: 'decidida', trilhaGravada: true },
      { situacao: 'decidida', trilhaGravada: true },
    );
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    let ok: unknown = false;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['a', 'b', 'c'], 'aprovada'); });

    expect(ok).toEqual(['a', 'b', 'c']);
    expect(decidirMock).toHaveBeenCalledTimes(3);
    expect(decidirMock.mock.calls.map((c) => (c[0] as { solicitacaoId: string }).solicitacaoId)).toEqual(['a', 'b', 'c']);
    expect(updateSpy).not.toHaveBeenCalled();
    // o aviso de sucesso é de quem chama (a janela), para não sair duplicado
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('lote parcial diz quantas foram e por que as outras nao', async () => {
    responde(
      { situacao: 'decidida', trilhaGravada: true },
      { situacao: 'fluxo_aberto' },
      { situacao: 'sem_permissao' },
    );
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    let ok: unknown = false;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['a', 'b', 'c'], 'aprovada'); });

    expect(ok).toEqual(['a']);
    expect(toastMock.success).not.toHaveBeenCalled();
    const chamadas = toastMock.warning.mock.calls;
    const aviso = chamadas[chamadas.length - 1]?.[0] as string;
    expect(aviso).toContain('2 de 3');
    expect(aviso).toContain('1 com fluxo de aprovação aberto');
    expect(aviso).toContain('1 sem permissão');
  });

  it('status que nao e decisao de alcada continua pelo caminho direto', async () => {
    responde({ situacao: 'decidida', trilhaGravada: true });
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    await act(async () => { await result.current.updateStatus('sol-1', 'em_cotacao'); });

    expect(decidirMock).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith({ status: 'em_cotacao' });
  });
});
