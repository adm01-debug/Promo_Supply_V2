/**
 * UX-05 / etapa 233: o cartao de pagamento no mobile abria SO por clique. Sem
 * `role`/`tabIndex`/`onKeyDown`, quem navega por teclado nao tinha como abrir o
 * pagamento -- o mesmo defeito que `PedidoMobileCard.tsx:144-148` ja havia
 * corrigido. Estes testes travam o comportamento nos dois sentidos: com `onView`
 * o cartao e interativo por teclado; sem `onView` ele NAO entra na ordem de
 * tabulacao (um cartao que nao faz nada nao deve receber foco).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PagamentoMobileCard } from '../PagamentoMobileCard';
import type { Pagamento } from '@/hooks/usePagamentos';

vi.mock('@/components/mobile/SwipeableListItem', () => ({
  SwipeableListItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const pagamento = {
  id: 'pg-1',
  numero: 'PG-2026-0042',
  status: 'pendente',
  valor: 1500,
  data_vencimento: '2026-12-31',
} as unknown as Pagamento;

const montar = (onView?: (p: Pagamento) => void) =>
  render(
    <PagamentoMobileCard pagamento={pagamento} onPagar={vi.fn()} onView={onView} />,
  );

describe('PagamentoMobileCard — teclado (UX-05 / etapa 233)', () => {
  it('com onView, o cartao e um botao focavel e rotulado', () => {
    montar(vi.fn());
    const cartao = screen.getByRole('button', { name: /Ver detalhes do pagamento PG-2026-0042/i });
    expect(cartao).toHaveAttribute('tabIndex', '0');
  });

  it('Enter abre o pagamento', () => {
    const onView = vi.fn();
    montar(onView);
    fireEvent.keyDown(screen.getByRole('button', { name: /Ver detalhes do pagamento/i }), { key: 'Enter' });
    expect(onView).toHaveBeenCalledTimes(1);
    expect(onView).toHaveBeenCalledWith(pagamento);
  });

  it('Espaco abre o pagamento (e nao rola a pagina)', () => {
    const onView = vi.fn();
    montar(onView);
    const cartao = screen.getByRole('button', { name: /Ver detalhes do pagamento/i });
    const evento = fireEvent.keyDown(cartao, { key: ' ', cancelable: true });
    expect(onView).toHaveBeenCalledTimes(1);
    // preventDefault chamado: fireEvent devolve false quando o default foi impedido.
    expect(evento).toBe(false);
  });

  it('outra tecla nao abre nada', () => {
    const onView = vi.fn();
    montar(onView);
    const cartao = screen.getByRole('button', { name: /Ver detalhes do pagamento/i });
    for (const key of ['a', 'Tab', 'Escape', 'ArrowDown']) {
      fireEvent.keyDown(cartao, { key });
    }
    expect(onView).not.toHaveBeenCalled();
  });

  it('o clique continua funcionando', () => {
    const onView = vi.fn();
    montar(onView);
    fireEvent.click(screen.getByRole('button', { name: /Ver detalhes do pagamento/i }));
    expect(onView).toHaveBeenCalledTimes(1);
  });

  it('sem onView o cartao NAO entra na ordem de tabulacao', () => {
    montar(undefined);
    expect(screen.queryByRole('button', { name: /Ver detalhes do pagamento/i })).toBeNull();
  });
});
