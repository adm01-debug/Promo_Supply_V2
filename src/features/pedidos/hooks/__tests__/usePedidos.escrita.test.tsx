/**
 * TST-06 (etapa 281): o caminho de ESCRITA de usePedidos nunca era exercitado.
 * O RLS filtra a linha em silencio (0 linhas, sem erro), entao updatePedido e
 * bulkUpdateStatus comemoravam "atualizado" sem gravar nada.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => {
  const estado = { atualizando: false };
  const resultado = { data: [] as { id: string }[] | null, error: null as { message: string } | null };
  return {
    estado,
    resultado,
    chain: {} as Record<string, unknown>,
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
    pedidosMock: { data: [] as unknown[], totalCount: 0 },
  };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: vi.fn() }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));

vi.mock('@/integrations/supabase/client', () => {
  const chain = h.chain;
  const estado = h.estado;
  const resultado = h.resultado;
  chain['update'] = vi.fn(() => { estado.atualizando = true; return chain; });
  for (const metodo of ['eq', 'in', 'order', 'range', 'or', 'gte', 'lte', 'limit', 'is']) {
    chain[metodo] = vi.fn(() => chain);
  }
  chain['select'] = vi.fn(() => (estado.atualizando ? Promise.resolve(resultado) : chain));
  chain['then'] = (onFulfilled?: (v: unknown) => unknown) =>
    Promise.resolve({ ...h.pedidosMock, error: null }).then(onFulfilled);
  return {
    supabase: {
      from: vi.fn(() => { estado.atualizando = false; return chain; }),
      rpc: vi.fn(async () => ({ data: null, error: null })),
    },
  };
});

import { usePedidos } from '../usePedidos';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

async function montarComPedidos(primeiroId?: string) {
  const utils = renderHook(() => usePedidos(), { wrapper });
  // Esperar o id concreto, nao um tick fixo: com o cache do Vitest morno a lista
  // resolve depois do setTimeout(0) e o lote saia sem achar o status do pedido.
  if (primeiroId) {
    await waitFor(() => expect(utils.result.current.pedidos.some((p) => p.id === primeiroId)).toBe(true));
  } else {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  }
  return utils;
}

describe('usePedidos - escrita negada pelo RLS nao vira sucesso', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.estado.atualizando = false;
    h.resultado.data = [];
    h.resultado.error = null;
    h.pedidosMock.data = [];
  });

  it('updatePedido com 0 linhas afetadas retorna false e nao comemora', async () => {
    h.resultado.data = [];
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = true;
    await act(async () => { ok = await result.current.updatePedido('p1', { status: 'confirmado' }); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('não tem permissão para alterar'));
  });

  it('updatePedido com linha afetada continua atualizando', async () => {
    h.resultado.data = [{ id: 'p1' }];
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = false;
    await act(async () => { ok = await result.current.updatePedido('p1', { status: 'confirmado' }); });

    expect(ok).toBe(true);
    expect(h.toast.success).toHaveBeenCalledWith('Pedido atualizado!');
  });

  it('bulkUpdateStatus sem nenhuma linha afetada falha e explica', async () => {
    // o lote so chega ao banco se os pedidos existem e aceitam a transicao
    h.pedidosMock.data = [
      { id: 'p1', status: 'pendente' },
      { id: 'p2', status: 'pendente' },
    ];
    h.resultado.data = [];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = true;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1', 'p2'], 'aprovado'); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Nenhum pedido foi atualizado'));
  });

  it('bulkUpdateStatus parcial avisa quantos ficaram de fora', async () => {
    h.pedidosMock.data = [
      { id: 'p1', status: 'pendente' },
      { id: 'p2', status: 'pendente' },
    ];
    h.resultado.data = [{ id: 'p1' }];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = true;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1', 'p2'], 'aprovado'); });

    // devolve o que mudou, para a janela confirmar so esses
    expect(ok).toEqual(['p1']);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('1 de 2'));
    expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('sem permissão'));
  });

  it('bulkUpdateStatus com todas as linhas afetadas devolve sucesso e deixa o aviso para a janela', async () => {
    h.pedidosMock.data = [
      { id: 'p1', status: 'pendente' },
      { id: 'p2', status: 'pendente' },
    ];
    h.resultado.data = [{ id: 'p1' }, { id: 'p2' }];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = false;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1', 'p2'], 'aprovado'); });

    expect(ok).toEqual(['p1', 'p2']);
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('bulkUpdateStatus mostra o motivo que o banco devolveu', async () => {
    h.pedidosMock.data = [{ id: 'p1', status: 'pendente' }];
    h.resultado.data = null;
    h.resultado.error = { message: 'motivo vindo do banco' };
    const { result } = await montarComPedidos('p1');

    await act(async () => { await result.current.bulkUpdateStatus(['p1'], 'aprovado'); });

    expect(h.toast.error).toHaveBeenCalledWith('Erro ao atualizar pedidos: motivo vindo do banco');
  });

  it('bulkUpdateStatus nao cancela sem motivo', async () => {
    h.pedidosMock.data = [{ id: 'p1', status: 'pendente' }];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = true;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1'], 'cancelado', '  '); });

    expect(ok).toBe(false);
    expect(h.chain['update']).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith('Informe o motivo do cancelamento.');
  });
  it('bulkUpdateStatus recusa o lote inteiro quando nenhum pedido aceita a transicao', async () => {
    h.pedidosMock.data = [
      { id: 'p1', status: 'pendente' },
      { id: 'p2', status: 'entregue' },
    ];
    h.resultado.data = [{ id: 'p1' }, { id: 'p2' }];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = true;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1', 'p2'], 'enviado'); });

    expect(ok).toBe(false);
    expect(h.chain['update']).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Transicao invalida'));
  });

  it('bulkUpdateStatus envia ao banco apenas os pedidos com transicao permitida', async () => {
    h.pedidosMock.data = [
      { id: 'p1', status: 'pendente' },
      { id: 'p2', status: 'aprovado' },
    ];
    h.resultado.data = [{ id: 'p1' }];
    const { result } = await montarComPedidos('p1');

    let ok: boolean | string[] = true;
    await act(async () => { ok = await result.current.bulkUpdateStatus(['p1', 'p2'], 'aprovado'); });

    expect(h.chain['in']).toHaveBeenCalledWith('id', ['p1']);
    expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('1 de 2'));
    // o que ficou de fora foi a transicao, nao permissao
    expect(h.toast.warning).toHaveBeenCalledTimes(1);
    expect(h.toast.warning).not.toHaveBeenCalledWith(expect.stringContaining('sem permissão'));
    // lote parcial nao pode ser celebrado como sucesso completo
    expect(ok).toEqual(['p1']);
  });
});
