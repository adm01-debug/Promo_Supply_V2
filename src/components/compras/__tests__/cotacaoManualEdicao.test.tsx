import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CotacaoManualModal, type ManualCotacaoData } from '../CotacaoManualModal';
import { RankingCotacoes } from '../RankingCotacoes';

vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => {
  const Ctx = React.createContext<{ valor: string; aoTrocar?: (v: string) => void }>({ valor: '' });
  const Select = ({ value, onValueChange, children }: any) => (
    <Ctx.Provider value={{ valor: value ?? '', aoTrocar: onValueChange }}>{children}</Ctx.Provider>
  );
  const SelectTrigger = () => null;
  const SelectValue = () => null;
  const SelectContent = ({ children }: any) => {
    const { valor, aoTrocar } = React.useContext(Ctx);
    return (
      <select data-testid="opcoes" value={valor} onChange={(e) => aoTrocar?.(e.target.value)}>
        {children}
      </select>
    );
  };
  const SelectItem = ({ value, children }: any) => <option value={value}>{children}</option>;
  return { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
});

const FORNECEDORES = [
  { id: 'forn-1', nomeFantasia: 'Alfa Insumos' },
  { id: 'forn-2', nomeFantasia: 'Papelaria Central' },
] as any;

const COTACAO = {
  fornecedor_id: 'forn-2',
  valor_unitario: 12.5,
  quantidade: 40,
  prazo_entrega: 6,
  valor_frete: 30,
  condicao_pagamento: '45 dias',
  validade_proposta: '2026-12-31T00:00:00+00:00',
  observacoes: 'Retirada na fabrica',
};

describe('CotacaoManualModal em modo edicao', () => {
  it('sem cotacao o titulo e de cotacao nova e o formulario vem vazio', () => {
    render(<CotacaoManualModal open onOpenChange={() => {}} onSave={() => {}} fornecedores={FORNECEDORES} />);
    expect(screen.getByText('Nova cotação')).toBeTruthy();
    expect((screen.getByPlaceholderText('0,00') as HTMLInputElement).value).toBe('');
  });

  it('com cotacao preenche o formulario e devolve os campos editados', () => {
    const onSave = vi.fn((_d: ManualCotacaoData) => {});
    render(<CotacaoManualModal open onOpenChange={() => {}} onSave={onSave} fornecedores={FORNECEDORES} cotacao={COTACAO} />);
    expect(screen.getByText('Editar cotação')).toBeTruthy();
    expect((screen.getByPlaceholderText('0,00') as HTMLInputElement).value).toBe('12.5');

    fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '11' } });
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      fornecedor_id: 'forn-2',
      valorUnitario: 11,
      quantidadeDisponivel: 40,
      prazoEntrega: 6,
      frete: 30,
      condicaoPagamento: '45 dias',
      validadeProposta: '2026-12-31',
      observacoes: 'Retirada na fabrica',
    }));
  });

  it('condicao de texto livre fora da lista e preservada em vez de virar "À vista"', () => {
    const onSave = vi.fn((_d: ManualCotacaoData) => {});
    render(<CotacaoManualModal open onOpenChange={() => {}} onSave={onSave} fornecedores={FORNECEDORES} cotacao={{ ...COTACAO, condicao_pagamento: '28 ddl' }} />);
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ condicaoPagamento: '28 ddl' }));
  });
});

describe('RankingCotacoes: Editar e Excluir', () => {
  const COTACOES = [
    { id: 'c1', fornecedor: 'Alfa', valorUnitario: 10, quantidadeDisponivel: 10, prazoEntrega: 5, frete: 0, freteInfo: 'Incluso', condicaoPagamento: 'À vista', total: 100 },
    { id: 'c2', fornecedor: 'Beta', valorUnitario: 12, quantidadeDisponivel: 10, prazoEntrega: 7, frete: 0, freteInfo: 'Incluso', condicaoPagamento: 'À vista', total: 120 },
  ];

  it('sem acoes nao mostra os botoes', () => {
    render(<RankingCotacoes cotacoes={COTACOES} quantidade={10} onSelecionar={() => {}} selecionado={null} />);
    expect(screen.queryByText('Editar')).toBeNull();
    expect(screen.queryByText('Excluir')).toBeNull();
  });

  it('chama os callbacks com o id e desabilita com explicacao quando bloqueada', () => {
    const onEditar = vi.fn();
    const onExcluir = vi.fn();
    const motivo = 'Cotação selecionada: preço congelado.';
    render(
      <RankingCotacoes
        cotacoes={COTACOES}
        quantidade={10}
        onSelecionar={() => {}}
        selecionado={null}
        acoes={{ onEditar, onExcluir, motivoBloqueio: (id) => (id === 'c2' ? motivo : null) }}
      />,
    );
    fireEvent.click(screen.getByLabelText('Editar cotação de Alfa'));
    fireEvent.click(screen.getByLabelText('Excluir cotação de Alfa'));
    expect(onEditar).toHaveBeenCalledWith('c1');
    expect(onExcluir).toHaveBeenCalledWith('c1');

    expect((screen.getByLabelText('Editar cotação de Beta') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Excluir cotação de Beta') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(motivo)).toBeTruthy();
  });
});
