/**
 * Tarefa 221 (PM-E679): calendario de vencimentos e fluxo de caixa por dia local.
 *
 * `data_vencimento` e coluna DATE. Sem `parseLocalDate` a conta do dia 1o caia no
 * dia 31 do mes anterior (meia-noite UTC) e o "hoje" do calendario marcava o dia
 * errado ate as 21h em Sao Paulo. TZ=America/Sao_Paulo vem do vitest.config.ts.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PagamentoFinancialDashboard } from '../PagamentoFinancialDashboard';
import type { Pagamento } from '@/hooks/usePagamentos';

function pagamento(extra: Partial<Pagamento>): Pagamento {
  return { id: 'p1', status: 'pendente', valor: 100, valor_pago: 0, ...extra } as Pagamento;
}

describe('PagamentoFinancialDashboard — calendario no dia local', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hoje e o dia 1o: vencimento do dia 1o conta no mes certo, nao no dia 31', () => {
    // 22h de 30/11/2026 em Sao Paulo (01/12 01:00 UTC): o mes local ainda e
    // novembro. Em dia UTC o calendario pulava para dezembro e a conta de
    // 01/12 entrava no mes errado.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T01:00:00.000Z'));
    render(<PagamentoFinancialDashboard pagamentos={[pagamento({ data_vencimento: '2026-12-01', valor: 250 })]} />);

    // O cabecalho do calendario diz novembro (mes local); o dia 1o nao aparece.
    expect(screen.getByText(/Vencimentos - novembro 2026/i)).toBeTruthy();
    expect(screen.getAllByTitle(/1 vencimento\(s\)/)).toHaveLength(1);
  });

  it('vencimento de ontem (ultimo dia do mes anterior) nao aparece neste mes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T03:30:00.000Z'));
    render(<PagamentoFinancialDashboard pagamentos={[pagamento({ data_vencimento: '2026-11-30' })]} />);

    expect(screen.queryByTitle(/1 vencimento\(s\)/)).toBeNull();
  });
});
