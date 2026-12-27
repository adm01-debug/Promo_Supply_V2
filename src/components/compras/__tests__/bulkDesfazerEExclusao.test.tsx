/**
 * Janela de acao em massa ligada aos hooks reais:
 * - "Desfazer" so quando o banco aceita a volta e ela restaura o estado anterior;
 * - exclusao em massa com um aviso de sucesso so.
 * O update falso recusa o que os triggers de status de producao recusam.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  linhas: [] as Array<{ id: string; status: string }>,
  updates: [] as Array<Record<string, unknown>>,
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'eu', email: 'eu@empresa.test' }, organizationId: 'org-1', tenantId: 'org-1' }),
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({ useApprovalWorkflow: () => ({ createWorkflow: vi.fn() }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/features/aprovacoes/decidirSolicitacao', () => ({
  decidirSolicitacao: async () => ({ situacao: 'decidida', trilhaGravada: true }),
}));
vi.mock('@/features/empresas/hooks/useEmpresaFilter', () => ({
  useEmpresaFilter: () => ({ empresaIds: null, queryKeyPart: 'todas' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => {} }));
vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    let operacao = 'select';
    let ids: string[] = [];
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'range', 'limit']) chain[m] = () => chain;
    chain.in = (coluna: string, valores: string[]) => { if (coluna === 'id') ids = valores; return chain; };
    chain.update = (dados: Record<string, unknown>) => { operacao = 'update'; h.updates.push(dados); return chain; };
    chain.delete = () => { operacao = 'delete'; return chain; };
    chain.then = (ok: (v: unknown) => unknown) => {
      const principal = tabela === 'pedidos' || tabela === 'solicitacoes';
      const data = operacao === 'select' ? (principal ? h.linhas : []) : ids.map((id) => ({ id }));
      return Promise.resolve({ data, error: null, count: data.length }).then(ok);
    };
    return chain;
  };
  return { supabase: { from: criarChain } };
});

import { BulkOperationsPreview } from '@/components/compras/BulkOperationsPreview';
import { useSolicitacoes } from '@/features/solicitacoes/hooks/useSolicitacoes';
import { usePedidos, type Pedido } from '@/features/pedidos/hooks/usePedidos';
import { mapDbStatusToLegacy, mapLegacyStatusToDb } from '@/lib/solicitacoesHelpers';

type Acao = { id: string; targetStatus?: string };
const acoes = (a: Acao) => [{ ...a, label: 'Aplicar', icon: () => null }];

/** Como a tela de Solicitacoes: a janela fala o vocabulario da UI, o hook o do banco. */
function JanelaSolicitacoes({ acao }: { acao: Acao }) {
  const { solicitacoes, bulkUpdateStatus, bulkDelete } = useSolicitacoes();
  if (solicitacoes.length === 0) return null;
  return (
    <BulkOperationsPreview
      entityType="solicitacoes"
      selectedItems={solicitacoes.map((s) => ({ id: s.id, title: s.id, status: mapDbStatusToLegacy(s.status) }))}
      availableActions={acoes(acao)}
      statusOptions={[]}
      onExecute={(a, ids, o) => (a.id === 'delete'
        ? bulkDelete(ids)
        : bulkUpdateStatus(ids, mapLegacyStatusToDb(o?.['targetStatus'] as string)))}
      onClose={() => {}}
    />
  );
}

function JanelaPedidos({ acao }: { acao: Acao }) {
  const { pedidos, bulkUpdateStatus, bulkDelete } = usePedidos();
  if (pedidos.length === 0) return null;
  return (
    <BulkOperationsPreview
      entityType="pedidos"
      selectedItems={pedidos.map((p) => ({ id: p.id, title: p.id, status: p.status }))}
      availableActions={acoes(acao)}
      statusOptions={[]}
      onExecute={(a, ids, o) => (a.id === 'delete'
        ? bulkDelete(ids)
        : bulkUpdateStatus(ids, o?.['targetStatus'] as Pedido['status']))}
      onClose={() => {}}
    />
  );
}

const avisos = () => Object.values(h.toast).reduce((total, f) => total + f.mock.calls.length, 0);

