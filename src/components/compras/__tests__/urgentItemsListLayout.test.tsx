import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { UrgentItemsList } from '../UrgentItemsList';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('../dashboard/UrgencyDetailsSheet', () => ({ UrgencyDetailsSheet: () => null }));

/**
 * O card do painel varia de ~200px a ~760px com a mesma largura de janela.
 * jsdom não mede layout: este teste trava as classes que deixam a linha
 * quebrar pela largura do próprio card, sem zerar o título.
 */
describe('UrgentItemsList — título não é espremido em card estreito', () => {
  const titulo = 'Camisetas personalizadas para convenção anual de vendas';

  const renderizar = () =>
    render(
      <MemoryRouter>
        <UrgentItemsList
          items={[
            { id: 'SOL-1', dbId: 'a', produto: titulo, fornecedor: 'pendente', vencimento: '02/01/2027', urgencia: 'critico' },
          ]}
        />
      </MemoryRouter>,
    );

  it('quebra linha entre conteúdo e ações em vez de depender da largura da janela', () => {
    renderizar();
    const heading = screen.getByRole('heading', { name: titulo });
    const linhaDoTitulo = heading.parentElement!;
    const conteudo = linhaDoTitulo.parentElement!;
    const item = conteudo.parentElement!;

    expect(item).toHaveClass('flex-wrap');
    expect(item.className).not.toMatch(/sm:flex-row/);
    expect(conteudo).toHaveClass('basis-56', 'min-w-0');
    expect(linhaDoTitulo).toHaveClass('flex-wrap');
  });
});
