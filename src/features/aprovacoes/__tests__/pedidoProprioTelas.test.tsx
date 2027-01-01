/**
 * Quem criou a solicitacao nao aprova nem rejeita a propria: as telas escondem
 * ou desabilitam a decisao e dizem quem precisa decidir. Cancelar continua.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AVISO_PEDIDO_PROPRIO, ehPedidoProprio } from '../pedidoProprio';
import Solicitacoes from '@/pages/solicitacoes/Solicitacoes';
import KanbanWorkflow from '@/pages/kanban/KanbanWorkflow';
import { SolicitacaoKanban } from '@/components/compras/SolicitacaoKanban';
import { PendingApprovalsList } from '@/components/compras/PendingApprovalsList';
import { UrgencyDetailsSheet } from '@/components/compras/dashboard/UrgencyDetailsSheet';
import { BulkOperationsPreview } from '@/components/compras/BulkOperationsPreview';

const h = vi.hoisted(() => ({
  linhas: [] as Array<Record<string, unknown>>,
  solicitanteDaEtapa: 'eu',
  updateStatus: vi.fn(),
  bulkUpdateStatus: vi.fn(async (ids: string[]) => ids),
  onDragEnd: undefined as undefined | ((e: unknown) => unknown),
  onExecute: undefined as undefined | ((a: unknown, ids: string[], o?: unknown) => Promise<boolean>),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const vazio: string[] = [];
const semNomes = new Map<string, string>();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'eu', email: 'eu@empresa.test' }, organizationId: 'org-1', tenantId: 'org-1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
vi.mock('@dnd-kit/core', async (original) => ({
  ...(await original<typeof import('@dnd-kit/core')>()),
  DndContext: ({ children, onDragEnd }: { children: ReactNode; onDragEnd: (e: unknown) => unknown }) => {
    h.onDragEnd = onDragEnd;
    return <>{children}</>;
  },
  DragOverlay: () => null,
}));
vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'range', 'limit']) chain[m] = () => chain;
    chain.single = async () => ({ data: h.linhas[0], error: null });
    // So `profiles`: responder pelas outras tabelas abre o tour, que o jsdom nao sustenta.
    if (tabela === 'profiles') chain.maybeSingle = async () => ({ data: null, error: null });
    chain.then = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: tabela === 'solicitacoes' ? h.linhas : [], error: null }).then(ok, falha);
    return chain;
  };
  return { supabase: { from: criarChain } };
});

// Tela de Solicitacoes
vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({
    solicitacoes: h.linhas,
    totalCount: h.linhas.length,
    loading: false,
    error: null,
    updateStatus: h.updateStatus,
    bulkUpdateStatus: h.bulkUpdateStatus,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/solicitacoes/hooks/useFluxosAprovacao', () => ({
  useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }),
}));
vi.mock('@/features/solicitacoes/hooks/useNomesDeGestor', () => ({ useNomesDeGestor: () => semNomes }));
vi.mock('@/features/empresas/hooks/useEmpresaFilter', () => ({ useEmpresaFilter: () => ({ empresaIds: vazio }) }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));
vi.mock('@/hooks/useAccountFilters', () => ({
  useAccountFilters: () => ({ loading: true, filters: {}, patchFilters: vi.fn() }),
}));
vi.mock('@/components/compras/NovaSolicitacaoModal', () => ({ NovaSolicitacaoModal: () => null }));
vi.mock('@/components/compras/IAAdvisor', () => ({ IAAdvisor: () => null }));
vi.mock('@/components/compras/BulkPlanningConsole', () => ({ BulkPlanningConsole: () => null }));
vi.mock('@/components/compras/SolicitacaoAnexos', () => ({ SolicitacaoAnexos: () => null }));
vi.mock('@/components/filtros/SavedFiltersMenu', () => ({ SavedFiltersMenu: () => null }));
vi.mock('@/components/compras/FiltrosAvancados', () => ({
  FiltrosAvancados: () => null,
  initialFilters: { dateRange: {}, valorMin: 0, valorMax: 100000 },
}));
vi.mock('@/components/compras/EnhancedBulkActionsBar', () => ({
  EnhancedBulkActionsBar: (p: { onExecute: typeof h.onExecute }) => {
    h.onExecute = p.onExecute;
    return null;
  },
}));

// Tela de Aprovacoes
vi.mock('@/hooks/useAlcadaSemRegra', () => ({
  useCallbackSemAlcada: () => ({ reprocessarSemAprovador: vi.fn() }),
}));
vi.mock('@/hooks/useApprovalNotifications', () => ({
  useApprovalNotifications: () => ({ unreadCount: 0, startMonitoring: () => () => undefined }),
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({
  useApprovalWorkflow: () => ({
    pendingSteps: [{ id: 'step-1', workflow_id: 'wf-1', etapa: 1, created_at: '2026-11-20T10:00:00Z' }],
    allWorkflows: [{
      id: 'wf-1', solicitacao_id: 'sol-1', status: 'pending', total_etapas: 1,
      solicitacoes: { numero: 'SOL-1', titulo: 'Brindes', solicitante_id: h.solicitanteDaEtapa },
    }],
    allHistory: [],
    approveStep: vi.fn(),
    rejectStep: vi.fn(),
    loading: false,
    error: null,
    fetchAllHistory: vi.fn(),
  }),
}));

const solicitacao = (id: string, dono: string | null, status = 'pendente') => ({
  id, numero: id, titulo: `Pedido ${id}`, status, tipo: 'PE_LISO', prioridade: 'media',
  solicitante_id: dono, quantidade: 1, created_at: '2026-11-01T12:00:00.000Z',
});

const montar = (no: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{no}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  h.linhas = [];
  h.solicitanteDaEtapa = 'eu';
  h.onDragEnd = undefined;
  h.onExecute = undefined;
  h.updateStatus.mockClear();
  h.bulkUpdateStatus.mockClear();
  Object.values(h.toast).forEach((f) => f.mockClear());
});

describe('ehPedidoProprio', () => {
  it('so vale com usuario logado e solicitante igual', () => {
    expect(ehPedidoProprio('eu', 'eu')).toBe(true);
    expect(ehPedidoProprio('outro', 'eu')).toBe(false);
    expect(ehPedidoProprio(null, 'eu')).toBe(false);
    expect(ehPedidoProprio(null, undefined)).toBe(false);
  });
});

describe('Solicitacoes: lista, lote e Kanban', () => {
  it('na lista, so o pedido alheio oferece Aprovar e Rejeitar', async () => {
    h.linhas = [solicitacao('sol-meu', 'eu'), solicitacao('sol-outro', 'outro')];
    montar(<Solicitacoes />);
    expect(screen.getByText(AVISO_PEDIDO_PROPRIO)).toBeInTheDocument(); // cartao do Kanban
    fireEvent.click(screen.getByRole('button', { name: /^list$/i }));

    expect(screen.getAllByRole('button', { name: /^aprovar$/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^rejeitar$/i })).toHaveLength(1);
    // O Kanban fica montado ate a animacao de saida acabar.
    await waitFor(() => expect(screen.getAllByText(AVISO_PEDIDO_PROPRIO)).toHaveLength(1));
  });

  it('em lote, aprovar deixa de fora o proprio pedido e avisa', async () => {
    h.linhas = [solicitacao('sol-meu', 'eu'), solicitacao('sol-outro', 'outro')];
    montar(<Solicitacoes />);

    await act(async () => {
      await h.onExecute?.({ id: 'change-status' }, ['sol-meu', 'sol-outro'], { targetStatus: 'FORNECEDOR_SELECIONADO' });
    });

    expect(h.bulkUpdateStatus).toHaveBeenCalledWith(['sol-outro'], 'aprovada');
    expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('criada(s) por você'));
  });

  it('em lote, rejeitar so o proprio nao grava; cancelar continua', async () => {
    h.linhas = [solicitacao('sol-meu', 'eu')];
    montar(<Solicitacoes />);

    await act(async () => {
      await h.onExecute?.({ id: 'change-status' }, ['sol-meu'], { targetStatus: 'REJEITADA' });
    });
    expect(h.bulkUpdateStatus).not.toHaveBeenCalled();

    await act(async () => {
      await h.onExecute?.({ id: 'change-status' }, ['sol-meu'], { targetStatus: 'CANCELADA' });
    });
    expect(h.bulkUpdateStatus).toHaveBeenCalledWith(['sol-meu'], 'cancelada');
  });

  it('em lote, o aviso de sucesso e o desfazer contam so o que mudou', async () => {
    h.linhas = [solicitacao('sol-meu', 'eu'), solicitacao('sol-outro', 'outro')];
    montar(<Solicitacoes />);
    montar(
      <BulkOperationsPreview
        entityType="solicitacoes"
        selectedItems={['sol-meu', 'sol-outro'].map((id) => ({ id, title: id, status: 'AGUARDANDO_COTACAO' }))}
        availableActions={[{ id: 'approve', label: 'Rejeitar em lote', icon: () => null, targetStatus: 'REJEITADA' }]}
        statusOptions={[]}
        onExecute={(a, ids, o) => h.onExecute!(a, ids, o)}
        onClose={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /rejeitar em lote/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /confirmar \(2\)/i }));
    });

    expect(h.toast.success).toHaveBeenCalledWith('1 solicitações atualizado(s) com sucesso!', expect.anything());

    h.bulkUpdateStatus.mockClear();
    await act(async () => { h.toast.success.mock.calls[0]?.[1].action.onClick(); });
    expect(h.bulkUpdateStatus.mock.calls.flat(2)).not.toContain('sol-meu');
  });
});

describe('SolicitacaoKanban: arrastar', () => {
  const card = { id: 'sol-meu', produto: 'Pedido', status: 'AGUARDANDO_COTACAO', prazoEntrega: '' };
  const arrastar = async (para: string, props: { proprio?: boolean; gravou?: boolean }) => {
    const onStatusChange = vi.fn(async () => props.gravou ?? true);
    montar(
      <SolicitacaoKanban
        solicitacoes={[card as never]}
        onStatusChange={onStatusChange}
        idsAguardandoOutro={new Set(props.proprio ? ['sol-meu'] : [])}
      />,
    );
    await act(async () => { await h.onDragEnd?.({ active: { id: 'sol-meu' }, over: { id: para } }); });
    return onStatusChange;
  };

  it('o proprio pedido nao vai para Aprovado', async () => {
    const onStatusChange = await arrastar('FORNECEDOR_SELECIONADO', { proprio: true });

    expect(onStatusChange).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(AVISO_PEDIDO_PROPRIO);
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('gravacao recusada nao mostra sucesso', async () => {
    const onStatusChange = await arrastar('FORNECEDOR_SELECIONADO', { gravou: false });

    expect(onStatusChange).toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('gravacao aceita mostra sucesso, inclusive fora de Aprovado no proprio pedido', async () => {
    const onStatusChange = await arrastar('EM_COTACAO', { proprio: true });

    expect(onStatusChange).toHaveBeenCalledWith('sol-meu', 'EM_COTACAO');
    expect(h.toast.success).toHaveBeenCalled();
  });
});

describe('KanbanWorkflow', () => {
  it('no proprio card some Aprovada e Rejeitada, fica Cancelada', async () => {
    h.linhas = [solicitacao('sol-meu', 'eu')];
    montar(<KanbanWorkflow />);

    expect(await screen.findByText(AVISO_PEDIDO_PROPRIO)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprovada' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rejeitada' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelada' })).toBeInTheDocument();
  });

  it('no card alheio as decisoes continuam', async () => {
    h.linhas = [solicitacao('sol-outro', 'outro')];
    montar(<KanbanWorkflow />);

    expect(await screen.findByRole('button', { name: 'Aprovada' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rejeitada' })).toBeInTheDocument();
    expect(screen.queryByText(AVISO_PEDIDO_PROPRIO)).not.toBeInTheDocument();
  });
});

describe.each([
  ['eu', true],
  ['outro', false],
])('pedido de "%s": Aprovacoes e painel de urgencia', (dono, bloqueado) => {
  const conferir = (no: HTMLElement) => {
    for (const nome of [/^aprovar$/i, /^rejeitar$/i]) {
      const botao = within(no).getByRole('button', { name: nome });
      if (bloqueado) expect(botao).toBeDisabled();
      else expect(botao).toBeEnabled();
    }
    expect(within(no).queryAllByText(AVISO_PEDIDO_PROPRIO)).toHaveLength(bloqueado ? 1 : 0);
  };

  it('na fila de Aprovacoes', () => {
    h.solicitanteDaEtapa = dono;
    const { container } = montar(<PendingApprovalsList />);
    conferir(container);
  });

  it('no painel de urgencia', async () => {
    h.linhas = [solicitacao('sol-1', dono)];
    montar(<UrgencyDetailsSheet itemId="sol-1" isOpen onClose={() => {}} />);
    await waitFor(() => expect(screen.getByText('Pedido sol-1')).toBeInTheDocument());
    conferir(screen.getByRole('dialog'));
  });
});
