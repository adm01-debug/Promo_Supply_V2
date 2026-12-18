/** Lixeira da lista de licitacoes: exige dialogo de confirmacao que cita as propostas. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const deleteLicitacao = vi.hoisted(() => vi.fn());
const contar = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useLicitacoes', () => ({
  useLicitacoes: () => ({
    licitacoes: [{
      id: 'l1', numero: 'LIC-1', titulo: 'Canetas', modalidade: 'pregao', status: 'rascunho',
      valor_estimado: 10, data_abertura: null, is_live: false,
    }],
    isLoading: false,
    createLicitacao: vi.fn(),
    updateLicitacao: vi.fn(),
    deleteLicitacao,
  }),
  contarDependentesLicitacao: contar,
  motivoBloqueioExclusao: (d: { homologada: boolean; temVencedor: boolean }) =>
    d.homologada || d.temVencedor ? 'Licitação homologada ou com proposta vencedora não pode ser excluída.' : null,
}));
vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [], loading: false, error: null }) }));
vi.mock('@/features/layout/components/ModuleErrorBoundary', () => ({
  ModuleErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/licitacoes/ReverseAuctionRoom', () => ({ ReverseAuctionRoom: () => null }));
vi.mock('../LicitacaoDetailDialog', () => ({
  LicitacaoDetailDialog: () => null,
  modalidadeLabels: { pregao: 'Pregão' },
  statusConfig: { rascunho: { label: 'Rascunho', variant: 'secondary' } },
}));

import Licitacoes from '../Licitacoes';

beforeEach(() => {
  deleteLicitacao.mockReset().mockResolvedValue(true);
  contar.mockReset();
});

describe('Licitacoes - excluir', () => {
  it('abre dialogo com o numero de propostas e so apaga ao confirmar', async () => {
    contar.mockResolvedValue({ propostas: 4, lances: 0, homologada: false, temVencedor: false });
    render(<MemoryRouter><Licitacoes /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Excluir'));
    expect(deleteLicitacao).not.toHaveBeenCalled();
    await screen.findByText(/4 proposta\(s\)/);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir definitivamente' }));
    await waitFor(() => expect(deleteLicitacao).toHaveBeenCalledWith('l1'));
  });

  it('desabilita a confirmacao quando homologada', async () => {
    contar.mockResolvedValue({ propostas: 2, lances: 0, homologada: true, temVencedor: true });
    render(<MemoryRouter><Licitacoes /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Excluir'));
    await screen.findByText(/não pode ser excluída/);
    expect(screen.getByRole('button', { name: 'Excluir definitivamente' })).toBeDisabled();
    expect(deleteLicitacao).not.toHaveBeenCalled();
  });

  it('desabilita a confirmacao quando a contagem falha', async () => {
    contar.mockRejectedValue(new Error('rede'));
    render(<MemoryRouter><Licitacoes /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Excluir'));
    await screen.findByText(/Não foi possível conferir/);
    expect(screen.getByRole('button', { name: 'Excluir definitivamente' })).toBeDisabled();
  });
});
