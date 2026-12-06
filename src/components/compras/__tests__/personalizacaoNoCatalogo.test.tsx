import React from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Step2Specifications } from '../solicitacao/SolicitacaoFormSteps';

/**
 * Tecnica de personalizacao vem do catalogo do Gifts (copia local em
 * `produto_personalizacoes`). O comprador precisa ve-la ao escolher o produto:
 * e o preco de personalizacao que entra no custo do pedido.
 */

const PRODUTO = {
  id: 'prod-1', codigo: 'CAN-001', nome: 'Caneca Porcelana',
  descricao: null, unidade: 'un', categoria_id: 'cat-1', preco_medio: null,
  preco_referencia: 12.5, ultimo_preco: null, estoque_minimo: null,
  codigo_unspsc: null, codigo_cnae: null, codigo_ncm: null, ativo: true,
  imagem_url: null, tags: null, fornecedor_preferencial_id: null,
  gifts_product_id: 'g-1', origem: 'gifts', gifts_sincronizado_em: null,
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};

const TECNICAS = [
  {
    id: 'tec-1', gifts_technique_id: 'gt-1', tecnica_codigo: 'LASER',
    tecnica_nome: 'Gravação a Laser', preco_base: 3.5, preco_por_cor: null,
    preco_por_posicao: null, preco_por_unidade: 1.2, max_cores: 1,
    posicoes_disponiveis: [], prazo_producao_dias: 5, recomendada: true,
  },
  {
    id: 'tec-2', gifts_technique_id: 'gt-2', tecnica_codigo: 'UV',
    tecnica_nome: 'Impressão UV', preco_base: null, preco_por_cor: 0.9,
    preco_por_posicao: null, preco_por_unidade: null, max_cores: 4,
    posicoes_disponiveis: [], prazo_producao_dias: null, recomendada: false,
  },
];

vi.mock('@/hooks/useProdutos', () => ({
  useProdutos: () => ({ produtos: [PRODUTO], categorias: [] }),
}));
vi.mock('@/hooks/usePersonalizacoesDoProduto', () => ({
  usePersonalizacoesDoProduto: (id: string | null) => ({
    personalizacoes: id ? TECNICAS : [],
    isLoading: false,
  }),
}));
vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({ costCenters: [], loadingCostCenters: false }),
}));

const formBase = {
  empresa: 'Alfa', vendedor: '', prioridade: 'normal', categoriaId: '',
  produto: '', quantidade: 0, tipo: 'PE_LISO', prazoEntrega: '',
  observacoes: '', valorEstimado: 0, centroCusto: '', costCenterId: '', anexos: [],
} as never;

describe('Step2Specifications - personalizacao vem do catalogo', () => {
  beforeEach(() => vi.clearAllMocks());

  beforeAll(() => {
    // cmdk (Popover de produto) observa o tamanho da lista; jsdom nao tem.
    if (!('ResizeObserver' in globalThis)) {
      (globalThis as never as Record<string, unknown>).ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = function () {};
    }
  });

  it('sem produto escolhido nao lista tecnica nenhuma', () => {
    render(
      <Step2Specifications formData={formBase} errors={{}} updateField={vi.fn()} />,
    );
    expect(screen.queryByText(/Personalizações disponíveis/)).toBeNull();
  });

  it('escolher o produto do catalogo mostra as tecnicas com preco', () => {
    const updateField = vi.fn();
    render(
      <Step2Specifications formData={formBase} errors={{}} updateField={updateField} />,
    );

    fireEvent.click(document.getElementById('produto')!);
    fireEvent.click(screen.getByText('Caneca Porcelana'));

    expect(updateField).toHaveBeenCalledWith('produto', 'Caneca Porcelana');
    expect(screen.getByText(/Personalizações disponíveis/)).toBeTruthy();
    expect(screen.getByText('Gravação a Laser')).toBeTruthy();
    expect(screen.getByText('Impressão UV')).toBeTruthy();
    expect(screen.getByText(/até 4 cor\(es\)/)).toBeTruthy();
    expect(screen.getByText('Recomendada')).toBeTruthy();
  });
});