/**
 * O seletor de convite de RFx lia `fornecedores` sem nenhum filtro de status, entao
 * fornecedor 'bloqueado' (gravado pelo gatilho do banco por compliance/desempenho),
 * 'inativo' (equivale a excluido, migration 20261207330000) e 'pendente' (ainda nao
 * homologado) apareciam na lista de quem convidar para uma licitacao.
 *
 * CHECK da coluna: status IN ('ativo','inativo','bloqueado','pendente'), default 'ativo'
 * (migration 20251220181110, linha 72).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useFornecedoresParaConvite } from '../useSourcingWorkflow';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 'org1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/realtime', () => ({
  abrirCanalPostgres: () => ({ on: () => ({ subscribe: () => ({}) }) }),
}));

type Filtro = { metodo: 'eq' | 'in'; coluna: string; valor: unknown };

const tabelasLidas: string[] = [];
const filtros: Filtro[] = [];
const estado = { categorias: [] as Array<{ fornecedor_id: string }> };

vi.mock('@/integrations/supabase/client', () => {
  const construtor = () => {
    const alvo = {
      eq: (coluna: string, valor: unknown) => {
        filtros.push({ metodo: 'eq', coluna, valor });
        return alvo;
      },
      in: (coluna: string, valor: unknown) => {
        filtros.push({ metodo: 'in', coluna, valor });
        return alvo;
      },
      // `await query` no hook: devolve sempre lista vazia; o teste olha os filtros.
      then: (resolve: (r: unknown) => unknown) => resolve({ data: [], error: null }),
    };
    return alvo;
  };
  return {
    supabase: {
      from: (tabela: string) => {
        tabelasLidas.push(tabela);
        if (tabela === 'fornecedor_categorias') {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: estado.categorias, error: null }),
            }),
          };
        }
        return { select: () => construtor() };
      },
    },
  };
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  tabelasLidas.length = 0;
  filtros.length = 0;
  estado.categorias = [];
});

describe('useFornecedoresParaConvite so lista fornecedor ativo', () => {
  it('sem categoria: filtra status = ativo', async () => {
    const { result } = renderHook(() => useFornecedoresParaConvite(null), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(filtros).toContainEqual({ metodo: 'eq', coluna: 'status', valor: 'ativo' });
    expect(tabelasLidas).not.toContain('fornecedor_categorias');
  });

  it('com categoria: mantem status = ativo junto do recorte por categoria', async () => {
    estado.categorias = [{ fornecedor_id: 'f1' }, { fornecedor_id: 'f2' }];
    const { result } = renderHook(() => useFornecedoresParaConvite('cat-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(filtros).toContainEqual({ metodo: 'eq', coluna: 'status', valor: 'ativo' });
    expect(filtros).toContainEqual({ metodo: 'in', coluna: 'id', valor: ['f1', 'f2'] });
  });

  it('categoria sem fornecedor cadastrado: ainda assim filtra status = ativo', async () => {
    estado.categorias = [];
    const { result } = renderHook(() => useFornecedoresParaConvite('cat-vazia'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(filtros.filter((f) => f.metodo === 'eq' && f.coluna === 'status')).toHaveLength(1);
    expect(filtros.some((f) => f.metodo === 'in')).toBe(false);
  });
});

/**
 * RFxCreate repete a mesma consulta inline em vez de usar o hook. Enquanto a duplicata
 * existir, ela tem de carregar o mesmo filtro -- senao a tela de criacao volta a convidar
 * fornecedor bloqueado mesmo com o hook corrigido. Checagem estatica porque montar a tela
 * inteira so para ver um `.eq` custa mais do que entrega.
 */
describe('RFxCreate repete o filtro na consulta inline', () => {
  it('a consulta de fornecedores da tela filtra status = ativo', () => {
    const fonte = readFileSync(
      resolve(__dirname, '../../pages/sourcing/RFxCreate.tsx'),
      'utf-8',
    );
    const trecho = fonte.slice(
      fonte.indexOf("from('fornecedores')"),
      fonte.indexOf("from('fornecedores')") + 400,
    );
    expect(trecho).toContain("from('fornecedores')");
    expect(trecho).toContain("eq('status', 'ativo')");
  });
});
