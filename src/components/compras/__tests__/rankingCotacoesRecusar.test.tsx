/**
 * O comparativo so oferecia Editar e Excluir: nao havia como recusar a proposta,
 * embora 'rejeitada' seja valor do CHECK de cotacoes e o trigger admita
 * pendente/analisando -> rejeitada. Aqui provamos o botao, o bloqueio proprio da
 * recusa e que a linha certa e recusada.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

import { RankingCotacoes } from '../RankingCotacoes';

const cot = (id: string, fornecedor: string, total: number) => ({
  id,
  fornecedor,
  valorUnitario: total,
  quantidadeDisponivel: 1,
  prazoEntrega: 5,
  frete: 0,
  freteInfo: 'Incluso',
  condicaoPagamento: 'À vista',
  total,
});

const cotacoes = [cot('a', 'Fornecedor A', 100), cot('b', 'Fornecedor B', 200)];

describe('RankingCotacoes - recusar proposta', () => {
  it('sem onRecusar o botao nao aparece (somente leitura do fluxo antigo)', () => {
    render(
      <RankingCotacoes
        cotacoes={cotacoes}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{ onEditar: () => undefined, onExcluir: () => undefined, motivoBloqueio: () => null }}
      />,
    );
    expect(screen.queryByRole('button', { name: /Recusar cotação/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Excluir cotação/ })).toHaveLength(2);
  });

  it('chama onRecusar com o id da linha', () => {
    const onRecusar = vi.fn();
    render(
      <RankingCotacoes
        cotacoes={cotacoes}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{
          onEditar: () => undefined,
          onExcluir: () => undefined,
          onRecusar,
          motivoBloqueio: () => null,
          motivoBloqueioRecusa: () => null,
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Recusar cotação de Fornecedor B' }));
    expect(onRecusar).toHaveBeenCalledWith('b');
  });

  it('bloqueio proprio da recusa desabilita so o Recusar', () => {
    render(
      <RankingCotacoes
        cotacoes={[cot('a', 'Fornecedor A', 100)]}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{
          onEditar: () => undefined,
          onExcluir: () => undefined,
          onRecusar: () => undefined,
          motivoBloqueio: () => null,
          motivoBloqueioRecusa: () => 'Cotação aprovada: o banco não admite recusar a partir desse estado.',
        }}
      />,
    );
    const recusar = screen.getByRole('button', { name: 'Recusar cotação de Fornecedor A' });
    expect(recusar).toBeDisabled();
    expect(recusar).toHaveAttribute('title', expect.stringContaining('não admite recusar'));
    expect(screen.getByRole('button', { name: 'Excluir cotação de Fornecedor A' })).not.toBeDisabled();
  });

  it('sem motivoBloqueioRecusa cai no bloqueio geral de Editar/Excluir', () => {
    render(
      <RankingCotacoes
        cotacoes={[cot('a', 'Fornecedor A', 100)]}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{
          onEditar: () => undefined,
          onExcluir: () => undefined,
          onRecusar: () => undefined,
          motivoBloqueio: () => 'Cotação ligada ao pedido PED-1',
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Recusar cotação de Fornecedor A' })).toBeDisabled();
  });
});