const executar = async (Janela: typeof JanelaPedidos, acao: Acao, ...status: string[]) => {
  h.linhas = status.map((s, i) => ({ id: `x${i + 1}`, status: s }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Janela acao={acao} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /aplicar/i }));
  fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
  await waitFor(() => expect(avisos()).toBeGreaterThan(0));
  await act(async () => {});
};

const botoesDesfazer = () => h.toast.success.mock.calls.filter((c) => c[1]?.action?.label === 'Desfazer');

const desfazer = async () => {
  const [chamada] = botoesDesfazer();
  h.updates.length = 0;
  Object.values(h.toast).forEach((f) => f.mockClear());
  await act(async () => { chamada?.[1].action.onClick(); });
  await waitFor(() => expect(avisos()).toBeGreaterThan(0));
};

const aprovar = { id: 'approve', targetStatus: 'FORNECEDOR_SELECIONADO' };
const rejeitar = { id: 'approve', targetStatus: 'REJEITADA' };

beforeEach(() => {
  h.updates.length = 0;
  Object.values(h.toast).forEach((f) => f.mockClear());
});

describe('solicitacoes: Desfazer so quando da para voltar', () => {
  it.each([
    ['aprovar pendente', aprovar, 'pendente'],
    ['aprovar em cotacao', aprovar, 'em_cotacao'],
    ['cancelar', { id: 'approve', targetStatus: 'CANCELADA' }, 'pendente'],
    ['enviar para cotacao', { id: 'approve', targetStatus: 'EM_COTACAO' }, 'pendente'],
    ['rejeitar em cotacao', rejeitar, 'em_cotacao'],
  ])('%s: sem botao', async (_nome, acao, status) => {
    await executar(JanelaSolicitacoes, acao, status);

    expect(h.toast.success).toHaveBeenCalledTimes(1);
    expect(botoesDesfazer()).toHaveLength(0);
  });

  it('lote em que so parte volta: sem botao', async () => {
    await executar(JanelaSolicitacoes, rejeitar, 'pendente', 'em_cotacao');

    expect(botoesDesfazer()).toHaveLength(0);
  });

  it('rejeitar pendente: o botao aparece e volta para pendente', async () => {
    await executar(JanelaSolicitacoes, rejeitar, 'pendente');
    expect(botoesDesfazer()).toHaveLength(1);

    await desfazer();

    expect(h.updates).toEqual([{ status: 'pendente' }]);
    expect(h.toast.success.mock.calls.map((c) => c[0])).toEqual(['Operacao desfeita com sucesso']);
    expect(h.toast.error).not.toHaveBeenCalled();
  });
});

describe('pedidos: Desfazer so quando da para voltar', () => {
  it.each([
    ['aprovar', 'aprovado', 'pendente'],
    ['enviar', 'enviado', 'aprovado'],
    ['entregar', 'entregue', 'enviado'],
    // O banco aceita voltar para entregue, mas regravaria a data de entrega.
    ['marcar entrega parcial', 'parcial', 'entregue'],
  ])('%s: sem botao', async (_nome, destino, status) => {
    await executar(JanelaPedidos, { id: 'approve', targetStatus: destino }, status);

    expect(botoesDesfazer()).toHaveLength(0);
  });

  it('entregar o que estava parcial: o botao aparece e volta para parcial', async () => {
    await executar(JanelaPedidos, { id: 'approve', targetStatus: 'entregue' }, 'parcial');
    expect(botoesDesfazer()).toHaveLength(1);

    await desfazer();

    expect(h.updates).toEqual([{ status: 'parcial' }]);
    expect(h.toast.success.mock.calls.map((c) => c[0])).toContain('Operacao desfeita com sucesso');
    expect(h.toast.error).not.toHaveBeenCalled();
  });
});

describe('exclusao em massa: um aviso de sucesso so', () => {
  it.each([
    ['solicitacoes', JanelaSolicitacoes, '2 de 2 solicitação(ões) excluída(s)!'],
    ['pedidos', JanelaPedidos, '2 pedido(s) excluído(s)!'],
  ])('%s', async (_nome, Janela, texto) => {
    await executar(Janela, { id: 'delete' }, 'pendente', 'pendente');

    expect(h.toast.success.mock.calls.map((c) => c[0])).toEqual([texto]);
  });
});
