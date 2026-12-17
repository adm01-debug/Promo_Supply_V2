/**
 * `cotacoes.currency` (NOT NULL, FK para currencies) nunca chegava a tela: o
 * comparativo imprimia tudo com `formatCurrency`, que e BRL fixo. Uma proposta em
 * USD 1.000 aparecia como "R$ 1.000,00". Aqui provamos que o ranking mostra a
 * moeda da proposta e marca a linha que nao esta em real.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { RankingCotacoes } from '../RankingCotacoes';

const cot = (id: string, fornecedor: string, total: number, moeda?: string) => ({
  id,
  fornecedor,
  valorUnitario: total,
  quantidadeDisponivel: 1,
  prazoEntrega: 5,
  frete: 0,
  freteInfo: 'Incluso',
  condicaoPagamento: 'À vista',
  total,
  moeda,
});

const montar = (cotacoes: ReturnType<typeof cot>[]) =>
  render(
    <RankingCotacoes cotacoes={cotacoes} quantidade={1} onSelecionar={() => undefined} selecionado={null} />,
  );

describe('RankingCotacoes - moeda da proposta', () => {
  it('proposta em real continua em real e sem marca', () => {
    montar([cot('a', 'Fornecedor A', 1000, 'BRL')]);
    expect(screen.getAllByText(/R\$\s?1\.000,00/).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('cotacao-moeda-a')).toBeNull();
  });

  it('sem moeda no view-model vale o padrao do banco (BRL), sem marca', () => {
    montar([cot('a', 'Fornecedor A', 1000, undefined)]);
    expect(screen.getAllByText(/R\$\s?1\.000,00/).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('cotacao-moeda-a')).toBeNull();
  });

  it('proposta em dolar aparece em dolar e diz que nao ha conversao', () => {
    montar([cot('a', 'Fornecedor A', 1000, 'USD')]);
    expect(screen.getAllByText(/US\$\s?1\.000,00/).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/R\$\s?1\.000,00/)).toHaveLength(0);
    expect(screen.getByTestId('cotacao-moeda-a')).toHaveTextContent('Em USD · sem conversão');
  });

  it('comparativo com moedas diferentes marca so a linha estrangeira', () => {
    montar([cot('a', 'Fornecedor A', 1000, 'BRL'), cot('b', 'Fornecedor B', 1000, 'EUR')]);
    expect(screen.queryByTestId('cotacao-moeda-a')).toBeNull();
    expect(screen.getByTestId('cotacao-moeda-b')).toHaveTextContent('Em EUR');
    expect(screen.getAllByText(/R\$\s?1\.000,00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/€\s?1\.000,00/).length).toBeGreaterThan(0);
  });
});
