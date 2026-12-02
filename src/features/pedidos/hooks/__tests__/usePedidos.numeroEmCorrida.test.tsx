/**
 * QA J4-05: dois compradores emitindo OC no mesmo instante recebem o mesmo
 * numero de `generate_sequential_number` (o advisory lock da funcao cai no
 * COMMIT da RPC, antes do INSERT). O segundo INSERT batia em
 * `uq_pedidos_tenant_numero` (23505) e a OC dele era perdida: toast com a
 * mensagem crua do Postgres e `createPedido` devolvendo null.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePedidos } from '../usePedidos';

const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));
vi.mock('@/services/auditService', () => ({ auditHelpers: { logCreate: vi.fn() } }));

/** Numeros que a RPC devolve, na ordem das chamadas. */
const numerosDaRpc: string[] = [];
/** Numeros ja gravados por outro comprador: o INSERT com eles estoura 23505. */
const numerosJaGravados = new Set<string>();
const numerosTentados: string[] = [];

function consulta(resultado: unknown) {
  const p: unknown = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'then') return (ok: (v: unknown) => unknown) => Promise.resolve(resultado).then(ok);
      return () => p;
    },
  });
  return p;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: numerosDaRpc.shift() ?? null, error: null }),
    from: (tabela: string) => {
      if (tabela === 'solicitacoes') {
        return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { status: 'aprovada' }, error: null }) }) }) };
      }
      if (tabela === 'pedidos') {
        return {
          select: () => consulta({ data: [], count: 0, error: null }),
          insert: (payload: Record<string, unknown>) => {
            const numero = String(payload.numero);
            numerosTentados.push(numero);
            const colide = numerosJaGravados.has(numero);
            if (!colide) numerosJaGravados.add(numero);
            return {
              select: () => ({
                single: () => Promise.resolve(
                  colide
                    ? {
                        data: null,
                        error: {
                          code: '23505',
                          message: 'duplicate key value violates unique constraint "uq_pedidos_tenant_numero"',
                        },
                      }
                    : { data: { id: `p-${numero}`, numero }, error: null },
                ),
              }),
            };
          },
        };
      }
      if (tabela === 'pedido_itens') return { insert: () => Promise.resolve({ error: null }) };
      return { select: () => consulta({ data: [], error: null }) };
    },
  },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const entrada = {
  solicitacao_id: 's1',
  fornecedor_id: 'f1',
  valor_total: 500,
  itens: [{ descricao: 'Item', quantidade: 2, unidade: 'un', valor_unitario: 250 }],
};

describe('usePedidos - numero de pedido em corrida entre compradores (J4-05)', () => {
  beforeEach(() => {
    toastError.mockClear();
    toastSuccess.mockClear();
    numerosDaRpc.length = 0;
    numerosTentados.length = 0;
    numerosJaGravados.clear();
  });

  it('grava a OC com outro numero quando o numero gerado ja foi usado por outro comprador', async () => {
    numerosJaGravados.add('PED-000010');
    numerosDaRpc.push('PED-000010', 'PED-000011');

    const { result } = renderHook(() => usePedidos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let pedido: { numero?: string } | null = null;
    await act(async () => {
      pedido = await result.current.createPedido(entrada);
    });

    expect(pedido).toMatchObject({ numero: 'PED-000011' });
    expect(numerosTentados).toEqual(['PED-000010', 'PED-000011']);
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledWith('Pedido criado com sucesso!');
  });

  it('desiste depois de 3 tentativas quando a colisao nao passa, sem loop infinito', async () => {
    numerosJaGravados.add('PED-000010');
    numerosDaRpc.push('PED-000010', 'PED-000010', 'PED-000010', 'PED-000010');

    const { result } = renderHook(() => usePedidos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let pedido: unknown = 'nao-chamado';
    await act(async () => {
      pedido = await result.current.createPedido(entrada);
    });

    expect(pedido).toBeNull();
    expect(numerosTentados).toHaveLength(3);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('Erro ao criar pedido'));
  });

  it('sem colisao, grava na primeira tentativa', async () => {
    numerosDaRpc.push('PED-000020');

    const { result } = renderHook(() => usePedidos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => { await result.current.createPedido(entrada); });

    expect(numerosTentados).toEqual(['PED-000020']);
    expect(toastSuccess).toHaveBeenCalledWith('Pedido criado com sucesso!');
  });
});
