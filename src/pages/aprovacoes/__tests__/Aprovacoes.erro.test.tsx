/**
 * QA-095/096/099: com a leitura de approval_history/approval_workflows/
 * approval_steps falhando, a tela mostrava 0 aprovadas / 0 rejeitadas /
 * 0 escalacoes como se fosse medicao — o aviso de erro em cima dizia o
 * contrario do numero logo ao lado.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const estadoDoHook = {
  allHistory: [] as unknown[],
  allSteps: [] as unknown[],
  allWorkflows: [] as unknown[],
  workflows: [] as unknown[],
  loading: false,
  error: null as string | null,
  fetchAllHistory: vi.fn(),
  fetchAllWorkflows: vi.fn(),
  fetchAllSteps: vi.fn(),
  checkEscalations: vi.fn(),
};

vi.mock('@/hooks/useApprovalWorkflow', () => ({
  useApprovalWorkflow: () => estadoDoHook,
}));

// Subcomponentes pesados: a tela em teste e a casca de KPIs, nao eles.
vi.mock('@/components/compras/DynamicApprovalMatrix', () => ({ DynamicApprovalMatrix: () => null }));
vi.mock('@/components/compras/PendingApprovalsList', () => ({ PendingApprovalsList: () => null }));
vi.mock('@/components/compras/approval/WorkflowDLQPanel', () => ({ WorkflowDLQPanel: () => null }));

import Aprovacoes from '../Aprovacoes';

const tela = () =>
  render(
    <MemoryRouter>
      <Aprovacoes />
    </MemoryRouter>,
  );

describe('Aprovacoes — leitura que falha nao pode virar numero (QA-095/096/099)', () => {
  beforeEach(() => {
    estadoDoHook.allHistory = [];
    estadoDoHook.allSteps = [];
    estadoDoHook.allWorkflows = [];
    estadoDoHook.workflows = [];
    estadoDoHook.loading = false;
    estadoDoHook.error = null;
  });

  it('sem erro e sem dado, zero continua sendo zero (a operacao de fato esta vazia)', () => {
    tela();
    const cartoes = screen.getAllByText('0');
    expect(cartoes.length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('com erro e nenhuma linha, os cartoes mostram — em vez de 0', () => {
    estadoDoHook.error = 'permission denied for table approval_history';
    tela();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    // Nenhum cartao pode exibir um zero inventado.
    expect(screen.queryByText('0')).toBeNull();
    // Pendentes, Aprovadas, Rejeitadas, Tempo Medio, Escalacoes + badge da aba.
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(5);
  });

  it('o detalhe do erro aparece para o suporte', () => {
    estadoDoHook.error = 'permission denied for table approval_history';
    tela();
    expect(screen.getByRole('alert').textContent).toContain('permission denied for table approval_history');
  });

  it('erro em UMA fonte com dado em outra mantem o numero parcial, nao esconde tudo', () => {
    // allWorkflows carregou; so o historico falhou. Esconder tudo perderia
    // informacao real — o aviso acima ja diz que pode estar incompleto.
    estadoDoHook.error = 'falha ao ler o historico';
    estadoDoHook.allWorkflows = [{ id: 'w1', status: 'approved' }];
    tela();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });

  it('a lista de historico explica a falha em vez de afirmar que nao ha decisao', () => {
    estadoDoHook.error = 'falha ao ler o historico';
    tela();
    // Radix so monta o conteudo da aba selecionada; a padrao e "Pendentes".
    const aba = screen.getByRole('tab', { name: /Histórico/i });
    fireEvent.mouseDown(aba);
    fireEvent.focus(aba);
    fireEvent.click(aba);
    expect(screen.queryByText(/Nenhuma decisão de aprovação registrada até agora/)).toBeNull();
    expect(screen.getByText(/Não foi possível ler as decisões de aprovação/)).toBeInTheDocument();
  });
});
