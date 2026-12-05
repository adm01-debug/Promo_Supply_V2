import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { VisualComparadorCotacoes } from '@/components/compras/VisualComparadorCotacoes';

const cotacoes = [
  { id: 'a', fornecedor: 'Fornecedor Barato', valorUnitario: 10, quantidadeDisponivel: 100, prazoEntrega: 20, frete: 50, condicaoPagamento: '30 dias', total: 1050 },
  { id: 'b', fornecedor: 'Fornecedor Rapido', valorUnitario: 10, quantidadeDisponivel: 100, prazoEntrega: 5, frete: 0, condicaoPagamento: '15 dias', total: 1000 },
];

const abrirAbaTabela = async () => {
  render(<VisualComparadorCotacoes cotacoes={cotacoes} quantidade={100} onSelecionar={vi.fn()} />);
  const abrir = screen.getAllByRole('button').find((b) => /comparador/i.test(b.textContent ?? ''));
  if (abrir) fireEvent.click(abrir);
  const tabela = screen.queryAllByRole('tab').find((t) => /tabela/i.test(t.textContent ?? ''));
  if (tabela) fireEvent.click(tabela);
};

describe('VisualComparadorCotacoes - parecer', () => {
  it('nao mostra o fornecedor de exemplo nem a confianca fixa de 94%', async () => {
    await abrirAbaTabela();

    expect(screen.queryByText(/Fornecedor A apresenta/)).toBeNull();
    expect(screen.queryByText(/CONFIDENCE: 94%/)).toBeNull();
    expect(screen.queryByText(/^IA Decision Support/)).toBeNull();
  });
});