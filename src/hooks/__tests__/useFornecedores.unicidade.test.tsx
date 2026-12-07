import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useFornecedores } from '../useFornecedores';
import { toast } from '@/lib/feedbackToast';

// Etapa QA 119 (VAL-09): a segunda empresa recebia o texto cru do Postgres sobre
// um registro que ela nao deveria ver. Aqui: pre-checagem do CNPJ normalizado e
// traducao do 23505.
//
// QA J9-04 corrigiu a premissa desta suite: NAO existe UNIQUE global de CNPJ. O
// unico indice e `uq_fornecedores_tenant_cnpj (tenant_id, cnpj)` -- por EMPRESA
// (medido em pg_indexes; `fornecedores_cnpj_key` nao existe). E as policies de
// `fornecedores` sao por GRUPO, entao a pre-checagem SEM filtro de empresa
// alcancava a empresa irma: vazava a razao social dela e bloqueava um cadastro
// que o banco aceita. O mock agora registra TODOS os filtros da consulta, e ha
// teste exigindo o recorte por tenant_id.

const h = vi.hoisted(() => ({
  cnpjCadastrado: null as null | { id: string; razao_social: string },
  erroChecagem: null as unknown,
  erroInsert: null as unknown,
  erroUpdate: null as unknown,
  cnpjsConsultados: [] as string[],
  filtrosDaChecagem: [] as Array<[string, unknown]>,
  inseridos: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'qa@empresa.com' },
    organizationId: 'df60b900-ede4-45db-8573-da40d13bf767',
    tenantId: '39838251-a1d7-4437-b47a-7329efe8f68f',
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/hooks/useRealtimeSubscription', () => ({
  useRealtimeSubscription: () => undefined,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: 'FOR-012', error: null }),
    from: (table: string) => ({
      select: () => ({
        order: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
        // `.eq` encadeavel: a pre-checagem usa (cnpj, tenant_id), o recorte do
        // indice unico real. Registrar todos os filtros e o que deixa o teste
        // ver se a empresa entrou na consulta.
        eq: function encadear(col: string, valor: unknown) {
          h.filtrosDaChecagem.push([col, valor]);
          if (col === 'cnpj') h.cnpjsConsultados.push(String(valor));
          return {
            eq: encadear,
            maybeSingle: () => Promise.resolve({ data: h.cnpjCadastrado, error: h.erroChecagem }),
          };
        },
      }),
      update: () => ({ eq: () => Promise.resolve({ error: h.erroUpdate }) }),
      insert: (payload: Record<string, unknown>) => {
        if (table === 'fornecedores') h.inseridos.push(payload);
        return {
          select: () => ({
            single: () =>
              Promise.resolve(
                h.erroInsert
                  ? { data: null, error: h.erroInsert }
                  : { data: { id: 'f1', ...payload }, error: null },
              ),
          }),
          then: (resolve: (v: unknown) => unknown) => resolve({ data: null, error: null }),
        };
      },
    }),
  },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function cadastrar(input: Parameters<ReturnType<typeof useFornecedores>['createFornecedor']>[0]) {
  const { result } = renderHook(() => useFornecedores(), { wrapper });
  let retorno: unknown;
  await act(async () => {
    retorno = await result.current.createFornecedor(input);
  });
  return retorno;
}

