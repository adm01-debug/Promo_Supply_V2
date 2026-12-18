import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EliteFormField } from '../EliteFormField';

describe('EliteFormField', () => {
  it('renderiza label associado ao input', () => {
    render(<EliteFormField label="E-mail" id="email" />);
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
  });

  it('mostra a descricao quando nao ha erro', () => {
    render(<EliteFormField label="Nome" id="nome" description="Como no documento" />);
    expect(screen.getByText('Como no documento')).toBeInTheDocument();
  });

  it('mostra o erro e esconde a descricao', () => {
    render(<EliteFormField label="Nome" id="nome" description="Como no documento" error="Obrigatorio" />);
    expect(screen.getByText('Obrigatorio')).toBeInTheDocument();
    expect(screen.queryByText('Como no documento')).not.toBeInTheDocument();
  });

  it('aceita foco e blur sem quebrar (borda animada depende do estado)', () => {
    render(<EliteFormField label="Nome" id="nome" />);
    const input = screen.getByLabelText('Nome');
    input.focus();
    expect(input).toHaveFocus();
    input.blur();
    expect(input).not.toHaveFocus();
  });

  it('repassa value e onChange ao input', () => {
    const onChange = vi.fn();
    render(<EliteFormField label="Nome" id="nome" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});