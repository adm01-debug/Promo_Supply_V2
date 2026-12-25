/**
 * QA J4-24: a tela resolvia a cotacao como
 * `find(c => c.id === cotacaoId) || find(c => c.selecionada)`, entao o
 * `?cotacao=` da URL vencia a cotacao marcada como vencedora. Dessa cotacao
 * saem fornecedor, preco, frete e o `cotacao_id` gravado no pedido: um link
 * editado a mao emitia a OC para o fornecedor PERDEDOR, sem nenhum aviso.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const createPedido = vi.fn(async () => ({ id: 'p1', numero: 'PED-000123' }));
const navigate = vi.fn();
let paramCotacao: string | null = null;
let precoVencedora = 10;

const COTACAO_VENCEDORA = {
  id: 'cot-vencedora', solicitacao_id: 's1', fornecedor_id: 'for-vencedor',
  get valor_unitario() { return precoVencedora; }, quantidade: 100, valor_frete: 50, desconto_percentual: 0,
  selecionada: true, condicao_pagamento: '30 DDL',
};
const COTACAO_PERDEDORA = {
  id: 'cot-perdedora', solicitacao_id: 's1', fornecedor_id: 'for-perdedor',
  valor_unitario: 99, quantidade: 100, valor_frete: 900, desconto_percentual: 0,
  selecionada: false, condicao_pagamento: 'Vista via PIX',
};

const FORNECEDORES = [
  { id: 'for-vencedor', razao_social: 'Vencedor Ltda', nome_fantasia: 'Vencedor', cnpj: '1', email: 'v@v.com', telefone: '11', tipo: 'produto' },
  { id: 'for-perdedor', razao_social: 'Perdedor Ltda', nome_fantasia: 'Perdedor', cnpj: '2', email: 'p@p.com', telefone: '22', tipo: 'produto' },
];

const SOLICITACAO = {
  id: 's1', numero: 'SOL-001', titulo: 'Canetas', descricao: 'Canetas personalizadas',
  quantidade: 100, unidade: 'un', valor_estimado: 1000, status: 'aprovada',
  data_necessidade: '2027-01-30', pim_product_id: null, pim_variant_id: null,
};

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams(
    paramCotacao ? { solicitacao: 's1', cotacao: paramCotacao } : { solicitacao: 's1' },
  )],
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 'org1', selectedEmpresaId: 'org1' }),
}));

vi.mock('@/features/pedidos', () => ({ usePedidos: () => ({ createPedido }) }));
vi.mock('@/features/cotacoes', () => ({
  useCotacoes: () => ({ cotacoes: [COTACAO_PERDEDORA, COTACAO_VENCEDORA] }),
}));

vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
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

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GerarOrdem />
    </QueryClientProvider>,
  );
}

describe('GerarOrdem - a cotacao vencedora manda, nao o ?cotacao= da URL (J4-24)', () => {
  beforeEach(() => {
    createPedido.mockClear();
    navigate.mockClear();
    paramCotacao = null;
    precoVencedora = 10;
  });

  it('com ?cotacao= da perdedora, emite a OC para o fornecedor e o preco da vencedora', async () => {
    paramCotacao = 'cot-perdedora';
    renderizar();

    await waitFor(() => expect(screen.getByText('Vencedor Ltda')).toBeInTheDocument());
    expect(screen.queryByText('Perdedor Ltda')).not.toBeInTheDocument();

    const botao = await screen.findByRole('button', { name: /Finalizar e Salvar OC/i });
    await waitFor(() => expect(botao).toBeEnabled());
    await act(async () => { fireEvent.click(botao); });

    await waitFor(() => expect(createPedido).toHaveBeenCalledTimes(1));
    expect(createPedido).toHaveBeenCalledWith(expect.objectContaining({
      cotacao_id: 'cot-vencedora',
      fornecedor_id: 'for-vencedor',
      // A OC compra a quantidade com sobra: 100 vendidas viram 102 a comprar
      // (+2%, MANUAL P21/P22). 102 x 10 + 50 de frete da vencedora. Com a
      // perdedora seria 9.900 + 900 (ou 9.998 + 900 com a sobra).
      valor_total: 1070,
      valor_frete: 50,
      condicao_pagamento: '30 DDL',
    }));
  });

  it('com cotacao vencedora sem preco, nao cai no valor estimado e trava a emissao (E049/D08)', async () => {
    precoVencedora = 0;
    renderizar();

    const botao = await screen.findByRole('button', { name: /Finalizar e Salvar OC/i });
    await waitFor(() => expect(botao).toBeDisabled());
    expect(botao.getAttribute('title')).toMatch(/preco definidos/i);

    // o valor estimado da solicitacao (1000 por 100 un = 10) nao pode virar preco da OC
    await act(async () => { fireEvent.click(botao); });
    expect(createPedido).not.toHaveBeenCalled();
  });

  it('a mensagem ao fornecedor leva a condicao da vencedora, nao a do ?cotacao= da URL', async () => {
    paramCotacao = 'cot-perdedora';
    renderizar();

    await waitFor(() => expect(screen.getByText('Vencedor Ltda')).toBeInTheDocument());
    const gerar = await screen.findByRole('button', { name: /Gerar Mensagem Autom/i });
    await act(async () => { fireEvent.click(gerar); });

    const textos = () => screen.getAllByRole('textbox').map((c) => (c as HTMLTextAreaElement).value);
    await waitFor(() => expect(textos().some((v) => /pagamento/i.test(v))).toBe(true));
    const mensagem = textos().find((v) => /pagamento/i.test(v)) as string;
    expect(mensagem).toContain('30 DDL');
    expect(mensagem).not.toContain('Vista via PIX');
  });

  it('avisa na tela que o ?cotacao= divergente foi ignorado', async () => {
    paramCotacao = 'cot-perdedora';
    renderizar();

    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent(/cotacao marcada como vencedora/i);
  });

  it('sem ?cotacao= na URL nao ha aviso e a OC sai com a vencedora', async () => {
    renderizar();

    await waitFor(() => expect(screen.getByText('Vencedor Ltda')).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const botao = await screen.findByRole('button', { name: /Finalizar e Salvar OC/i });
    await waitFor(() => expect(botao).toBeEnabled());
    await act(async () => { fireEvent.click(botao); });

    await waitFor(() => expect(createPedido).toHaveBeenCalledTimes(1));
    expect(createPedido).toHaveBeenCalledWith(expect.objectContaining({ cotacao_id: 'cot-vencedora' }));
  });
});
