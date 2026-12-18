import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  adaptCotacoesFromDB,
  montarRenovacaoDeCotacao,
  rotuloExpiracao,
  separarCotacoesExpiradas,
  validadeSugeridaRenovacao,
} from '../cotacaoHelpers';
import { CotacoesExpiradasPanel } from '../CotacoesExpiradasPanel';

/**
 * CRON-01: o cron check-expiry-alerts grava cotacoes.status = 'expirada' e a
 * tela de cotacao nao lia o status: a proposta vencida aparecia no comparador
 * como valida e podia ser escolhida.
 */

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({}) } }));

const linha = (id: string, status: string, validade: string | null = '2026-12-01') => ({
  id,
  numero: `COT-${id}`,
  status,
  fornecedor_id: `forn-${id}`,
  validade_proposta: validade,
  fornecedor: { nome_fantasia: `Fornecedor ${id}`, razao_social: `Fornecedor ${id} LTDA` },
  valor_unitario: 10,
  quantidade: 5,
  prazo_entrega: 4,
  valor_frete: 20,
  condicao_pagamento: '30 dias',
  valor_total: 70,
});

describe('cotacoes expiradas - dados', () => {
  it('adaptCotacoesFromDB marca como expirada so a cotacao com status expirada', () => {
    const adaptadas = adaptCotacoesFromDB([linha('a', 'pendente'), linha('b', 'expirada'), linha('c', 'aprovada')]);

    expect(adaptadas.map((c) => c.expirada)).toEqual([false, true, false]);
    expect(adaptadas[1]).toMatchObject({ statusCotacao: 'expirada', validadeProposta: '2026-12-01', fornecedor_id: 'forn-b', numero: 'COT-b' });
  });

  it('separarCotacoesExpiradas tira a expirada das ativas, mantendo a ordem', () => {
    const { ativas, expiradas } = separarCotacoesExpiradas(
      adaptCotacoesFromDB([linha('a', 'pendente'), linha('b', 'expirada'), linha('c', 'analisando')]),
    );

    expect(ativas.map((c) => c.id)).toEqual(['a', 'c']);
    expect(expiradas.map((c) => c.id)).toEqual(['b']);
  });

  it('rotuloExpiracao formata dd/mm da validade e cai em "Expirada" sem data', () => {
    expect(rotuloExpiracao('2026-12-01')).toBe('Expirada em 01/12');
    expect(rotuloExpiracao(undefined)).toBe('Expirada');
    expect(rotuloExpiracao('')).toBe('Expirada');
  });

  it('validadeSugeridaRenovacao soma dias no calendario local', () => {
    expect(validadeSugeridaRenovacao(new Date(2026, 11, 28), 7)).toBe('2027-01-04');
    expect(validadeSugeridaRenovacao(new Date(2026, 11, 7), 0)).toBe('2026-12-07');
  });

  it('montarRenovacaoDeCotacao copia a oferta, usa a nova validade e avisa para reconfirmar o preco', () => {
    const [expirada] = adaptCotacoesFromDB([linha('b', 'expirada')]);

    const nova = montarRenovacaoDeCotacao(expirada, '2026-12-20');

    expect(nova).toMatchObject({
      fornecedor_id: 'forn-b',
      valor_unitario: 10,
      quantidade: 5,
      valor_frete: 20,
      prazo_entrega: 4,
      condicao_pagamento: '30 dias',
      validade_proposta: '2026-12-20',
    });
    expect(nova.observacoes).toContain('COT-b');
    expect(nova.observacoes).toContain('reconfirmar');
  });
});

describe('CotacoesExpiradasPanel', () => {
  const expiradas = adaptCotacoesFromDB([linha('b', 'expirada')]);

  it('nao renderiza nada quando nao ha expirada', () => {
    const { container } = render(
      <CotacoesExpiradasPanel expiradas={[]} mostrar={false} onAlternar={vi.fn()} podeRenovar onRenovar={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('oculta a lista por padrao e o filtro "Mostrar expiradas" aciona o alternar', () => {
    const onAlternar = vi.fn();
    render(<CotacoesExpiradasPanel expiradas={expiradas} mostrar={false} onAlternar={onAlternar} podeRenovar onRenovar={vi.fn()} />);

    expect(screen.getByText(/1 cotação expirou/)).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor b')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar expiradas' }));
    expect(onAlternar).toHaveBeenCalledTimes(1);
  });

  it('mostra selo com a data e renova com a nova validade escolhida', async () => {
    const onRenovar = vi.fn(async () => true);
    render(<CotacoesExpiradasPanel expiradas={expiradas} mostrar onAlternar={vi.fn()} podeRenovar onRenovar={onRenovar} />);

    expect(screen.getByText('Fornecedor b')).toBeInTheDocument();
    expect(screen.getByText('Expirada em 01/12')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nova validade'), { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByRole('button', { name: /Renovar validade/ }));

    await waitFor(() => expect(onRenovar).toHaveBeenCalledWith(expiradas[0], '2027-01-15'));
  });

  it('sem permissao de compra a lista aparece mas nao ha botao de renovar', () => {
    render(<CotacoesExpiradasPanel expiradas={expiradas} mostrar onAlternar={vi.fn()} podeRenovar={false} onRenovar={vi.fn()} />);

    expect(screen.getByText('Expirada em 01/12')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Renovar validade/ })).not.toBeInTheDocument();
  });
});
