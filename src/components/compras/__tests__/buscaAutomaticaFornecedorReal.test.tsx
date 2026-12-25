import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BuscaAutomatica } from '@/components/compras/BuscaAutomatica';

const resultados = (status: 'buscando' | 'encontrado' | 'nao_encontrado') => [
  { id: 'a', fornecedor: 'Fornecedor Um', status },
  { id: 'b', fornecedor: 'Fornecedor Dois', status },
];

describe('BuscaAutomatica - fornecedores vem dos resultados, nao de lista fixa', () => {
  it('sem resultado nenhum nao lista fornecedor como consultado', () => {
    render(<BuscaAutomatica status="searching" resultados={[]} />);
    expect(screen.queryByText('XBZ Brindes')).toBeNull();
    expect(screen.queryByText('Asi? Import')).toBeNull();
    expect(screen.queryByText('Stricker / Spot Gifts')).toBeNull();
  });

  it('mostra exatamente os fornecedores que a busca devolveu', () => {
    render(<BuscaAutomatica status="done" resultados={resultados('nao_encontrado')} />);
    expect(screen.getByText('Fornecedor Um')).toBeTruthy();
    expect(screen.getByText('Fornecedor Dois')).toBeTruthy();
    expect(screen.queryByText('XBZ Brindes')).toBeNull();
  });

  it('idle nao promete quantidade de fornecedores integrados', () => {
    render(<BuscaAutomatica status="idle" resultados={[]} />);
    expect(screen.getByText(/para cotar nos fornecedores integrados/i)).toBeTruthy();
    expect(screen.queryByText(/4 fornecedores integrados/i)).toBeNull();
  });
});
