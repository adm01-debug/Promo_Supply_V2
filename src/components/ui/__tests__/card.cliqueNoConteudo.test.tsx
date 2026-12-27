import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Card } from '../card';

describe('Card: o brilho de hover nao pode cobrir o conteudo', () => {
  it('a camada decorativa nao recebe o clique', () => {
    const { container } = render(
      <Card>
        <input type="checkbox" aria-label="selecionar" />
      </Card>,
    );
    // Camada `absolute inset-0` fica por cima do que nao e posicionado: sem
    // `pointer-events-none` o checkbox da lista de solicitacoes nao marcava.
    const camada = container.firstElementChild?.firstElementChild;
    expect(camada?.className).toContain('pointer-events-none');
  });
});
