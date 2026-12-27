import React, { type ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ContractDetailsModal } from '../ContractDetailsModal';
import type { Contract } from '@/types/contract';

/**
 * `order_contracts` era lida pelo modal do contrato e nunca gravada: nao havia
 * como vincular nem desvincular um pedido pela tela.
 */

const banco = vi.hoisted(() => ({
  linhas: {} as Record<string, unknown[]>,
  erros: {} as Record<string, { code?: string; message: string }>,
  filtros: [] as Array<[string, string, unknown]>,
  inseridos: [] as unknown[],
  excluidos: [] as unknown[],
  retornoDelete: [] as unknown[],
}));
const papeis = vi.hoisted(() => ({ atuais: ['buyer'] as string[] }));
const avisos = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (nome: string) => {
      let excluindo = false;
      const api: Record<string, unknown> = {
        select: () => api,
        order: () => api,
        eq: (coluna: string, valor: unknown) => {
          banco.filtros.push([nome, coluna, valor]);
          if (excluindo) banco.excluidos.push(valor);
          return api;
        },
        insert: (valores: unknown) => {
          banco.inseridos.push(valores);
          return Promise.resolve({ error: null });
        },
        delete: () => { excluindo = true; return api; },
        then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
          Promise.resolve(
            excluindo
              ? { data: banco.retornoDelete, error: null }
              : banco.erros[nome]
                ? { data: null, error: banco.erros[nome] }
                : { data: banco.linhas[nome] ?? [], error: null },
          ).then(res, rej),
      };
      return api;
    },
  },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    tenantId: 'outra-empresa',
    hasRole: (pedidos: string[]) => pedidos.some((p) => papeis.atuais.includes(p)),
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({ toast: avisos }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsContent: ({ value, children }: { value?: string; children?: ReactNode }) => <div data-content={value}>{children}</div>,
}));

const contrato: Contract = {
  id: 'c1',
  tenant_id: 't1',
  contract_number: 'CT-2026-001',
  title: 'Contrato de fornecimento',
  description: null,
  supplier_id: 's1',
  supplier_name: 'Fornecedor Teste',
  contract_type: 'supply',
  status: 'active',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  total_value: 250,
  payment_terms: '30 dias',
  renewal_type: 'manual',
  renewal_notice_days: 30,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const pedido = (id: string, numero: string) => ({
  id, numero, status: 'aprovado', valor_total: 100, data_emissao: '2026-11-01',
});

const montar = () => render(<ContractDetailsModal open onOpenChange={() => {}} contract={contrato} />);

describe('ContractDetailsModal - pedidos vinculados ao contrato', () => {
  beforeEach(() => {
    banco.linhas = {
      order_contracts: [{ id: 'l1', contract_id: 'c1', order_id: 'p1', tenant_id: 't1', created_at: '2026-11-01T10:00:00.000Z' }],
      pedidos: [pedido('p1', 'PED-001'), pedido('p2', 'PED-002')],
    };
    banco.erros = {};
    banco.filtros = [];
    banco.inseridos = [];
    banco.excluidos = [];
    banco.retornoDelete = [{ id: 'l1' }];
    papeis.atuais = ['buyer'];
    avisos.error.mockClear();
    avisos.success.mockClear();
  });

  it('oferece só pedidos do fornecedor e da empresa do contrato ainda não vinculados', async () => {
    montar();
    const campo = await screen.findByLabelText('Vincular pedido deste fornecedor');
    expect(banco.filtros).toContainEqual(['pedidos', 'fornecedor_id', 's1']);
    expect(banco.filtros).toContainEqual(['pedidos', 'tenant_id', 't1']);
    const opcoes = Array.from(campo.querySelectorAll('option')).map((o) => o.value);
    expect(opcoes).toEqual(['', 'p2']);
    expect(screen.getByRole('table', { name: 'Pedidos vinculados ao contrato' })).toHaveTextContent('PED-001');
  });

  it('grava o vínculo com a empresa do contrato', async () => {
    montar();
    const campo = await screen.findByLabelText('Vincular pedido deste fornecedor');
    fireEvent.change(campo, { target: { value: 'p2' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Vincular' })); });
    expect(banco.inseridos).toEqual([{ contract_id: 'c1', order_id: 'p2', tenant_id: 't1' }]);
    expect(avisos.success).toHaveBeenCalledWith('Pedido vinculado ao contrato.');
  });

  it('desvincula pelo id do vínculo', async () => {
    montar();
    const botao = await screen.findByRole('button', { name: 'Desvincular pedido PED-001' });
    await act(async () => { fireEvent.click(botao); });
    expect(banco.excluidos).toEqual(['l1']);
    expect(avisos.success).toHaveBeenCalledWith('Pedido desvinculado do contrato.');
  });

  it('não anuncia sucesso quando a RLS não exclui nenhuma linha', async () => {
    banco.retornoDelete = [];
    montar();
    const botao = await screen.findByRole('button', { name: 'Desvincular pedido PED-001' });
    await act(async () => { fireEvent.click(botao); });
    expect(avisos.success).not.toHaveBeenCalled();
    expect(avisos.error).toHaveBeenCalledWith('Sem permissão para desvincular este pedido.');
  });

  it('financeiro não lê order_contracts: avisa em vez de afirmar que não há vínculos', async () => {
    papeis.atuais = ['finance'];
    banco.linhas.order_contracts = []; // a RLS devolve vazio, sem erro
    montar();
    expect(await screen.findByText(/Seu perfil não tem acesso aos pedidos vinculados/)).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma ordem de compra vinculada a este contrato')).not.toBeInTheDocument();
    expect(screen.queryByText('Pedidos (0)')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Desvincular|^Vincular$/ })).not.toBeInTheDocument();
  });

  it('falha na leitura dos vínculos mostra erro, não lista vazia', async () => {
    banco.erros = { order_contracts: { message: 'falhou' } };
    montar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os pedidos deste contrato.');
    expect(screen.queryByText('Nenhuma ordem de compra vinculada a este contrato')).not.toBeInTheDocument();
  });

  it('contrato sem vínculo mostra o estado vazio', async () => {
    banco.linhas.order_contracts = [];
    montar();
    expect(await screen.findByText('Nenhuma ordem de compra vinculada a este contrato')).toBeInTheDocument();
  });
});
