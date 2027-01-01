import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

const h = vi.hoisted(() => ({
  pedidos: [] as Record<string, unknown>[],
  bulkArquivar: vi.fn(async () => true),
}));

vi.mock('@/features/pedidos', () => ({
  usePedidos: () => ({
    pedidos: h.pedidos,
    loading: false,
    refetch: vi.fn(),
    bulkUpdateStatus: vi.fn(async () => true),
    bulkArquivar: h.bulkArquivar,
  }),
  usePedidosKPIs: () => ({
    kpis: { total: 1, pendentes: 1, emTransito: 0, entregues: 0, valorTotal: 100 },
  }),
}));
// PedidoDetailsDialog le o papel da sessao para decidir quem escreve em
// pedido_itens; sem o mock o hook exige AuthProvider e a tela cai no ErrorBoundary.
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));
vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock('@/features/empresas/hooks/useEmpresaFilter', () => ({ useEmpresaFilter: () => ({ empresaIds: [] }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock("@/components/onboarding/OnboardingTour", () => ({
  OnboardingTour: () => null,
  useOnboardingTour: () => ({
    isOpen: false,
    setIsOpen: vi.fn(),
    complete: vi.fn(),
    skip: vi.fn(),
    restart: vi.fn(),
    isLoading: false,
    preference: null,
    isCompleted: false,
    isSkipped: false,
  }),
  pedidosTourSteps: [],
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({ order: vi.fn(() => ({ limit: vi.fn(async () => ({ data: [], error: null })) })) })),
    })),
    channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })), subscribe: vi.fn() })),
  },
}));

import { MemoryRouter } from 'react-router-dom';
import Pedidos from '../Pedidos';

function pedido(id: string, status: string) {
  return {
    id,
    numero: id,
    status,
    valor_total: 100,
    valor_frete: 0,
    desconto: 0,
    data_emissao: '2026-01-05',
    data_previsao: '2026-02-05',
    data_entrega: null,
    fornecedor_id: 'f1',
    solicitacao_id: null,
    cotacao_id: null,
    condicao_pagamento: null,
    endereco_entrega: null,
    observacoes: null,
    comprador_id: 'u1',
    organization_id: 'org-1',
    tenant_id: 'org-1',
    created_at: '2026-01-05T10:00:00.000Z',
    updated_at: '2026-01-05T10:00:00.000Z',
    fornecedor: { id: 'f1', razao_social: 'Fornecedor Teste', nome_fantasia: null, email: null },
    solicitacao: null,
  };
}

function renderPagina() {
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Pedidos />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function marcarLinhas(indices: number[]) {
  const checkboxes = screen.getAllByRole('checkbox');
  for (const indice of indices) fireEvent.click(checkboxes[indice]);
}

async function abrirAcoesEmMassa() {
  fireEvent.click(screen.getByRole('button', { name: /A\u00e7\u00f5es em Massa/i }));
  await screen.findByText('Selecione uma a\u00e7\u00e3o:');
}

beforeEach(() => {
  h.pedidos = [];
  h.bulkArquivar.mockClear();
});

afterEach(() => {
  cleanup();
});

describe('acao de excluir na lista de pedidos', () => {
  // Etapa E181: a lista nao apaga mais nada. O lugar da exclusao definitiva e o
  // arquivamento, disponivel para qualquer status e sem tirar o pedido do banco.
  it('nao oferece excluir definitivo em pedido ja recebido', async () => {
    h.pedidos = [pedido('P-ENTREGUE', 'entregue')];
    renderPagina();
    marcarLinhas([1]);

    await abrirAcoesEmMassa();

    expect(screen.getByText('Alterar Status')).toBeTruthy();
    expect(screen.queryByText('Excluir')).toBeNull();
  });

  it('nao oferece excluir definitivo nem para pedido pendente', async () => {
    h.pedidos = [pedido('P-PENDENTE', 'pendente')];
    renderPagina();
    marcarLinhas([1]);

    await abrirAcoesEmMassa();

    expect(screen.queryByText('Excluir')).toBeNull();
  });

  it('oferece arquivar no lugar de excluir', async () => {
    h.pedidos = [pedido('P-PENDENTE', 'pendente')];
    renderPagina();
    marcarLinhas([1]);

    await abrirAcoesEmMassa();

    expect(screen.getByText('Arquivar')).toBeTruthy();
  });

  it('nao oferece excluir definitivo na selecao mista', async () => {
    h.pedidos = [pedido('P-PENDENTE', 'pendente'), pedido('P-ENTREGUE', 'entregue')];
    renderPagina();
    marcarLinhas([1, 2]);

    await abrirAcoesEmMassa();

    expect(screen.getByText('Alterar Status')).toBeTruthy();
    expect(screen.queryByText('Excluir')).toBeNull();
  });
});

describe('acao de arquivar na lista de pedidos (E181)', () => {
  async function arquivarSelecionado() {
    marcarLinhas([1]);
    await abrirAcoesEmMassa();
    fireEvent.click(screen.getByText('Arquivar'));
    const confirmar = await screen.findAllByRole('button', { name: /Arquivar|Confirmar/i });
    fireEvent.click(confirmar[confirmar.length - 1]);
  }

  it('o botao Arquivar manda o pedido para bulkArquivar, sem apagar nada', async () => {
    h.pedidos = [pedido('P-PENDENTE', 'pendente')];
    renderPagina();

    await arquivarSelecionado();

    expect(h.bulkArquivar).toHaveBeenCalledWith(['P-PENDENTE']);
    expect(screen.queryByText('Excluir')).toBeNull();
  });
});
