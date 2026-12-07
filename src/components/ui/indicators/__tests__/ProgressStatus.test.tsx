import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProgressStatus } from '../ProgressAndTrend';

describe('ProgressStatus', () => {
  it('mostra a porcentagem inteira de uma fracao normal', () => {
    render(<ProgressStatus current={3} total={4} animated={false} />);
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('total zero nao vira NaN%', () => {
    render(<ProgressStatus current={0} total={0} animated={false} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.queryByText('NaN%')).not.toBeInTheDocument();
  });

  it('total zero com current maior tambem nao vira Infinity%', () => {
    render(<ProgressStatus current={5} total={0} animated={false} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('nao passa de 100% quando current excede total', () => {
    render(<ProgressStatus current={7} total={5} animated={false} />);
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('mostra o label quando informado', () => {
    render(<ProgressStatus current={1} total={2} label="Aprovadas" animated={false} />);
    expect(screen.getByText('Aprovadas')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });
});