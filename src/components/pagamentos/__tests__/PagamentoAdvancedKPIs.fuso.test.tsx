/**
 * Tarefa 221 (PM-E679, segunda parte): conta e comparacao com data sem hora.
 *
 * `data_vencimento`/`data_pagamento` sao colunas DATE. `new Date("AAAA-MM-DD")`
 * ancora em UTC e vira 21h do dia anterior em Sao Paulo, entao a conta que vence
 * hoje entrava como vencida. Os testes rodam com TZ=America/Sao_Paulo
 * (vitest.config.ts) e falham se o componente voltar a comparar dia UTC.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PagamentoAdvancedKPIs } from '../PagamentoAdvancedKPIs';
import type { Pagamento } from '@/hooks/usePagamentos';

function pagamento(extra: Partial<Pagamento>): Pagamento {
  return {
    id: 'p1',
    status: 'pendente',
    valor: 100,
    valor_pago: 0,
    ...extra,
  } as Pagamento;
}

/** Valor do cartao de metrica pelo titulo. */
function metrica(titulo: string): string {
  const card = screen.getByText(titulo).closest('div');
  return card?.textContent ?? '';
}

describe('PagamentoAdvancedKPIs — data sem hora conta no dia local', () => {
  beforeEach(() => {
    // 01:30 de 27/12/2026 em Sao Paulo: em UTC ja e 27/12 04:30, mas o dia local
    // e o mesmo. Virada de mes coberta pelo teste do calendario.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-27T04:30:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('conta que vence hoje nao e vencida', () => {
    render(<PagamentoAdvancedKPIs pagamentos={[pagamento({ data_vencimento: '2026-12-27' })]} />);

    expect(metrica('Overdue')).toContain('0');
    expect(metrica('Due Today')).toContain('1');
  });

  it('conta que venceu ontem continua vencida', () => {
    render(<PagamentoAdvancedKPIs pagamentos={[pagamento({ data_vencimento: '2026-12-26' })]} />);

    expect(metrica('Overdue')).toContain('1');
    expect(metrica('Due Today')).toContain('0');
  });

  it('vence hoje nao entra no valor vencido', () => {
    render(<PagamentoAdvancedKPIs pagamentos={[pagamento({ data_vencimento: '2026-12-27', valor: 250 })]} />);

    // O subtitulo do cartao "Overdue" e o valor vencido; o espaco pode ser
    // no-break dependendo do ICU instalado, entao comparamos sem espaco.
    const semEspaco = metrica('Overdue').replace(/\s/g, '');
    expect(semEspaco).toContain('R$0,00');
  });

  it('pago no dia 1o conta no mes atual', () => {
    render(
      <PagamentoAdvancedKPIs
        pagamentos={[pagamento({ status: 'pago', data_vencimento: '2026-12-01', data_pagamento: '2026-12-01' })]}
      />,
    );

    // R$ 100,00 no cartao "Paid (Month)" - com dia UTC o dia 1o caia em novembro.
    expect(metrica('Paid (Month)')).toContain('100');
  });
});
