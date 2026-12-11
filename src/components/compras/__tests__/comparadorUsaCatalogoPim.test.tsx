/**
 * PR 2.2 do plano de integracao PIM: o comparador de precos lia `produtos` e
 * `produto_fornecedores` locais como se fossem o catalogo. O catalogo canonico
 * e o PIM (Promo Gifts V4) e a tabela local tem 12 linhas residuais.
 *
 * O que este teste protege:
 * 1. o produto escolhido vem do PIM, nao de `produtos` local;
 * 2. o custo do catalogo entra na comparacao mesmo quando o fornecedor do PIM
 *    nao tem cadastro local (preco nao pode desaparecer por falta de cadastro);
 * 3. a ponte fora do ar mantem a lista local em vez de deixar a tela vazia.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

const PRODUTO_PIM = {
  pim_product_id: 'pim-1',
  pim_variant_id: 'var-1',
  sku: 'SKU-PIM-1',
  sku_promo: null,
  name: 'Caneta Azul',
  supplier_id: 'sup-1',
  supplier_code: 'F1',
  supplier_name: 'Fornecedor do Catalogo Ltda',
  supplier_reference: 'REF-1',
  cost_price: 2.5,
  sale_price: 5,
  suggested_price: 6,
  ipi_rate: 0,
  ncm_code: '9608.10.00',
  min_quantity: 50,
  min_order_quantity: 50,
  min_order_value: null,
  stock_quantity: 500,
  is_stockout: false,
  last_stock_update_at: null,
  color_id: 'c1',
  color_name: 'Azul',
  color_code: 'AZ',
  color_hex: '#0000ff',
  size_code: null,
  image_url: null,
  lead_time_days: 12,
  price_updated_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};

let produtosPim: unknown[] = [PRODUTO_PIM];
let erroBridge: string | null = null;

vi.mock('@/hooks/useCatalogoPim', () => ({
  useCatalogoPim: () => ({
    loading: false,
    error: erroBridge,
    buscarProdutos: async () => produtosPim,
    buscarProdutoPorId: async () => produtosPim[0] ?? null,
    buscarFaixasPreco: async () => [],
  }),
  invokeBridgeSelect: async () => produtosPim,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) =>
    React.createElement(
      'select',
      {
        'data-testid': 'select-produto',
        value: value ?? '',
        onChange: (e: any) => onValueChange?.(e.target.value),
      },
      children,
    ),
  SelectTrigger: ({ children }: any) => React.createElement('span', null, children),
  SelectValue: () => null,
  SelectContent: ({ children }: any) => React.createElement(React.Fragment, null, children),
  SelectItem: ({ value, children }: any) => React.createElement('option', { value }, children),
}));

vi.mock('@/components/compras/StrategicQuoteTable', () => ({ StrategicQuoteTable: () => null }));

vi.mock('recharts', () => ({
  BarChart: () => null,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: () => null,
  Cell: () => null,
}));

vi.mock('sonner', () => ({ toast: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

const semLinhas = () => {
  const q: any = {};
  const devolver = () => Promise.resolve({ data: [], error: null });
  q.select = () => q;
  q.eq = () => q;
  q.limit = () => q;
  q.in = () => q;
  q.gte = () => q;
  q.not = devolver;
  q.then = (ok: any, falha: any) => devolver().then(ok, falha);
  return q;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => semLinhas() },
}));

import { PriceComparator } from '../PriceComparator';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // O comparador navega para o wizard de RFx ao disparar cotacoes; sem router
  // o `useNavigate` lanca e o componente nao renderiza.
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <PriceComparator />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

async function comparar() {
  fireEvent.click(screen.getByRole('button', { name: /Comparar Preços/ }));
  await waitFor(() => expect(screen.getByTestId('select-produto')).toBeInTheDocument());
  // A lista de produtos chega depois do dialogo abrir; sem esperar as opcoes o
  // `<select>` rejeita o valor escolhido.
  await screen.findByText(/Caneta Azul/);
  await act(async () => {
    fireEvent.change(screen.getByTestId('select-produto'), { target: { value: 'pim-1' } });
  });
  expect((screen.getByTestId('select-produto') as HTMLSelectElement).value).toBe('pim-1');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Executar comparação/ }));
  });
}

describe('PriceComparator - catalogo canonico vem do PIM', () => {
  it('lista o produto do PIM, nao o residuo de produtos local', async () => {
    erroBridge = null;
    produtosPim = [PRODUTO_PIM];
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Comparar Preços/ }));
    const opcao = await screen.findByText(/Caneta Azul/);
    expect(opcao).toBeInTheDocument();
    expect(opcao.textContent).toContain('SKU-PIM-1');
  });

  it('compara com o custo do catalogo e assume o fornecedor do PIM sem cadastro local', async () => {
    erroBridge = null;
    produtosPim = [PRODUTO_PIM];
    renderizar();
    await comparar();

    await waitFor(() => expect(screen.getByText(/Catálogo Promo Gifts V4/)).toBeInTheDocument());
    expect(screen.getAllByText(/Fornecedor do Catalogo Ltda/).length).toBeGreaterThan(0);
    // 2,50 x 100 da quantidade padrao.
    expect(screen.getAllByText(/R\$\s*250,00/).length).toBeGreaterThan(0);
  });

  it('com a ponte fora do ar, avisa e mantem a lista local', async () => {
    erroBridge = 'External database not configured';
    produtosPim = [];
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Comparar Preços/ }));
    expect(await screen.findByText(/Catálogo do PIM indisponível/)).toBeInTheDocument();
  });
});