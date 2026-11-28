import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useDevolucoes } from '../useDevolucoes';

// Etapa QA 097 (NEG-12): devolucao recebida nao dava entrada no estoque. Medido em
// producao (28/11/2026): `estoque_movimentacoes` com referencia_tipo='devolucao' = 0
// linhas e `devolucao_itens` = 0 linhas nas 3 devolucoes. Estes testes provam que a
// mercadoria devolvida agora repoe o saldo na localizacao escolhida.

const toastError = vi.fn();
const toastSuccess = vi.fn();
const toastWarning = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'org1' }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: {
    error: (...a: unknown[]) => toastError(...a),
    success: (...a: unknown[]) => toastSuccess(...a),
    warning: (...a: unknown[]) => toastWarning(...a),
  },
}));

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));

const devolucao = {
  id: 'd1',
  numero: 'DEV-1',
  status: 'em_transito',
  fornecedor_id: 'f1',
  pedido_id: 'p1',
  valor_total: 150,
  resolucao: 'credito',
  localizacao_estoque: 'CD-Avare',
  tenant_id: 'org1',
  organization_id: 'org1',
};

const movimentosInseridos: Array<Record<string, unknown>> = [];
let erroDoMovimento: { message: string } | null = null;
let sobreposicaoDevolucao: Record<string, unknown> = {};
let itensDaDevolucao: Array<Record<string, unknown>> = [
  { id: 'i1', descricao: 'Caneca', quantidade: 3, pedido_item_id: 'pi1' },
];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'estoque_movimentacoes') {
        return {
          insert: (payload: Array<Record<string, unknown>>) => {
            movimentosInseridos.push(...payload);
            return Promise.resolve({ error: erroDoMovimento });
          },
        };
      }
      if (tabela === 'devolucao_itens') {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: itensDaDevolucao, error: null }),
          }),
        };
      }
      if (tabela === 'pedido_itens') {
        return {
          select: () => ({
            in: () => Promise.resolve({ data: [{ id: 'pi1', produto_id: 'prod1' }], error: null }),
          }),
        };
      }
      if (tabela === 'estoque') {
        return {
          select: () => ({
            in: () => ({
              eq: () =>
                Promise.resolve({
                  data: [
                    { id: 'est-avare', produto_id: 'prod1', localizacao: 'CD-Avare' },
                  ],
                  error: null,
                }),
            }),
          }),
        };
      }
      if (tabela === 'devolucoes') {
        return {
          select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [{ ...devolucao, ...sobreposicaoDevolucao }], error: null }) }) }),
          update: () => ({
            eq: () => {
              const r = Promise.resolve({ error: null, data: [{ id: 'd1' }] }) as Promise<unknown> & { select: () => Promise<unknown> };
              r.select = (): Promise<unknown> => Promise.resolve({ error: null, data: [{ id: 'd1' }] });
              return r;
            },
          }),
        };
      }
      return { select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) };
    },
  },
}));

// QueryClient novo por render: o hook tem staleTime de 30s e o cache compartilhado
// entre testes devolveria a devolucao do teste anterior.
function renderComCacheNovo<T>(cb: () => T) {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
  return renderHook(cb, { wrapper });
}

describe('useDevolucoes · entrada no estoque da devolucao (NEG-12 / etapa 097)', () => {
  beforeEach(() => {
    toastError.mockClear();
    toastSuccess.mockClear();
    toastWarning.mockClear();
    movimentosInseridos.length = 0;
    erroDoMovimento = null;
    itensDaDevolucao = [{ id: 'i1', descricao: 'Caneca', quantidade: 3, pedido_item_id: 'pi1' }];
  });

  afterEach(() => {
    sobreposicaoDevolucao = {};
  });

  it('da entrada no estoque do CD escolhido quando o fornecedor recebe a devolucao', async () => {
    const { result } = renderComCacheNovo(() => useDevolucoes());
    await waitFor(() => expect(result.current.devolucoes).toHaveLength(1));

    await act(async () => {
      await result.current.updateStatus('d1', 'recebida_fornecedor');
    });

    expect(movimentosInseridos).toEqual([
      {
        estoque_id: 'est-avare',
        organization_id: 'org1',
        tipo: 'entrada',
        quantidade: 3,
        motivo: 'Devolucao DEV-1 recebida',
        referencia_tipo: 'devolucao',
        referencia_id: 'd1',
        usuario_id: 'u1',
      },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Mercadoria devolvida deu entrada no estoque.');
  });

  it('nao da entrada quando a resolucao e reposicao (o item nao volta para a empresa)', async () => {
    sobreposicaoDevolucao = { resolucao: 'reposicao' };
    const { result } = renderComCacheNovo(() => useDevolucoes());
    await waitFor(() => expect(result.current.devolucoes).toHaveLength(1));

    await act(async () => {
      await result.current.updateStatus('d1', 'recebida_fornecedor');
    });

    expect(movimentosInseridos).toEqual([]);
  });

  it('avisa em vez de sumir com a entrada quando a devolucao nao tem CD de retorno', async () => {
    sobreposicaoDevolucao = { localizacao_estoque: '' };
    const { result } = renderComCacheNovo(() => useDevolucoes());
    await waitFor(() => expect(result.current.devolucoes).toHaveLength(1));

    await act(async () => {
      await result.current.updateStatus('d1', 'recebida_fornecedor');
    });

    expect(movimentosInseridos).toEqual([]);
    expect(toastWarning).toHaveBeenCalledWith(expect.stringContaining('sem entrada no estoque'));
  });

  it('reporta o erro real quando o insert da movimentacao falha', async () => {
    erroDoMovimento = { message: 'new row violates row-level security policy' };
    const { result } = renderComCacheNovo(() => useDevolucoes());
    await waitFor(() => expect(result.current.devolucoes).toHaveLength(1));

    await act(async () => {
      await result.current.updateStatus('d1', 'recebida_fornecedor');
    });

    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('entrada no estoque falhou'));
  });
});