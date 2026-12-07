import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Licitacao } from '@/hooks/useLicitacoes';

const addProposta = vi.fn().mockResolvedValue({ id: 'novo' });
const avaliarProposta = vi.fn().mockResolvedValue(true);
let propostas: unknown[] = [];

vi.mock('@/hooks/useLicitacoes', () => ({
  useLicitacaoPropostas: () => ({
    propostas, isLoading: false, addProposta, avaliarProposta, selectWinner: vi.fn(), invalidate: vi.fn(),
  }),
}));

import { LicitacaoDetailDialog } from '../LicitacaoDetailDialog';

const licitacao = (p: Partial<Licitacao> = {}) => ({
  id: 'l1', titulo: 'Canetas', numero: 'L-1', status: 'em_andamento', tipo: 'tecnica_preco',
  modalidade: 'pregao', valor_estimado: 1000, ...p,
}) as unknown as Licitacao;

const proposta = (p: Record<string, unknown> = {}) => ({
  id: 'p1', fornecedor_id: 'f1', valor_proposta: 900, prazo_entrega: 5, status: 'submetida',
  vencedora: false, desclassificada: false, score_preco: 100, score_tecnico: 50, score_total: 70,
  fornecedor: { razao_social: 'Forn A', cnpj: '1' }, ...p,
});

const renderDialog = (l: Licitacao) =>
  render(<LicitacaoDetailDialog licitacao={l} open onClose={vi.fn()} onUpdate={vi.fn()} fornecedores={[]} />);

describe('LicitacaoDetailDialog — nota e ranking das propostas', () => {
  beforeEach(() => { vi.clearAllMocks(); propostas = [proposta()]; });

  it('mostra a nota total de cada proposta', () => {
    renderDialog(licitacao());
    expect(screen.getByText('70.0')).toBeInTheDocument();
  });

  it('tecnica_preco: avalia a proposta com a nota tecnica e o total recalculado (60/40)', async () => {
    renderDialog(licitacao());
    fireEvent.change(screen.getByLabelText('Nota técnica de Forn A'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Avaliar' }));
    // 90*0,6 + 100*0,4 = 94
    await waitFor(() => expect(avaliarProposta).toHaveBeenCalledWith('p1', 90, 94));
  });

  it('menor_preco nao pede nota tecnica', () => {
    renderDialog(licitacao({ tipo: 'menor_preco' }));
    expect(screen.queryByLabelText('Nota técnica de Forn A')).toBeNull();
  });

  it('licitacao homologada nao permite reavaliar', () => {
    renderDialog(licitacao({ status: 'homologada' }));
    expect(screen.queryByRole('button', { name: 'Avaliar' })).toBeNull();
  });
});
