import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  linhas: [] as unknown[],
  erro: null as { message: string } | null,
  ordens: [] as unknown[],
  colunas: '' as string,
  tabela: '' as string,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (t: string) => {
      h.tabela = t;
      return {
        select: (c: string) => {
          h.colunas = c;
          return {
            eq: () => ({
              order: (col: string, opts?: unknown) => {
                h.ordens.push([col, opts]);
                return {
                  order: (col2: string) => {
                    h.ordens.push([col2, undefined]);
                    return Promise.resolve({ data: h.linhas, error: h.erro });
                  },
                };
              },
            }),
          };
        },
      };
    },
  },
}));

import { ProdutoPersonalizacoes, posicoesLegiveis, areaLegivel } from '../ProdutoPersonalizacoes';

const tecnica = (o: Record<string, unknown> = {}) => ({
  id: 't1',
  tecnica_codigo: 'SILK',
  tecnica_nome: 'Silkscreen',
  preco_base: 12.5,
  preco_por_cor: 2,
  preco_por_posicao: null,
  preco_por_unidade: null,
  max_cores: 4,
  max_area: { largura: 100, altura: 50, unidade: 'mm' },
  posicoes_disponiveis: ['Frente', { nome: 'Verso' }],
  prazo_producao_dias: 7,
  recomendada: true,
  sincronizado_em: '2026-12-16T10:00:00Z',
  ...o,
});

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProdutoPersonalizacoes produtoId="p1" />
    </QueryClientProvider>,
  );

describe('técnicas de gravação do produto (espelho do PIM)', () => {
  beforeEach(() => {
    h.linhas = [];
    h.erro = null;
    h.ordens = [];
  });

  it('lê produto_personalizacoes com recomendada primeiro', async () => {
    h.linhas = [tecnica()];
    montar();
    await screen.findByText('Silkscreen');
    expect(h.tabela).toBe('produto_personalizacoes');
    expect(h.colunas).toContain('preco_por_unidade');
    expect(h.ordens[0]).toEqual(['recomendada', { ascending: false }]);
    expect(h.ordens[1]).toEqual(['tecnica_nome', undefined]);
  });

  it('mostra preço, limites, posições e a origem do dado', async () => {
    h.linhas = [tecnica()];
    montar();
    expect(await screen.findByText('Silkscreen')).toBeInTheDocument();
    expect(screen.getByText('SILK')).toBeInTheDocument();
    expect(screen.getByText('Recomendada')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s?12,50/)).toBeInTheDocument();
    expect(screen.getByText(/Até 4 cor/)).toBeInTheDocument();
    expect(screen.getByText(/100 × 50 mm/)).toBeInTheDocument();
    expect(screen.getByText(/Produção: 7 dia/)).toBeInTheDocument();
    expect(screen.getByText('Frente')).toBeInTheDocument();
    expect(screen.getByText('Verso')).toBeInTheDocument();
    expect(screen.getByText(/Espelho do PIM/)).toBeInTheDocument();
  });

  it('sem técnica sincronizada mostra o estado vazio, nunca preço inventado', async () => {
    montar();
    expect(await screen.findByText(/Nenhuma técnica de gravação sincronizada/)).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it('técnica sem preço no PIM diz que falta o preço em vez de mostrar zero', async () => {
    h.linhas = [tecnica({ preco_base: null, preco_por_cor: null })];
    montar();
    expect(await screen.findByText(/Preço de personalização não informado/)).toBeInTheDocument();
    expect(screen.queryByText(/R\$\s?0,00/)).not.toBeInTheDocument();
  });

  it('erro de leitura aparece na tela', async () => {
    h.erro = { message: 'permission denied' };
    montar();
    expect(await screen.findByText(/Não foi possível carregar as técnicas/)).toBeInTheDocument();
  });

  it('normaliza jsonb do PIM sem quebrar com formato inesperado', () => {
    expect(posicoesLegiveis(null)).toEqual([]);
    expect(posicoesLegiveis(['A', { name: 'B' }, { x: 1 }, ''])).toEqual(['A', 'B']);
    expect(areaLegivel({ width: 30, height: 20 })).toBe('30 × 20 mm');
    expect(areaLegivel({ largura: 'x' })).toBeNull();
    expect(areaLegivel([])).toBeNull();
  });
});
