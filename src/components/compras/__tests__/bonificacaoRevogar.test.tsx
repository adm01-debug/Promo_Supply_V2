import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { SupplierBonificationsPanel } from '../SupplierBonificationsPanel';

/**
 * O painel de bonificacoes de fornecedor sabia lancar e nao sabia desfazer:
 * havia insert (SupplierBonificationsPanel.tsx:86) e a coluna Status mostrava
 * Ativa/Inativa, mas nada no app escrevia `is_active` depois do cadastro
 * (grep por update em supplier_bonifications em src/ = 0 antes desta mudanca).
 * Desconto negociado com percentual errado ficava valendo para sempre e
 * seguia contando no painel de compliance.
 *
 * Estes testes travam o fluxo completo: revogar com confirmacao, reativar, e
 * nada disso para quem a RLS nao deixa gravar (policy "Admins coordinators can
 * manage bonifications").
 */

const { updateSpy, eqSpy, papeis } = vi.hoisted(() => ({
  updateSpy: vi.fn(),
  eqSpy: vi.fn(),
  papeis: { atual: ['admin'] as string[] },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }) }),
      insert: vi.fn(),
      update: (valores: unknown) => {
        updateSpy(valores);
        return { eq: (coluna: string, valor: string) => { eqSpy(coluna, valor); return Promise.resolve({ error: null }); } };
      },
    }),
  },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    tenantId: 't1',
    organizationId: 'o1',
    hasRole: (papel: string | string[]) => {
      const pedidos = Array.isArray(papel) ? papel : [papel];
      return pedidos.some((p) => papeis.atual.includes(p));
    },
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const linhaAtiva = {
  id: 'bon-1',
  fornecedor_id: 'f1',
  bonification_type: 'discount',
  value_percent: 7.5,
  reason: 'Entrega no prazo em 2026',
  period_start: '2026-01-01',
  period_end: null,
  is_active: true,
  fornecedor: { razao_social: 'Acme LTDA', nome_fantasia: 'Acme' },
};
const linhaInativa = { ...linhaAtiva, id: 'bon-2', is_active: false };

const bonificacoes = { atual: [linhaAtiva] as unknown[] };

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data: queryKey[0] === 'supplier-bonifications' ? bonificacoes.atual : [],
    isLoading: false,
  }),
  useMutation: ({ mutationFn }: { mutationFn: (v: unknown) => Promise<unknown> }) => ({
    mutate: (v: unknown) => { void mutationFn(v); },
    isPending: false,
  }),
}));

// O Radix do AlertDialog nao monta no jsdom; renderizar direto deixa medir o
// conteudo da confirmacao, no mesmo padrao de digitalSignaturePersistida.
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="confirmacao">{children}</div> : null,
  AlertDialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: { children: React.ReactNode }) => <button type="button">{children}</button>,
  AlertDialogAction: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>{children}</button>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  papeis.atual = ['admin'];
  bonificacoes.atual = [linhaAtiva];
  cleanup();
});

describe('SupplierBonificationsPanel — revogar e reativar', () => {
  it('bonificacao ativa oferece Revogar', () => {
    render(<SupplierBonificationsPanel />);
    expect(screen.getByText('Revogar')).toBeTruthy();
    expect(screen.queryByText('Reativar')).toBeNull();
  });

  it('revogar pede confirmacao antes de gravar', () => {
    render(<SupplierBonificationsPanel />);
    fireEvent.click(screen.getByText('Revogar'));

    expect(screen.getByTestId('confirmacao')).toBeTruthy();
    expect(screen.getByText('Revogar esta bonificação?')).toBeTruthy();
    // A confirmacao diz o efeito no numero que o negocio olha.
    expect(screen.getByText(/sai da contagem de bonificações ativas/)).toBeTruthy();
    expect(screen.getByText(/Desconto de 7\.5% para Acme/)).toBeTruthy();
    // Nada foi gravado so por abrir a confirmacao.
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('confirmar desliga is_active da linha certa, sem apagar o registro', () => {
    render(<SupplierBonificationsPanel />);
    fireEvent.click(screen.getByText('Revogar'));
    // O botao de acao do dialogo, nao o da tabela.
    const botoes = screen.getAllByText('Revogar');
    fireEvent.click(botoes[botoes.length - 1]);

    expect(updateSpy).toHaveBeenCalledWith({ is_active: false });
    expect(eqSpy).toHaveBeenCalledWith('id', 'bon-1');
  });

  it('bonificacao inativa oferece Reativar e grava is_active true na hora', () => {
    bonificacoes.atual = [linhaInativa];
    render(<SupplierBonificationsPanel />);

    expect(screen.queryByText('Revogar')).toBeNull();
    fireEvent.click(screen.getByText('Reativar'));
    expect(updateSpy).toHaveBeenCalledWith({ is_active: true });
    expect(eqSpy).toHaveBeenCalledWith('id', 'bon-2');
  });

  it('quem a RLS nao deixa gravar nao ve a coluna de acoes', () => {
    papeis.atual = ['buyer'];
    render(<SupplierBonificationsPanel />);

    expect(screen.queryByText('Revogar')).toBeNull();
    expect(screen.queryByText('Ações')).toBeNull();
    // A leitura continua: a policy de SELECT inclui buyer e finance.
    expect(screen.getByText('Acme')).toBeTruthy();
  });

  it('finance tambem so le', () => {
    papeis.atual = ['finance'];
    render(<SupplierBonificationsPanel />);
    expect(screen.queryByText('Ações')).toBeNull();
  });
});
