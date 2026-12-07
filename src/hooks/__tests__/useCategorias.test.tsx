import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useCategorias } from '../useCategorias';

// Cadastro de categorias: antes nao havia insert/update/delete em lugar nenhum da UI.

const toastError = vi.fn();
const toastSuccess = vi.fn();
let listaNoBanco: Array<{ id: string; nome: string; descricao: string | null; ativo: boolean }> = [];
let usos: Record<string, number> = {};
let linhasAfetadasPelaRls = 1;
const inserts: unknown[] = [];
const updates: Array<{ id: string; campos: Record<string, unknown> }> = [];
const deletes: string[] = [];

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'ten1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: (_cols: string, opts?: { head?: boolean }) => {
        if (opts?.head) {
          return { eq: () => Promise.resolve({ count: usos[tabela] ?? 0, error: null }) };
        }
        return { eq: () => ({ order: () => Promise.resolve({ data: listaNoBanco, error: null }) }) };
      },
      insert: (linha: unknown) => {
        inserts.push(linha);
        return Promise.resolve({ error: null });
      },
      update: (campos: Record<string, unknown>) => ({
        eq: (_c: string, id: string) => {
          updates.push({ id, campos });
          return { select: () => Promise.resolve({ data: Array(linhasAfetadasPelaRls).fill({ id }), error: null }) };
        },
      }),
      delete: () => ({
        eq: (_c: string, id: string) => {
          deletes.push(id);
          return { select: () => Promise.resolve({ data: Array(linhasAfetadasPelaRls).fill({ id }), error: null }) };
        },
      }),
    }),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

async function montar() {
  const hook = renderHook(() => useCategorias(), { wrapper });
  await waitFor(() => expect(hook.result.current.categorias.length).toBe(listaNoBanco.length));
  return hook;
}

describe('useCategorias', () => {
  beforeEach(() => {
    toastError.mockClear();
    toastSuccess.mockClear();
    inserts.length = 0;
    updates.length = 0;
    deletes.length = 0;
    usos = {};
    linhasAfetadasPelaRls = 1;
    listaNoBanco = [
      { id: 'c1', nome: 'Squeezes', descricao: null, ativo: true },
      { id: 'c2', nome: 'Mochilas', descricao: null, ativo: false },
    ];
  });

  it('cria categoria com tenant e organizacao e recusa nome repetido', async () => {
    const { result } = await montar();

    await act(async () => {
      expect(await result.current.criarCategoria('  Canetas ')).toBe(true);
    });
    expect(inserts).toEqual([
      { nome: 'Canetas', descricao: null, ativo: true, tenant_id: 'ten1', organization_id: 'org1' },
    ]);

    await act(async () => {
      expect(await result.current.criarCategoria('squeezes')).toBe(false);
    });
    expect(inserts).toHaveLength(1);
    expect(String(toastError.mock.calls[0][0])).toMatch(/Já existe/);
  });

  it('renomeia e arquiva/reativa pelo UPDATE', async () => {
    const { result } = await montar();

    await act(async () => {
      expect(await result.current.atualizarCategoria('c1', { nome: 'Garrafas' })).toBe(true);
    });
    expect(updates[0]).toMatchObject({ id: 'c1', campos: { nome: 'Garrafas' } });

    await act(async () => {
      await result.current.alternarAtivo(result.current.categorias[0]);
    });
    expect(updates[1]).toMatchObject({ id: 'c1', campos: { ativo: false } });

    await act(async () => {
      await result.current.alternarAtivo(result.current.categorias[1]);
    });
    expect(updates[2]).toMatchObject({ id: 'c2', campos: { ativo: true } });
  });

  it('avisa falta de permissao quando a RLS devolve 0 linhas no UPDATE', async () => {
    const { result } = await montar();
    linhasAfetadasPelaRls = 0;

    await act(async () => {
      expect(await result.current.atualizarCategoria('c1', { ativo: false })).toBe(false);
    });
    expect(String(toastError.mock.calls[0][0])).toMatch(/Sem permissão/);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('recusa excluir categoria em uso e manda arquivar (o vinculo estaria em CASCADE)', async () => {
    const { result } = await montar();
    usos = { fornecedor_categorias: 2, solicitacoes: 1 };

    await act(async () => {
      expect(await result.current.excluirCategoria('c1')).toBe(false);
    });
    expect(deletes).toEqual([]);
    const msg = String(toastError.mock.calls[0][0]);
    expect(msg).toContain('2 vínculo(s) com fornecedor');
    expect(msg).toContain('1 solicitação(ões)');
    expect(msg).toMatch(/Arquive/);
  });

  it('exclui categoria sem nenhum uso', async () => {
    const { result } = await montar();

    await act(async () => {
      expect(await result.current.excluirCategoria('c1')).toBe(true);
    });
    expect(deletes).toEqual(['c1']);
  });
});
