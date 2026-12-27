/**
 * Tarefa 221 (PM-E679): aviso "vence hoje" nao pode aparecer como vencido.
 *
 * `data_vencimento` e coluna DATE. `new Date("AAAA-MM-DD")` ancora em UTC e vira
 * 21h do dia anterior em Sao Paulo, entao a conta que vence hoje entrava em
 * "Vencidas". TZ=America/Sao_Paulo vem do vitest.config.ts.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PagamentoNotificationsWidget } from '../PagamentoNotificationsWidget';
import type { Pagamento } from '@/hooks/usePagamentos';

function pagamento(extra: Partial<Pagamento>): Pagamento {
  return { id: 'p1', status: 'pendente', valor: 100, valor_pago: 0, ...extra } as Pagamento;
}

describe('PagamentoNotificationsWidget — data sem hora conta no dia local', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('conta que vence hoje nao aparece como vencida', () => {
    // 00:30 de 01/12/2026 em Sao Paulo (03:30 UTC): virada de mes, dia local 1o.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T03:30:00.000Z'));
    render(<PagamentoNotificationsWidget pagamentos={[pagamento({ data_vencimento: '2026-12-01' })]} />);

    expect(screen.queryByText(/vencido/i)).toBeNull();
    expect(screen.getByText(/vence\(m\) hoje/i)).toBeTruthy();
  });

  it('conta que venceu ontem continua aparecendo como vencida', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T03:30:00.000Z'));
    render(<PagamentoNotificationsWidget pagamentos={[pagamento({ data_vencimento: '2026-11-30' })]} />);

    expect(screen.getByText(/vencido/i)).toBeTruthy();
  });
});
