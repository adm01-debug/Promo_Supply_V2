/**
 * Tarefa 205 (PM-E679): a data de prazo aparecia um dia antes, inclusive para o
 * fornecedor.
 *
 * `solicitacoes.data_necessidade` e coluna DATE e chega como "AAAA-MM-DD".
 * `new Date("2026-12-20").toLocaleDateString("pt-BR")` ancora em UTC meia-noite
 * e, em Sao Paulo (UTC-3), renderiza 19/12/2026 -- na tela e no que vai para o
 * fornecedor. Os testes rodam com TZ=America/Sao_Paulo (vitest.config.ts).
 */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SOLICITACAO = {
  id: 'sol-1',
  titulo: 'Caneca personalizada',
  descricao: 'Caneca personalizada',
  status: 'aprovada',
  quantidade: 100,
  unidade: 'un',
  valor_estimado: 1000,
  // DATE do Postgres, sem hora: o dia que o fornecedor tem de enxergar.
  data_necessidade: '2026-12-20',
  pim_product_id: 'prod-1',
  pim_variant_id: 'var-azul',
};

const FORNECEDOR = {
  id: 'forn-1',
  razao_social: 'Fornecedor Teste LTDA',
  nome_fantasia: 'Fornecedor Teste',
  cnpj: '00.000.000/0001-00',
  email: 'vendas@exemplo.com',
  telefone: '11999999999',
  tipo: 'fabricante',
  status: 'ativo',
};

const COTACAO = {
  id: 'cot-1',
  fornecedor_id: 'forn-1',
  valor_unitario: 10,
  quantidade: 100,
  valor_frete: 0,
  desconto_percentual: 0,
  selecionada: true,
};

const envelope = (data: unknown[]) => ({
  data,
  count: data.length,
  meta: { durationMs: 1, status: 200, recordCount: data.length },
});

vi.mock('@/integrations/supabase/client', () => {
  const resultado = (dados: unknown) => {
    const alvo: Record<string, unknown> = {
      select: () => alvo,
      eq: () => alvo,
      single: async () => ({ data: dados, error: null }),
      maybeSingle: async () => ({ data: dados, error: null }),
      then: (resolve: (v: unknown) => unknown) => resolve({ data: dados, error: null }),
    };
    return alvo;
  };
  return {
    supabase: {
      from: (tabela: string) => {
        if (tabela === 'solicitacoes') return resultado(SOLICITACAO);
        if (tabela === 'fornecedores') return resultado([FORNECEDOR]);
        if (tabela === 'tenants') return resultado({ name: 'Empresa', endereco_fiscal: null });
        return resultado(null);
      },
      functions: {
        invoke: async () => ({
          data: envelope([{ ncm_code: '95059000', ipi_rate: 5, supplier_reference: 'REF-AZUL' }]),
          error: null,
        }),
      },
    },
  };
});

vi.mock('@/features/pedidos', () => ({ usePedidos: () => ({ createPedido: vi.fn() }) }));
vi.mock('@/features/cotacoes', () => ({ useCotacoes: () => ({ cotacoes: [COTACAO] }) }));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'compras@exemplo.com' }, tenantId: 'tn-1', selectedEmpresaId: 'tn-1' }),
}));

import GerarOrdem from '../GerarOrdem';

const tela = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/gerar-ordem?solicitacao=sol-1&cotacao=cot-1']}>
        <GerarOrdem />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('GerarOrdem — prazo sem hora nao volta um dia', () => {
  beforeEach(() => {
    vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  it('a tela mostra 20/12/2026, o dia da data_necessidade', async () => {
    tela();

    await waitFor(() => expect(screen.getAllByText('20/12/2026').length).toBeGreaterThan(0));
    expect(screen.queryByText('19/12/2026')).toBeNull();
  });
});
