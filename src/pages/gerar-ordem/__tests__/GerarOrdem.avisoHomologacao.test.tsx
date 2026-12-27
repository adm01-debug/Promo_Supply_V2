/**
 * RB-020: a ordem de compra avisa quando o fornecedor da cotacao vencedora nao
 * esta homologado. E aviso, nao trava: o botao de emitir continua habilitado.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';

let resposta: { data: Record<string, unknown> | null; error: Error | null };
const filtro = vi.fn();
let leitura: ((fornecedorId: string) => Promise<unknown>) | null = null;
let cotacoes: Record<string, unknown>[] = [];

const COTACAO = {
  id: 'cot-1', solicitacao_id: 's1', fornecedor_id: 'for-1',
  valor_unitario: 10, quantidade: 100, valor_frete: 0, desconto_percentual: 0,
  selecionada: true, condicao_pagamento: '30 DDL',
};
const FORNECEDORES = [
  { id: 'for-1', razao_social: 'Fornecedor Um', nome_fantasia: 'Um', cnpj: '1', email: 'a@a.com', telefone: '11', tipo: 'produto' },
  { id: 'for-2', razao_social: 'Fornecedor Dois', nome_fantasia: 'Dois', cnpj: '2', email: 'b@b.com', telefone: '22', tipo: 'produto' },
];
const SOLICITACAO = {
  id: 's1', numero: 'SOL-001', titulo: 'Canetas', descricao: 'Canetas', quantidade: 100, unidade: 'un',
  status: 'aprovada', data_necessidade: '2027-01-30', pim_product_id: null, pim_variant_id: null,
};

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams({ solicitacao: 's1' })],
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 'org1', selectedEmpresaId: 'org1' }),
}));
vi.mock('@/features/pedidos', () => ({ usePedidos: () => ({ createPedido: vi.fn() }) }));
vi.mock('@/features/cotacoes', () => ({ useCotacoes: () => ({ cotacoes }) }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/pdfGenerator', () => ({ generateOrderPDF: vi.fn() }));
vi.mock('@/hooks/useCatalogoPim', () => ({ buscarProdutoPorIdEstrito: vi.fn(async () => null) }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: () => ({
        eq: (coluna: string, valor: string) => {
          if (tabela === 'fornecedor_homologacao') {
            filtro(coluna, valor);
            return { maybeSingle: () => leitura?.(valor) ?? Promise.resolve(resposta) };
          }
          if (tabela === 'solicitacoes') return { single: () => Promise.resolve({ data: SOLICITACAO, error: null }) };
          if (tabela === 'tenants') return { maybeSingle: () => Promise.resolve({ data: null, error: null }) };
          if (tabela === 'fornecedores') return Promise.resolve({ data: FORNECEDORES, error: null });
          return { order: () => Promise.resolve({ data: [], error: null }) };
        },
      }),
    }),
  },
}));

import GerarOrdem from '../GerarOrdem';

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GerarOrdem />
    </QueryClientProvider>,
  );

const esperarAviso = async (texto: RegExp) => {
  await waitFor(() =>
    expect(screen.getByTestId('gerar-ordem-aviso-homologacao')).toHaveTextContent(texto),
  );
};

const botaoEmitir = () => screen.getByRole('button', { name: /Finalizar e Salvar OC/i });

describe('GerarOrdem - aviso de homologacao do fornecedor', () => {
  beforeEach(() => {
    filtro.mockClear();
    resposta = { data: null, error: null };
    leitura = null;
    cotacoes = [COTACAO];
  });

  it('sem homologacao: avisa e nao bloqueia a emissao', async () => {
    renderizar();

    await esperarAviso(/sem homologação registrada/i);
    expect(filtro).toHaveBeenCalledWith('fornecedor_id', 'for-1');
    await waitFor(() => expect(botaoEmitir()).toBeEnabled());
  });

  it('reprovado: avisa e nao bloqueia a emissao', async () => {
    resposta = { data: { desfecho: 'nao_homologado' }, error: null };
    renderizar();

    await esperarAviso(/reprovado na homologação/i);
    await waitFor(() => expect(botaoEmitir()).toBeEnabled());
  });

  it('provisorio vencido: avisa a data', async () => {
    resposta = { data: { desfecho: 'provisorio', provisorio_limite: 5000, provisorio_expira_em: '2020-03-10' }, error: null };
    renderizar();

    await esperarAviso(/vencida em 10\/03\/2020/i);
  });

  it('homologado: nao mostra aviso', async () => {
    resposta = { data: { desfecho: 'homologado' }, error: null };
    renderizar();

    await waitFor(() => expect(filtro).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByTestId('gerar-ordem-aviso-homologacao')).not.toBeInTheDocument(),
    );
  });

  it('falha de leitura nao vira "sem homologacao"', async () => {
    resposta = { data: null, error: new Error('rede') };
    renderizar();

    await esperarAviso(/não foi possível conferir/i);
    expect(screen.queryByText(/sem homologação registrada/i)).not.toBeInTheDocument();
  });

  // Com os defaults reais do app (`src/lib/query-client.ts`).
  const clienteDoApp = () => {
    const defaults = queryClient.getDefaultOptions();
    return new QueryClient({
      defaultOptions: { queries: { ...defaults.queries, retryDelay: 0 } },
    });
  };
  const tela = (cliente: QueryClient) => (
    <QueryClientProvider client={cliente}>
      <GerarOrdem />
    </QueryClientProvider>
  );

  it('troca de fornecedor: nao herda a homologacao do anterior', async () => {
    const homologado = Promise.resolve({ data: { desfecho: 'homologado' }, error: null });
    leitura = (id) => (id === 'for-1' ? homologado : new Promise(() => {}));
    const cliente = clienteDoApp();
    const { rerender } = render(tela(cliente));
    await waitFor(() => expect(filtro).toHaveBeenCalledWith('fornecedor_id', 'for-1'));
    await waitFor(() =>
      expect(screen.queryByTestId('gerar-ordem-aviso-homologacao')).not.toBeInTheDocument(),
    );

    cotacoes = [{ ...COTACAO, id: 'cot-2', fornecedor_id: 'for-2' }];
    rerender(tela(cliente));

    await esperarAviso(/conferindo a homologação/i);
  });

  it('volta a tela: le de novo em vez de repetir o que estava em cache', async () => {
    const cliente = clienteDoApp();
    const primeira = render(tela(cliente));
    await esperarAviso(/sem homologação registrada/i);
    primeira.unmount();

    resposta = { data: { desfecho: 'nao_homologado' }, error: null };
    render(tela(cliente));

    await esperarAviso(/reprovado na homologação/i);
  });

  it('sem conexao: leitura pausada nao vira "sem homologacao"', async () => {
    resposta = { data: null, error: new Error('Failed to fetch') };
    onlineManager.setOnline(false);
    try {
      render(tela(clienteDoApp()));

      await waitFor(() => expect(filtro).toHaveBeenCalled());
      await esperarAviso(/conferindo a homologação/i);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByText(/sem homologação registrada/i)).not.toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
