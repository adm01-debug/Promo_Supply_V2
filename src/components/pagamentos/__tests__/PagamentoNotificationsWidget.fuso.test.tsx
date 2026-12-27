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

  it('conta que vence hoje nao aparece como vencida (22h de Sao Paulo)', () => {
    // 22h de 01/12/2026 em Sao Paulo (02/12 01:00 UTC): o dia UTC ja e o 2,
    // entao `data_vencimento < hoje.toISOString()` dava a conta de hoje como
    // vencida antes da meia-noite.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T01:00:00.000Z'));
    render(<PagamentoNotificationsWidget pagamentos={[pagamento({ data_vencimento: '2026-12-01' })]} />);

    expect(screen.queryByText(/vencido/i)).toBeNull();
    expect(screen.getByText(/vence\(m\) hoje/i)).toBeTruthy();
  });

  it('conta que venceu ontem continua aparecendo como vencida', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T01:00:00.000Z'));
    render(<PagamentoNotificationsWidget pagamentos={[pagamento({ data_vencimento: '2026-11-30' })]} />);

    expect(screen.getByText(/vencido/i)).toBeTruthy();
  });

  it('conta que vence amanha aparece como "amanha", nao como "hoje" (22h de Sao Paulo)', () => {
    // 22h de 01/12/2026 em Sao Paulo: `hoje.toISOString()` e 02/12, entao o
    // "amanha" calculado virava 03/12 e a conta de 02/12 sumia do canal.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T01:00:00.000Z'));
    render(<PagamentoNotificationsWidget pagamentos={[pagamento({ data_vencimento: '2026-12-02' })]} />);

    // `amanha` saia de `hoje.toISOString() + 1 dia`: em dia UTC o 02/12 virava
    // 01/12 e a conta entrava no bloco "vence hoje".
    expect(screen.getByText(/vence\(m\) amanh/i)).toBeTruthy();
    expect(screen.queryByText(/vence\(m\) hoje/i)).toBeNull();
  });
});
