import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CotacaoManualModal, type ManualCotacaoData } from '../CotacaoManualModal';
import { toast } from '@/lib/feedbackToast';

/**
 * Etapa F2 (J2-02) - a quantidade digitada no modal era descartada pelo
 * chamador, entao cotar menos ou mais do que o pedido dava na mesma: o modal
 * nao sabia a quantidade da solicitacao e nao avisava nada. Com
 * `quantidadeSolicitada` a tela marca oferta parcial e cobra justificativa
 * quando a quantidade cotada passa do pedido.
 */

vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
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

const FORNECEDORES = [{ id: 'forn-1', nomeFantasia: 'Alfa Insumos' }] as any;

let salvo: ManualCotacaoData | null = null;

const montar = (quantidadeSolicitada?: number) => {
  const onSave = vi.fn((d: ManualCotacaoData) => { salvo = d; });
  render(
    <CotacaoManualModal
      open
      onOpenChange={() => {}}
      onSave={onSave}
      fornecedores={FORNECEDORES}
      quantidadeSolicitada={quantidadeSolicitada}
    />,
  );
  return onSave;
};

const preencher = ({ quantidade, observacoes }: { quantidade: string; observacoes?: string }) => {
  fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '12.5' } });
  const zeros = screen.getAllByPlaceholderText('0');
  fireEvent.change(zeros[0], { target: { value: quantidade } });
  fireEvent.change(zeros[1], { target: { value: '7' } });
  fireEvent.change(screen.getAllByTestId('opcoes')[0], { target: { value: 'forn-1' } });
  if (observacoes !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('Informações adicionais...'), { target: { value: observacoes } });
  }
};

const salvar = () => fireEvent.submit(document.querySelector('form') as HTMLFormElement);

beforeEach(() => {
  salvo = null;
  vi.mocked(toast.error).mockClear();
});

describe('CotacaoManualModal trata a quantidade ofertada contra a pedida', () => {
  it('oferta parcial nao e erro: salva a quantidade cotada e avisa na tela', () => {
    const onSave = montar(200);
    preencher({ quantidade: '60' });

    const aviso = screen.getByText(/Oferta parcial/i);
    expect(aviso.textContent).toContain('60 de 200');
    expect(aviso.textContent).toContain('faltam 140');

    salvar();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(salvo?.quantidadeDisponivel).toBe(60);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('acima do pedido sem justificativa nao salva e diz o porque', () => {
    const onSave = montar(200);
    preencher({ quantidade: '500' });

    expect(screen.getByText(/Acima do pedido \(200\)/i)).toBeTruthy();

    salvar();
    expect(onSave).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('acima da pedida (200)'));
  });

  it('acima do pedido com justificativa nas observacoes salva a quantidade cotada', () => {
    const onSave = montar(200);
    preencher({ quantidade: '500', observacoes: 'Lote minimo do fornecedor e 500 un' });

    salvar();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(salvo?.quantidadeDisponivel).toBe(500);
    expect(salvo?.observacoes).toBe('Lote minimo do fornecedor e 500 un');
  });

  it('quantidade exata nao mostra aviso nenhum', () => {
    montar(200);
    preencher({ quantidade: '200' });
    expect(screen.queryByText(/Oferta parcial/i)).toBeNull();
    expect(screen.queryByText(/Acima do pedido/i)).toBeNull();
    salvar();
    expect(salvo?.quantidadeDisponivel).toBe(200);
  });

  it('sem quantidade pedida conhecida nao inventa aviso nem trava o salvamento', () => {
    const onSave = montar(undefined);
    preencher({ quantidade: '500' });
    expect(screen.queryByText(/Oferta parcial/i)).toBeNull();
    expect(screen.queryByText(/Acima do pedido/i)).toBeNull();
    salvar();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(salvo?.quantidadeDisponivel).toBe(500);
  });

  it('quantidade zero ou negativa continua barrada com mensagem', () => {
    const onSave = montar(200);
    preencher({ quantidade: '0' });
    salvar();
    expect(onSave).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('quantidade inteira maior que zero'));
  });
});
