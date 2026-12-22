/**
 * O menu da linha so alternava ativo <-> inativo: um fornecedor BLOQUEADO
 * virava 'ativo' num clique, sem aviso, e nao havia como bloquear nem marcar
 * como pendente pela tela. O status tambem nao aparecia em lugar nenhum, e o
 * filtro de status que o hook ja aceitava nunca era usado.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

const h = vi.hoisted(() => ({
  filtros: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ id: string; dados: Record<string, unknown> }>,
  linhas: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/hooks/useFornecedores', () => ({
  useFornecedores: (filtros: Record<string, unknown>) => {
    h.filtros.push(filtros);
    return {
      fornecedores: h.linhas,
      totalCount: h.linhas.length,
      loading: false,
      createFornecedor: vi.fn(async () => true),
      updateFornecedor: vi.fn(async (id: string, dados: Record<string, unknown>) => {
        h.updates.push({ id, dados });
        return true;
      }),
    };
  },
  useFornecedoresKPIs: () => ({ kpis: { total: 1, ativos: 1, integradosApi: 0, mediaAvaliacao: 4 }, loading: false }),
}));
vi.mock('@/hooks/useCategorias', () => ({ useCategorias: () => ({ categorias: [] }) }));
vi.mock('@/hooks/useFornecedorCategorias', () => ({
  useFornecedorCategoriaIds: () => ({ categoriaIds: [], loading: false }),
  useSalvarFornecedorCategorias: () => vi.fn(async () => true),
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/components/onboarding/OnboardingTour', () => ({
  useOnboardingTour: () => ({ isOpen: false, complete: vi.fn(), skip: vi.fn() }),
  OnboardingTour: () => null,
  fornecedorTourSteps: [],
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/compras/FornecedorModal', () => ({ FornecedorModal: () => null }));
vi.mock('@/components/compras/HistoricoComprasModal', () => ({ HistoricoComprasModal: () => null }));
vi.mock('@/components/compras/AISupplierSuggestion', () => ({ AISupplierSuggestion: () => null }));
vi.mock('@/components/compras/SupplierRiskAnalysis', () => ({ SupplierRiskAnalysis: () => null }));
vi.mock('@/components/compras/PriceComparator', () => ({ PriceComparator: () => null }));
vi.mock('@/components/fornecedores/CategoriasDialog', () => ({ CategoriasDialog: () => null }));

import Fornecedores from '../Fornecedores';

const linha = (over: Record<string, unknown>) => ({
  id: 'f1',
  codigo: 'F-1',
  razao_social: 'ACME LTDA',
  nome_fantasia: 'ACME',
  cnpj: '11222333000181',
  tipo: 'nacional',
  status: 'ativo',
  integrado_api: false,
  avaliacao: 4,
  ...over,
});

const renderTela = () => render(<MemoryRouter><Fornecedores /></MemoryRouter>);

const abrirMenu = async () => {
  const gatilho = await screen.findByRole('button', { name: /Ações de ACME LTDA/ });
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false, pointerType: 'mouse' });
  fireEvent.click(gatilho);
};

describe('Fornecedores - status da linha', () => {
  beforeEach(() => {
    h.filtros = [];
    h.updates = [];
    h.linhas = [linha({})];
  });

  it('mostra o status na lista', async () => {
    renderTela();
    expect(await screen.findByText('Ativo')).toBeInTheDocument();
  });

  it('começa sem filtrar status, para não esconder linha que já aparecia', () => {
    renderTela();
    expect(h.filtros[0].status).toBeUndefined();
  });

  it('o menu oferece bloquear e marcar como pendente, não só desativar', async () => {
    renderTela();
    await abrirMenu();
    expect(await screen.findByText('Bloquear fornecedor')).toBeInTheDocument();
    expect(screen.getByText('Marcar como pendente')).toBeInTheDocument();
    expect(screen.getByText('Desativar fornecedor')).toBeInTheDocument();
    expect(screen.queryByText('Ativar fornecedor')).not.toBeInTheDocument();
  });

  it('bloquear grava o status bloqueado direto', async () => {
    renderTela();
    await abrirMenu();
    fireEvent.click(await screen.findByText('Bloquear fornecedor'));
    await waitFor(() => expect(h.updates).toHaveLength(1));
    expect(h.updates[0]).toEqual({ id: 'f1', dados: { status: 'bloqueado' } });
  });

  it('tirar o bloqueio pede confirmação antes de gravar', async () => {
    h.linhas = [linha({ status: 'bloqueado' })];
    renderTela();
    await abrirMenu();
    fireEvent.click(await screen.findByText('Ativar fornecedor'));

    expect(await screen.findByTestId('confirmacao-desbloqueio')).toBeInTheDocument();
    expect(screen.getByText(/ACME LTDA está bloqueado/)).toBeInTheDocument();
    expect(h.updates).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Ativo' }));
    await waitFor(() => expect(h.updates).toHaveLength(1));
    expect(h.updates[0]).toEqual({ id: 'f1', dados: { status: 'ativo' } });
  });

  it('cancelar a confirmação não grava nada', async () => {
    h.linhas = [linha({ status: 'bloqueado' })];
    renderTela();
    await abrirMenu();
    fireEvent.click(await screen.findByText('Ativar fornecedor'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(screen.queryByTestId('confirmacao-desbloqueio')).not.toBeInTheDocument(),
    );
    expect(h.updates).toHaveLength(0);
  });
});
