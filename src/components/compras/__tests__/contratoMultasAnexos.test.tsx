import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { ContractDetailsModal } from '../ContractDetailsModal';
import type { Contract } from '@/types/contract';

/**
 * CRUD-05 (multas) e CRUD-10 (anexos) do detalhe do contrato: a aba Multas so
 * listava e o anexo mostrava "Documento enviado!" mesmo com o insert negado pela RLS.
 */

const h = vi.hoisted(() => ({
  chamadas: [] as { tabela: string; op: string; valores?: unknown; filtros: [string, unknown][] }[],
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
  tabelas: {} as Record<string, unknown[]>,
  remover: vi.fn(),
  upload: vi.fn(),
  papelPermitido: { valor: true },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const tabela = (nome: string) => {
    const chamada: { tabela: string; op: string; valores?: unknown; filtros: [string, unknown][] } = {
      tabela: nome, op: 'select', filtros: [],
    };
    h.chamadas.push(chamada);
    const api: any = {
      select: () => api,
      order: () => api,
      limit: () => api,
      eq: (c: string, v: unknown) => { chamada.filtros.push([c, v]); return api; },
      neq: (c: string, v: unknown) => { chamada.filtros.push([`!${c}`, v]); return api; },
      in: (c: string, v: unknown) => { chamada.filtros.push([c, v]); return api; },
      insert: (valores: unknown) => { chamada.op = 'insert'; chamada.valores = valores; return api; },
      update: (valores: unknown) => { chamada.op = 'update'; chamada.valores = valores; return api; },
      delete: () => { chamada.op = 'delete'; return api; },
      then: (res: any, rej: any) => {
        const resposta = h.respostas[`${nome}:${chamada.op}`] ?? {
          data: chamada.op === 'select' ? h.tabelas[nome] ?? [] : [{ id: 'x' }],
          error: null,
        };
        return Promise.resolve(resposta).then(res, rej);
      },
    };
    return api;
  };
  return { supabase: { from: tabela, storage: { from: () => ({ upload: h.upload, remove: h.remover }) } } };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', hasRole: () => h.papelPermitido.valor }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: any) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ value, children }: any) => <div data-trigger={value}>{children}</div>,
  TabsContent: ({ value, children }: any) => <div data-content={value}>{children}</div>,
}));

const contrato: Contract = {
  id: 'c1', contract_number: 'CT-1', title: 'Contrato', description: null, supplier_id: 'f1',
  supplier_name: 'Fornecedor', contract_type: 'supply', status: 'active', start_date: '2026-01-01',
  end_date: '2026-12-31', total_value: 250, payment_terms: null, renewal_type: null,
  renewal_notice_days: null, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
};

const multa = (extra: Record<string, unknown>) => ({
  id: 'm1', contract_id: 'c1', pedido_id: 'p1', penalty_type: 'delivery_delay', description: 'Atraso de 3 dias',
  days_late: 3, penalty_percent: 1.5, penalty_value: 100, applied_to_payment: false, pagamento_id: null,
  status: 'pending', created_at: '2026-11-01T10:00:00.000Z', updated_at: '2026-11-01T10:00:00.000Z', ...extra,
});

const documento = {
  id: 'd1', contract_id: 'c1', file_name: 'contrato.pdf', file_url: 't1/u1/contracts/c1/contrato.pdf',
  file_type: 'application/pdf', file_size: 2048, uploaded_by: 'u1', created_at: '2026-11-01T10:00:00.000Z',
};

async function montar() {
  const r = render(<ContractDetailsModal open onOpenChange={() => {}} contract={contrato} />);
  await waitFor(() => expect(screen.queryByText('Carregando documentos...')).not.toBeInTheDocument());
  return r;
}

const gravacoes = (tabela: string, op: string) => h.chamadas.filter((c) => c.tabela === tabela && c.op === op);

