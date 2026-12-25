import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BuscaAutomatica } from '../BuscaAutomatica';

const resultados = [
  { id: '1', fornecedor: 'Fornecedor Alfa', status: 'buscando' as const },
  { id: '2', fornecedor: 'Fornecedor Beta', status: 'encontrado' as const, valorUnitario: 10, quantidadeDisponivel: 5 },
];

describe('BuscaAutomatica usa o resultado real', () => {
  it('nao exibe nome de fornecedor fixo antes da busca', () => {
    render(<BuscaAutomatica status="idle" resultados={[]} />);
    expect(screen.queryByText(/XBZ Brindes/i)).toBeNull();
    expect(screen.queryByText(/Asia Import/i)).toBeNull();
  });

  it('mostra os fornecedores que vieram do resultado durante a busca', () => {
    render(<BuscaAutomatica status="searching" resultados={resultados} />);
    expect(screen.getByText('Fornecedor Alfa')).toBeTruthy();
    expect(screen.getByText('Fornecedor Beta')).toBeTruthy();
    expect(screen.queryByText(/Stricker/i)).toBeNull();
  });

  it('marca como buscando pelo status do fornecedor, nao pela posicao', () => {
    render(<BuscaAutomatica status="searching" resultados={resultados} />);
    const linhas = screen.getAllByText(/Fornecedor (Alfa|Beta)/);
    expect(linhas).toHaveLength(2);
    expect(screen.getByText('Fornecedor Alfa').closest('div')?.parentElement?.querySelector('.animate-spin')).toBeTruthy();
  });
});
