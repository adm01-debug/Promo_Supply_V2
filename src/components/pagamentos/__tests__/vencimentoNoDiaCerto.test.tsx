/**
 * PM-E679: prazo é um dia do calendário, sem hora. `new Date("AAAA-MM-DD")` cai às 21h do dia
 * anterior em São Paulo, e contar em blocos de 24 h fazia amanhã valer zero: a conta que vence
 * amanhã aparecia como "Vence Hoje". TZ=America/Sao_Paulo vem do vitest.config.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen } from '@testing-library/react';

import { EnhancedPedidoTimeline } from '@/components/compras/EnhancedPedidoTimeline';
import { useUpcomingDeliveries, type DeliveryEvent } from '@/components/compras/delivery-calendar/deliveryCalendarHelpers';
import type { Pagamento } from '@/hooks/usePagamentos';
import { parseDateValue } from '@/lib/utils';
import { PagamentoAdvancedKPIs } from '../PagamentoAdvancedKPIs';
import { PagamentoMobileCard } from '../PagamentoMobileCard';
import { PagamentoNotificationsWidget } from '../PagamentoNotificationsWidget';

vi.mock('@/components/mobile/SwipeableListItem', () => ({
  SwipeableListItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const conta = (data_vencimento: string) =>
  ({ id: 'p1', numero: 'PG-1', status: 'pendente', valor: 100, valor_pago: 0, data_vencimento }) as unknown as Pagamento;
const metrica = (titulo: string) => screen.getByText(titulo).closest('div')?.textContent ?? '';

// 28/12/2026 em São Paulo, de manhã e às 22h (já é dia 29 em UTC).
describe.each([['8h', '2026-12-28T11:00:00Z'], ['22h', '2026-12-29T01:00:00Z']])('às %s de 28/12', (_hora, agora) => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(agora)); });
  afterEach(() => { vi.useRealTimers(); });

  it.each([
    ['2026-12-27', 'Vencido'],
    ['2026-12-28', 'Vence Hoje'],
    ['2026-12-29', '1d restante'],
    ['2026-12-30', '2d restantes'],
  ])('cartão do celular: conta de %s mostra %s', (dia, rotulo) => {
    render(<PagamentoMobileCard pagamento={conta(dia)} onPagar={vi.fn()} />);
    expect(screen.getByText(rotulo)).toBeInTheDocument();
  });

  it('indicadores: conta de amanhã não conta como de hoje', () => {
    render(<PagamentoAdvancedKPIs pagamentos={[conta('2026-12-29')]} />);
    expect(metrica('Due Today')).toContain('0');
  });

  it('avisos: conta de depois de amanhã entra nos próximos 3 dias', () => {
    render(<PagamentoNotificationsWidget pagamentos={[conta('2026-12-30')]} />);
    expect(screen.getByText(/próximos 3 dias/i)).toBeInTheDocument();
  });

  it.each([
    ['2026-12-27', '1 dia(s) atrasado'],
    ['2026-12-28', 'Vence hoje'],
    ['2026-12-29', '1 dia(s) restante(s)'],
  ])('linha do tempo do pedido: prazo de %s mostra %s', (dia, rotulo) => {
    render(<EnhancedPedidoTimeline etapas={[]} pedidoNumero="1" prazoFinal={dia} />);
    expect(screen.getByText(rotulo)).toBeInTheDocument();
  });

  it('próximas entregas: hoje e o 7º dia entram, ontem e o 8º não', () => {
    const dias = ['2026-12-27', '2026-12-28', '2027-01-04', '2027-01-05'];
    const entregas = dias.map((dia) => ({ id: dia, date: parseDateValue(dia), status: 'scheduled' })) as DeliveryEvent[];
    const { result } = renderHook(() => useUpcomingDeliveries(entregas));
    expect(result.current.map((e) => e.id)).toEqual(['2026-12-28', '2027-01-04']);
  });
});