describe('useFornecedores · createFornecedor (VAL-09)', () => {
  beforeEach(() => {
    h.cnpjCadastrado = null;
    h.erroChecagem = null;
    h.erroInsert = null;
    h.erroUpdate = null;
    h.cnpjsConsultados.length = 0;
    h.filtrosDaChecagem.length = 0;
    h.inseridos.length = 0;
    vi.mocked(toast.error).mockClear();
  });

  it('consulta o CNPJ sem mascara e barra antes do insert quando ja existe', async () => {
    h.cnpjCadastrado = { id: 'f9', razao_social: 'Alfa Ltda' };

    const retorno = await cadastrar({ razao_social: 'Alfa 2', cnpj: '11.222.333/0001-81' });

    expect(h.cnpjsConsultados).toEqual(['11222333000181']);
    expect(h.inseridos).toHaveLength(0);
    expect(retorno).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Alfa Ltda'));
  });

  it('traduz o 23505 de CNPJ quando o conflito vem de outra empresa (RLS esconde)', async () => {
    h.erroInsert = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "fornecedores_cnpj_key"',
      details: 'Key (cnpj)=(11222333000181) already exists.',
    };

    const retorno = await cadastrar({ razao_social: 'Beta', cnpj: '11.222.333/0001-81' });

    expect(h.inseridos).toHaveLength(1);
    expect(retorno).toBeNull();
    const mensagem = vi.mocked(toast.error).mock.calls[0][0] as string;
    expect(mensagem).toContain('CNPJ');
    expect(mensagem).not.toContain('duplicate key');
    expect(mensagem).not.toContain('23505');
  });

  it('mantem o cadastro funcionando quando nao ha duplicidade', async () => {
    const retorno = await cadastrar({ razao_social: 'Gama', cnpj: '11.222.333/0001-81' });

    expect(h.inseridos).toHaveLength(1);
    expect(h.inseridos[0].cnpj).toBe('11.222.333/0001-81');
    expect(retorno).toMatchObject({ id: 'f1' });
    expect(toast.success).toHaveBeenCalledWith('Fornecedor cadastrado com sucesso!');
  });

  it('nao bloqueia o cadastro quando a pre-checagem falha por outro motivo', async () => {
    h.erroChecagem = { code: '42501', message: 'permission denied' };

    await cadastrar({ razao_social: 'Delta', cnpj: '11.222.333/0001-81' });

    expect(h.inseridos).toHaveLength(1);
  });

  // QA J9-04: o recorte por empresa e o que impede o vazamento. Sem ele, a
  // consulta alcanca a empresa irma (policies por grupo) e a mensagem entrega a
  // razao social dela; alem disso bloqueia um CNPJ que o banco aceitaria, porque
  // o indice unico e (tenant_id, cnpj).
  it('recorta a pre-checagem de CNPJ pela empresa do usuario', async () => {
    h.cnpjCadastrado = null;

    await cadastrar({ razao_social: 'Nova', cnpj: '11.222.333/0001-81' } as never);

    expect(h.cnpjsConsultados).toEqual(['11222333000181']);
    expect(h.filtrosDaChecagem).toEqual([
      ['cnpj', '11222333000181'],
      ['tenant_id', '39838251-a1d7-4437-b47a-7329efe8f68f'],
    ]);
  });

  it('nao consulta CNPJ quando o fornecedor e cadastrado sem CNPJ', async () => {
    await cadastrar({ razao_social: 'Sem documento' });

    expect(h.cnpjsConsultados).toEqual([]);
    expect(h.inseridos).toHaveLength(1);
  });
});

describe('useFornecedores · updateFornecedor (duplicidade na edicao)', () => {
  beforeEach(() => {
    h.erroUpdate = null;
    vi.mocked(toast.error).mockClear();
  });

  async function editar(updates: Parameters<ReturnType<typeof useFornecedores>['updateFornecedor']>[1]) {
    const { result } = renderHook(() => useFornecedores(), { wrapper });
    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.updateFornecedor('f1', updates);
    });
    return retorno;
  }

  it('traduz o 23505 do CNPJ em vez de mostrar erro generico', async () => {
    h.erroUpdate = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "uq_fornecedores_tenant_cnpj"',
    };

    const retorno = await editar({ cnpj: '11222333000181' } as never);

    expect(retorno).toBe(false);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(toast.error).mock.calls[0][0])).toContain('CNPJ');
    expect(String(vi.mocked(toast.error).mock.calls[0][0])).not.toContain('Erro desconhecido');
  });

  it('mantem a mensagem generica para erro que nao e duplicidade', async () => {
    h.erroUpdate = { code: '42501', message: 'permission denied' };

    const retorno = await editar({ razao_social: 'Alfa' } as never);

    expect(retorno).toBe(false);
    expect(String(vi.mocked(toast.error).mock.calls[0][0])).toContain('Erro ao atualizar');
  });
});
