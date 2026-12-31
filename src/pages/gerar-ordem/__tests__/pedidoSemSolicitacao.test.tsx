/**
 * Mural 9997 / E369: todo pedido nasce de uma solicitacao. Antes desta guarda a
 * tela deixava clicar em "Finalizar e Salvar OC" sem `?solicitacao=`, o insert
 * ia com `solicitacao_id: undefined` e o banco recusava depois de a ordem estar
 * preenchida inteira. Agora a emissao e recusada ANTES de chamar o servidor.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const createPedido = vi.hoisted(() => vi.fn(async () => ({ id: 'p1', numero: 'PED-000123' })));
const navigate = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
let paramSolicitacao: string | null = null;

const COTACAO_VENCEDORA = {
  id: 'cot-vencedora', solicitacao_id: 's1', fornecedor_id: 'for-vencedor',
  valor_unitario: 10, quantidade: 100, valor_frete: 50, desconto_percentual: 0,
  selecionada: true, condicao_pagamento: '30 DDL',
};

const FORNECEDORES = [
  { id: 'for-vencedor', razao_social: 'Vencedor Ltda', nome_fantasia: 'Vencedor', cnpj: '1', email: 'v@v.com', telefone: '11', tipo: 'produto' },
];

const SOLICITACAO = {
  id: 's1', numero: 'SOL-001', titulo: 'Canetas', descricao: 'Canetas personalizadas',
  quantidade: 100, unidade: 'un', valor_estimado: 1000, status: 'aprovada',
  data_necessidade: '2027-01-30', pim_product_id: null, pim_variant_id: null,
};

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams(
    paramSolicitacao ? { solicitacao: paramSolicitacao } : {},
  )],
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 'org1', selectedEmpresaId: 'org1' }),
}));

vi.mock('@/features/pedidos', () => ({ usePedidos: () => ({ createPedido }) }));
vi.mock('@/features/cotacoes', () => ({
  useCotacoes: () => ({ cotacoes: [COTACAO_VENCEDORA] }),
}));

vi.mock('@/hooks/use-toast', () => ({ toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/lib/pdfGenerator', () => ({ generateOrderPDF: vi.fn() }));
vi.mock('@/hooks/useCatalogoPim', () => ({ buscarProdutoPorIdEstrito: vi.fn(async () => null) }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'solicitacoes') {
        return {
          select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: SOLICITACAO, error: null }) }) }),
          update: () => ({ eq: () => Promise.resolve({ error: null }) }),
        };
      }
      if (tabela === 'tenants') {
        return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }) }) };
      }
      if (tabela === 'fornecedores') {
        return { select: () => ({ eq: () => Promise.resolve({ data: FORNECEDORES, error: null }) }) };
      }
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
    },
  },
}));

import GerarOrdem from '../GerarOrdem';
import { pedidoSemSolicitacao } from '../gerarOrdemHelpers';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GerarOrdem />
    </QueryClientProvider>,
  );
}

describe('GerarOrdem - ordem sem solicitacao e recusada antes do insert (mural 9997)', () => {
  beforeEach(() => {
    createPedido.mockClear();
    navigate.mockClear();
    toast.mockClear();
    paramSolicitacao = null;
  });

  it('sem ?solicitacao= o botao fica travado dizendo o porque e nada e emitido', async () => {
    renderizar();

    const botao = (await screen.findByRole('button', { name: /Finalizar e Salvar OC/i })) as HTMLButtonElement;
    await waitFor(() => expect(botao).toBeDisabled());
    expect(botao.getAttribute('title')).toMatch(/solicitacao de origem/i);

    await act(async () => { fireEvent.click(botao); });
    expect(createPedido).not.toHaveBeenCalled();
  });

  it('com ?solicitacao= a guarda deixa passar e o pedido vai com o solicitacao_id', async () => {
    paramSolicitacao = 's1';
    renderizar();

    await waitFor(() => expect(screen.getByText('Vencedor Ltda')).toBeInTheDocument());
    const botao = await screen.findByRole('button', { name: /Finalizar e Salvar OC/i });
    await waitFor(() => expect(botao).toBeEnabled());
    await act(async () => { fireEvent.click(botao); });

    await waitFor(() => expect(createPedido).toHaveBeenCalledTimes(1));
    expect(createPedido).toHaveBeenCalledWith(expect.objectContaining({ solicitacao_id: 's1' }));
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({
      title: expect.stringMatching(/sem solicitacao/i),
    }));
  });
});