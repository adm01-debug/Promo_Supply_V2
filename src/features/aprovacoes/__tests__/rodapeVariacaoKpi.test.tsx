import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApprovalKPIs } from '../components/ApprovalStats';

const metrics = (variacaoTaxaPontos: number | null, variacaoTempoHoras: number | null) => ({
  taxaAprovacao: 80,
  tempoMedioGeral: 4.2,
  totalAprovadas: 8,
  totalRejeitadas: 2,
  variacaoTaxaPontos,
  variacaoTempoHoras,
});

describe('rodape de variacao dos KPIs', () => {
  it('queda que arredonda para zero nao sai como "-0.0" com seta de alta', () => {
    // Number((-0.04).toFixed(1)) e -0: sem o `|| 0`, o texto saia "-0.0h" e o icone
    // de alta, porque -0 === 0 (verde) e -0 < 0 e false (seta para cima).
    render(<ApprovalKPIs metrics={metrics(-0.04, -0.04)} />);
    expect(screen.queryByText(/-0\.0/)).toBeNull();
    expect(screen.getAllByText(/sem variação vs período anterior/)).toHaveLength(2);
  });

  it('sem amostra anterior o rodape nao aparece', () => {
    render(<ApprovalKPIs metrics={metrics(null, null)} />);
    expect(screen.queryByText(/vs período anterior/)).toBeNull();
  });

  it('variacao real mostra sinal e direcao', () => {
    render(<ApprovalKPIs metrics={metrics(5.25, -1.5)} />);
    expect(screen.getByText('+5.3pp vs período anterior')).toBeTruthy();
    expect(screen.getByText('-1.5h vs período anterior')).toBeTruthy();
  });
});
