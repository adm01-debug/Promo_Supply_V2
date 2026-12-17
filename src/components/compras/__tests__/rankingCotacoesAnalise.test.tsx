/**
 * 'analisando' e valor do CHECK `cotacoes_status_check`, origem valida no
 * trigger `validate_cotacao_status_transition`, coluna do indice
 * `idx_cotacoes_dashboard` e metade de `STATUS_COTACAO_PENDENTE` no badge da
 * barra lateral -- mas nenhuma tela gravava nem mostrava esse status. Aqui
 * provamos o botao, o bloqueio e o selo na linha certa.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

import { RankingCotacoes } from '../RankingCotacoes';

const cot = (id: string, fornecedor: string, total: number, statusCotacao?: string) => ({
  id,
  fornecedor,
  valorUnitario: total,
  quantidadeDisponivel: 1,
  prazoEntrega: 5,
  frete: 0,
  freteInfo: 'Incluso',
  condicaoPagamento: 'À vista',
  total,
  statusCotacao,
});

const cotacoes = [cot('a', 'Fornecedor A', 100), cot('b', 'Fornecedor B', 200)];

const acoesBase = {
  onEditar: () => undefined,
  onExcluir: () => undefined,
  motivoBloqueio: () => null,
};

describe('RankingCotacoes - marcar em análise', () => {
  it('sem onAnalisar o botão não aparece', () => {
    render(
      <RankingCotacoes
        cotacoes={cotacoes}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={acoesBase}
      />,
    );
    expect(screen.queryByRole('button', { name: /Marcar em análise/ })).not.toBeInTheDocument();
  });

  it('chama onAnalisar com o id da linha', () => {
    const onAnalisar = vi.fn();
    render(
      <RankingCotacoes
        cotacoes={cotacoes}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{ ...acoesBase, onAnalisar, motivoBloqueioAnalise: () => null }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Marcar em análise a cotação de Fornecedor B' }));
    expect(onAnalisar).toHaveBeenCalledWith('b');
  });

  it('bloqueio próprio da análise desabilita só esse botão e explica o porquê', () => {
    render(
      <RankingCotacoes
        cotacoes={[cot('a', 'Fornecedor A', 100)]}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{
          ...acoesBase,
          onAnalisar: () => undefined,
          onRecusar: () => undefined,
          motivoBloqueioRecusa: () => null,
          motivoBloqueioAnalise: () => 'Esta proposta já está em análise.',
        }}
      />,
    );
    const analisar = screen.getByRole('button', { name: 'Marcar em análise a cotação de Fornecedor A' });
    expect(analisar).toBeDisabled();
    expect(analisar).toHaveAttribute('title', 'Esta proposta já está em análise.');
    expect(screen.getByRole('button', { name: 'Recusar cotação de Fornecedor A' })).not.toBeDisabled();
  });

  it('sem motivoBloqueioAnalise cai no bloqueio geral de Editar/Excluir', () => {
    render(
      <RankingCotacoes
        cotacoes={[cot('a', 'Fornecedor A', 100)]}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
        acoes={{ ...acoesBase, onAnalisar: () => undefined, motivoBloqueio: () => 'Cotação ligada ao pedido PED-1' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Marcar em análise a cotação de Fornecedor A' })).toBeDisabled();
  });

  it('mostra o selo "Em análise" só na proposta que está nesse status', () => {
    render(
      <RankingCotacoes
        cotacoes={[cot('a', 'Fornecedor A', 100, 'analisando'), cot('b', 'Fornecedor B', 200, 'pendente')]}
        quantidade={1}
        onSelecionar={() => undefined}
        selecionado={null}
      />,
    );
    expect(screen.getByTestId('cotacao-status-a')).toHaveTextContent('Em análise');
    expect(screen.queryByTestId('cotacao-status-b')).not.toBeInTheDocument();
  });
});
