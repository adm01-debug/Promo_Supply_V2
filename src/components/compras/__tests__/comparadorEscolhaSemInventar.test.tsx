import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('recharts', () => ({
  Radar: () => null,
  RadarChart: () => null,
  PolarGrid: () => null,
  PolarAngleAxis: () => null,
  ResponsiveContainer: () => null,
  Legend: () => null,
}));

import { ComparadorCotacoes } from '@/components/compras/ComparadorCotacoes';

const cotacoes = [
  { id: 'a', fornecedor: 'Fornecedor Barato', valorUnitario: 10, quantidadeDisponivel: 100, prazoEntrega: 20, frete: 50, condicaoPagamento: '30 dias', total: 1000 },
  { id: 'b', fornecedor: 'Fornecedor Rapido', valorUnitario: 11, quantidadeDisponivel: 40, prazoEntrega: 5, frete: 0, condicaoPagamento: '15 dias', total: 1100 },
];

const abrirComparacao = () => {
  render(<ComparadorCotacoes cotacoes={cotacoes} quantidade={100} onSelecionar={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Comparar Cotações/ }));
  fireEvent.click(screen.getByText('Fornecedor Barato'));
  fireEvent.click(screen.getByText('Fornecedor Rapido'));
};

describe('ComparadorCotacoes - melhor pontuação', () => {
  it('mostra o card do vencedor sem ISO 9001, tempo de resposta histórico ou IA', () => {
    abrirComparacao();

    expect(screen.getByText('Melhor pontuação')).toBeTruthy();
    expect(screen.getByText(/Score \d+\/100/)).toBeTruthy();
    expect(screen.queryByText(/ISO 9001/)).toBeNull();
    expect(screen.queryByText(/tempo de resposta/i)).toBeNull();
    expect(screen.queryByText(/Escolha da IA/)).toBeNull();
    expect(screen.queryByText(/pontuação técnica/)).toBeNull();
  });

  it('lista só motivos que valem para o vencedor, com os números dele', () => {
    abrirComparacao();

    // vencedor = Fornecedor Barato (menor preço e estoque cobre 100)
    expect(screen.getByText(/Menor preço total entre as cotações: R\$\s?1\.000,00/)).toBeTruthy();
    expect(screen.getByText('Estoque cobre a quantidade pedida (100)')).toBeTruthy();
    // o menor prazo é do outro fornecedor: não pode ser atribuído ao vencedor
    expect(screen.queryByText(/Menor prazo entre as cotações/)).toBeNull();
    expect(screen.getByText(/menor preço entre as cotações recebidas/)).toBeTruthy();
    expect(screen.queryByText(/menor preço do mercado/)).toBeNull();
  });
});
