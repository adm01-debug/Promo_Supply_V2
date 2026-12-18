import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useSalvarFornecedorCategorias } from '../useFornecedorCategorias';

// Grava `fornecedor_categorias` (era tabela lida pelo RFx e sem nenhuma escrita na UI).

let vinculosNoBanco: string[] = [];
let linhasQueARlsDeixa: 'todas' | 'nenhuma' = 'todas';
const inserts: unknown[] = [];
const deletes: Array<{ fornecedor: string; categorias: string[] }> = [];

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'ten1' }),
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => Promise.resolve({ data: vinculosNoBanco.map((categoria_id) => ({ categoria_id })), error: null }),
      }),
      insert: (linhas: Array<{ categoria_id: string }>) => {
        inserts.push(linhas);
        return {
          select: () =>
            Promise.resolve({
              data: linhasQueARlsDeixa === 'todas' ? linhas.map((_, i) => ({ id: `n${i}` })) : [],
              error: null,
            }),
        };
      },
      delete: () => ({
        eq: (_c: string, fornecedor: string) => ({
          in: (_c2: string, categorias: string[]) => {
            deletes.push({ fornecedor, categorias });
            return {
              select: () =>
                Promise.resolve({
                  data: linhasQueARlsDeixa === 'todas' ? categorias.map((_, i) => ({ id: `d${i}` })) : [],
                  error: null,
                }),
            };
          },
        }),
      }),
    }),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('useSalvarFornecedorCategorias', () => {
  beforeEach(() => {
    vinculosNoBanco = [];
    linhasQueARlsDeixa = 'todas';
    inserts.length = 0;
    deletes.length = 0;
  });

  it('insere so o que entrou (com tenant) e apaga so o que saiu', async () => {
    vinculosNoBanco = ['a', 'b'];
    const { result } = renderHook(() => useSalvarFornecedorCategorias(), { wrapper });

    await result.current('f1', ['b', 'c']);

    expect(inserts).toEqual([[{ fornecedor_id: 'f1', categoria_id: 'c', tenant_id: 'ten1' }]]);
    expect(deletes).toEqual([{ fornecedor: 'f1', categorias: ['a'] }]);
  });

  it('nao escreve nada quando a selecao e igual ao banco', async () => {
    vinculosNoBanco = ['a'];
    const { result } = renderHook(() => useSalvarFornecedorCategorias(), { wrapper });

    await result.current('f1', ['a']);

    expect(inserts).toEqual([]);
    expect(deletes).toEqual([]);
  });

  it('falha em voz alta quando a RLS barra (0 linhas gravadas), em vez de fingir sucesso', async () => {
    linhasQueARlsDeixa = 'nenhuma';
    const { result } = renderHook(() => useSalvarFornecedorCategorias(), { wrapper });

    await expect(result.current('f1', ['a'])).rejects.toThrow(/Sem permissão/);
  });
});
