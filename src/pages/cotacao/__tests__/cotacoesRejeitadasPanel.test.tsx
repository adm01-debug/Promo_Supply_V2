import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

import { CotacoesRejeitadasPanel } from '../CotacoesRejeitadasPanel';
import type { CotacaoAPI } from '../cotacaoHelpers';

const cot = (over: Partial<CotacaoAPI>): CotacaoAPI => ({
  id: 'c1',
  fornecedor: 'Fornecedor A',
  status: 'encontrado',
  valorUnitario: 10,
  quantidadeDisponivel: 1,
  prazoEntrega: 5,
  frete: 0,
  freteInfo: 'Incluso',
  condicaoPagamento: 'À vista',
  total: 1234.5,
  rejeitada: true,
  ...over,
});

describe('CotacoesRejeitadasPanel', () => {
  it('sem recusada nao ocupa espaco na tela', () => {
    const { container } = render(
      <CotacoesRejeitadasPanel
        rejeitadas={[]}
        mostrar
        onAlternar={() => undefined}
        podeReabrir
        onReabrir={async () => true}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra o motivo gravado da recusa', () => {
    render(
      <CotacoesRejeitadasPanel
        rejeitadas={[cot({ justificativa: 'Preço acima do orçamento aprovado' })]}
        mostrar
        onAlternar={() => undefined}
        podeReabrir
        onReabrir={async () => true}
      />,
    );
    expect(screen.getByText(/Preço acima do orçamento aprovado/)).toBeInTheDocument();
    expect(screen.getByText('Recusada')).toBeInTheDocument();
  });

  it('diz quando a recusa veio sem motivo, em vez de mostrar vazio', () => {
    render(
      <CotacoesRejeitadasPanel
        rejeitadas={[cot({ justificativa: undefined })]}
        mostrar
        onAlternar={() => undefined}
        podeReabrir
        onReabrir={async () => true}
      />,
    );
    expect(screen.getByText('Recusada sem motivo registrado.')).toBeInTheDocument();
  });

  it('fechado, conta as recusadas e nao lista nenhuma', () => {
    render(
      <CotacoesRejeitadasPanel
        rejeitadas={[cot({ id: 'a' }), cot({ id: 'b', fornecedor: 'Fornecedor B' })]}
        mostrar={false}
        onAlternar={() => undefined}
        podeReabrir
        onReabrir={async () => true}
      />,
    );
    expect(screen.getByText('2 propostas recusadas saíram da comparação.')).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor B')).not.toBeInTheDocument();
  });

  it('quem nao pode mexer em cotacao so ve, sem botao de reabrir', () => {
    render(
      <CotacoesRejeitadasPanel
        rejeitadas={[cot({})]}
        mostrar
        onAlternar={() => undefined}
        podeReabrir={false}
        onReabrir={async () => true}
      />,
    );
    expect(screen.queryByRole('button', { name: /Reabrir cotação/ })).not.toBeInTheDocument();
  });

  it('Reabrir chama o handler com a cotacao da linha', async () => {
    const onReabrir = vi.fn(async (_cotacao: CotacaoAPI) => true);
    render(
      <CotacoesRejeitadasPanel
        rejeitadas={[cot({ id: 'a' }), cot({ id: 'b', fornecedor: 'Fornecedor B' })]}
        mostrar
        onAlternar={() => undefined}
        podeReabrir
        onReabrir={onReabrir}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir cotação de Fornecedor B' }));
    await waitFor(() => expect(onReabrir).toHaveBeenCalledTimes(1));
    expect(onReabrir.mock.calls[0][0]).toMatchObject({ id: 'b' });
  });
});
