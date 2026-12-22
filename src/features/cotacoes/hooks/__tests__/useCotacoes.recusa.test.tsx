/**
 * Recusa de proposta: o front so escrevia 'aprovada' em cotacoes.status, entao
 * 'rejeitada' (valor do CHECK, com transicao pronta no trigger) nao tinha
 * caminho nenhum. Aqui provamos o payload gravado, a trava de 0 linhas (RLS
 * filtra em silencio) e a volta para 'pendente'.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => {
  const estado = {
    modo: 'leitura' as 'leitura' | 'escrita',
    lista: [] as Record<string, unknown>[],
    afetadas: [] as { id: string }[],
    erro: null as { message: string } | null,
    operacoes: [] as { op: string; valores?: unknown }[],
  };
  return {
    estado,
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
    audit: {
      logCreate: vi.fn(async () => undefined),
      logApprove: vi.fn(async () => undefined),
      logReject: vi.fn(async () => undefined),
      logUpdate: vi.fn(async () => undefined),
    },
  };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'u@x.com' }, organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/services/auditService', () => ({ auditHelpers: h.audit }));

vi.mock('@/integrations/supabase/client', () => {
  const estado = h.estado;
  const cadeia = () => {
    const c: Record<string, unknown> = {};
    const resolver = () =>
      estado.modo === 'escrita'
        ? { data: estado.afetadas, error: estado.erro }
        : { data: estado.lista, error: null };
    for (const metodo of ['select', 'eq', 'in', 'or', 'gte', 'lte', 'order', 'range', 'limit', 'neq']) {
      c[metodo] = () => c;
    }
    c.update = (valores: unknown) => {
      estado.modo = 'escrita';
      estado.operacoes.push({ op: 'update', valores });
      return c;
    };
    c.then = (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) =>
      Promise.resolve(resolver()).then(ok, falha);
    c.maybeSingle = () => Promise.resolve({ data: { status: 'aprovada' }, error: null });
    return c;
  };
  return {
    supabase: {
      from: () => {
        estado.modo = 'leitura';
        return cadeia();
      },
      rpc: vi.fn(async () => ({ data: 'COT-1', error: null })),
    },
  };
});

import { useCotacoes } from '../useCotacoes';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

const cotacao = {
  id: 'cot-1', numero: 'COT-1', status: 'pendente', solicitacao_id: 'sol-1',
  fornecedor_id: 'for-1', selecionada: false, valor_unitario: 10, quantidade: 2,
  organization_id: 'org-1', tenant_id: 'org-1',
};

const updates = () => h.estado.operacoes.filter((o) => o.op === 'update').map((o) => o.valores);

describe('useCotacoes - recusar e reabrir proposta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.estado.modo = 'leitura';
    h.estado.lista = [cotacao];
    h.estado.afetadas = [{ id: 'cot-1' }];
    h.estado.erro = null;
    h.estado.operacoes = [];
  });

  it('grava status rejeitada, desmarca a vencedora e guarda o motivo', async () => {
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.rejectCotacao('cot-1', '  Preço acima do orçamento  ');
    });

    expect(ok).toBe(true);
    expect(updates()).toContainEqual({
      status: 'rejeitada',
      selecionada: false,
      justificativa_selecao: 'Preço acima do orçamento',
    });
    expect(h.audit.logReject).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringContaining('recusada'));
  });

  it('sem motivo nao chega a gravar', async () => {
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.rejectCotacao('cot-1', '   '); });

    expect(ok).toBe(false);
    expect(updates()).toHaveLength(0);
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('motivo'));
  });

  it('0 linhas afetadas (RLS) nao vira sucesso', async () => {
    h.estado.afetadas = [];
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.rejectCotacao('cot-1', 'Prazo inviável'); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Nada foi gravado'));
  });

  it('erro do banco volta como false, sem anunciar sucesso', async () => {
    h.estado.erro = { message: 'Transição de status de cotação inválida: aprovada → rejeitada' };
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.rejectCotacao('cot-1', 'Prazo inviável'); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Erro ao recusar'));
  });

  it('reabrir devolve a cotacao para pendente', async () => {
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.reopenCotacao('cot-1'); });

    expect(ok).toBe(true);
    expect(updates()).toContainEqual({ status: 'pendente' });
    expect(h.audit.logUpdate).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringContaining('reaberta'));
  });

  it('reabrir com 0 linhas afetadas nao vira sucesso', async () => {
    h.estado.afetadas = [];
    const { result } = renderHook(() => useCotacoes(), { wrapper });

    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.reopenCotacao('cot-1'); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