describe('ContractDetailsModal - multas (CRUD-05)', () => {
  beforeEach(() => {
    h.chamadas.length = 0;
    h.respostas = {};
    h.tabelas = { contract_penalties: [multa({})], contract_documents: [], contract_items: [], contract_history: [], order_contracts: [] };
    h.papelPermitido.valor = true;
    Object.values(h.toast).forEach((f) => f.mockClear());
    h.remover.mockReset();
    h.upload.mockReset().mockResolvedValue({ error: null });
  });

  it('aplicar ao pagamento grava status, applied_to_payment e pagamento_id so em multa aberta', async () => {
    h.tabelas.pagamentos = [{ id: 'pg1', numero: 'PAG-1', valor: 500, data_vencimento: '2026-12-20', status: 'pendente' }];
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar ao pagamento' }));
    const select = await screen.findByLabelText('Pagamento em aberto');
    // pedido da multa filtra os pagamentos
    expect(h.chamadas.find((c) => c.tabela === 'pagamentos')?.filtros).toContainEqual(['pedido_id', 'p1']);
    fireEvent.change(select, { target: { value: 'pg1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(gravacoes('contract_penalties', 'update')).toHaveLength(1));
    const upd = gravacoes('contract_penalties', 'update')[0];
    expect(upd.valores).toEqual({ status: 'applied', applied_to_payment: true, pagamento_id: 'pg1' });
    expect(upd.filtros).toContainEqual(['id', 'm1']);
    expect(upd.filtros).toContainEqual(['status', ['pending', 'contested']]);
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith('Multa vinculada ao pagamento.'));
  });

  it('dispensar exige motivo e grava status waived com o motivo na descricao', async () => {
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar' }));
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Atraso causado por greve' } });
    expect(confirmar).toBeEnabled();
    fireEvent.click(confirmar);
    await waitFor(() => expect(gravacoes('contract_penalties', 'update')).toHaveLength(1));
    expect(gravacoes('contract_penalties', 'update')[0].valores).toEqual({
      status: 'waived',
      description: 'Atraso de 3 dias | Dispensada: Atraso causado por greve',
    });
  });

  it('lanca multa manual com tipo manual, status pending e tenant', async () => {
    h.tabelas.contract_penalties = [];
    await montar();
    fireEvent.click(screen.getByRole('button', { name: /Lançar multa manual/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Embalagem fora do padrão' } });
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '150,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(gravacoes('contract_penalties', 'insert')).toHaveLength(1));
    expect(gravacoes('contract_penalties', 'insert')[0].valores).toEqual({
      contract_id: 'c1', tenant_id: 't1', penalty_type: 'manual', description: 'Embalagem fora do padrão',
      penalty_value: 150.5, status: 'pending',
    });
  });

  it('valor zero ou invalido nao habilita o lancamento', async () => {
    h.tabelas.contract_penalties = [];
    await montar();
    fireEvent.click(screen.getByRole('button', { name: /Lançar multa manual/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Qualquer' } });
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '0' } });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
  });

  it('edita descricao e valor da multa em aberto', async () => {
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(gravacoes('contract_penalties', 'update')).toHaveLength(1));
    expect(gravacoes('contract_penalties', 'update')[0].valores).toEqual({ description: 'Atraso de 3 dias', penalty_value: 80 });
  });

  it('update que a RLS nega (0 linhas) mostra erro em vez de sucesso', async () => {
    h.respostas['contract_penalties:update'] = { data: [], error: null };
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar' }));
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalled());
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('exclusao so aparece para multa manual e nunca para a automatica', async () => {
    h.tabelas.contract_penalties = [multa({}), multa({ id: 'm2', penalty_type: 'manual', description: 'Manual' })];
    await montar();
    expect(screen.getAllByRole('button', { name: 'Excluir' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(gravacoes('contract_penalties', 'delete')).toHaveLength(1));
    const del = gravacoes('contract_penalties', 'delete')[0];
    expect(del.filtros).toContainEqual(['id', 'm2']);
    expect(del.filtros).toContainEqual(['penalty_type', 'manual']);
  });

  it('multa dispensada fica fora do total e multa aplicada nao tem acoes', async () => {
    h.tabelas.contract_penalties = [
      multa({ id: 'a', status: 'applied', penalty_value: 40 }),
      multa({ id: 'b', status: 'waived', penalty_value: 999 }),
    ];
    await montar();
    expect(screen.queryByRole('button', { name: 'Dispensar' })).not.toBeInTheDocument();
    expect(screen.getByText('Dispensada')).toBeInTheDocument();
    // total = so a aplicada (R$ 40); a dispensada (R$ 999) nao soma
    expect(screen.queryByText(/1\.039/)).not.toBeInTheDocument();
    expect(screen.getByText('Total de Penalidades').nextElementSibling).toHaveTextContent(/R\$\s*40,00/);
  });

  it('sem papel admin/coordenador/financeiro nao ha botoes de acao', async () => {
    h.papelPermitido.valor = false;
    await montar();
    expect(screen.queryByRole('button', { name: 'Aplicar ao pagamento' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lançar multa manual/ })).not.toBeInTheDocument();
  });
});

describe('ContractDetailsModal - anexos (CRUD-10)', () => {
  beforeEach(() => {
    h.chamadas.length = 0;
    h.respostas = {};
    h.tabelas = { contract_penalties: [], contract_documents: [documento], contract_items: [], contract_history: [], order_contracts: [] };
    h.papelPermitido.valor = true;
    Object.values(h.toast).forEach((f) => f.mockClear());
    h.remover.mockReset().mockResolvedValue({ data: [{ name: 'x' }], error: null });
    h.upload.mockReset().mockResolvedValue({ error: null });
  });

  it('insert negado pela RLS desfaz o upload e nao mostra sucesso', async () => {
    h.respostas['contract_documents:insert'] = { data: null, error: { message: 'new row violates row-level security policy' } };
    await montar();
    fireEvent.change(screen.getByLabelText('Anexar documento ao contrato'), {
      target: { files: [new File(['x'], 'novo.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Erro ao enviar documento'));
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.remover).toHaveBeenCalledTimes(1);
    const [caminhos] = h.remover.mock.calls[0];
    expect(caminhos[0]).toMatch(/^t1\/u1\/contracts\/c1\/\d+_novo\.pdf$/);
  });

  it('excluir documento apaga o registro e depois o arquivo do bucket', async () => {
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir documento contrato.pdf' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(h.remover).toHaveBeenCalledWith(['t1/u1/contracts/c1/contrato.pdf']));
    const del = gravacoes('contract_documents', 'delete')[0];
    expect(del.filtros).toContainEqual(['id', 'd1']);
    expect(h.toast.success).toHaveBeenCalledWith('Documento excluído.');
  });

  it('RLS que nega o delete do registro (0 linhas) nao remove o arquivo', async () => {
    h.respostas['contract_documents:delete'] = { data: [], error: null };
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir documento contrato.pdf' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para excluir este documento.'));
    expect(h.remover).not.toHaveBeenCalled();
  });

  it('registro excluido mas arquivo mantido pelo storage avisa o usuario', async () => {
    h.remover.mockResolvedValue({ data: [], error: null });
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir documento contrato.pdf' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(h.toast.warning).toHaveBeenCalled());
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('sem papel de gestao nao ha botao de excluir documento', async () => {
    h.papelPermitido.valor = false;
    await montar();
    expect(screen.queryByRole('button', { name: /Excluir documento/ })).not.toBeInTheDocument();
  });

  it('sem papel de gestao nao ha como anexar: o upload subia o arquivo para nada', async () => {
    h.papelPermitido.valor = false;
    await montar();
    expect(screen.queryByRole('button', { name: /Anexar documento/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Anexar documento ao contrato')).not.toBeInTheDocument();
    expect(screen.getByTestId('anexo-contrato-somente-leitura').textContent).toContain('financeiro');
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('insert recusado pela RLS (42501) diz o motivo em vez de erro generico', async () => {
    h.respostas['contract_documents:insert'] = {
      data: null,
      error: { code: '42501', message: 'new row violates row-level security policy' },
    };
    await montar();
    fireEvent.change(screen.getByLabelText('Anexar documento ao contrato'), {
      target: { files: [new File(['x'], 'novo.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para anexar documentos deste contrato.'),
    );
    expect(h.toast.error).not.toHaveBeenCalledWith('Erro ao enviar documento');
    expect(h.remover).toHaveBeenCalledTimes(1);
  });
});
