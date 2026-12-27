/**
 * QA J3-24: os botoes Aprovar/Rejeitar do painel de urgencia gravavam
 * `solicitacoes.status` direto. Passavam por cima do fluxo de aprovacao aberto
 * (alcada e `approval_steps` ignorados) e nao deixavam registro de quem decidiu
 * nem de qual valor foi autorizado — nenhuma trilha para auditoria depois.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UrgencyDetailsSheet } from '../UrgencyDetailsSheet';
import { MENSAGEM_AUTOAPROVACAO } from '@/features/aprovacoes/decidirSolicitacao';

const h = vi.hoisted(() => ({
  fluxosPendentes: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ tabela: string; payload: Record<string, unknown> }>,
  inserts: [] as Array<{ tabela: string; payload: Record<string, unknown> }>,
  erroDaGravacao: null as null | { message: string; code: string },
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-admin', email: 'admin@empresa.com' },
    organizationId: 'org-1',
    tenantId: 'tenant-1',
  }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

const SOLICITACAO = {
  id: 'sol-1',
  numero: 'SOL-0001',
  titulo: 'Brindes para a convencao',
  descricao: 'Urgente',
  status: 'pendente',
  prioridade: 'urgente',
  valor_estimado: 18500,
  quantidade: 500,
  unidade: 'un',
  created_at: '2026-11-01T12:00:00.000Z',
  categoria: { nome: 'Papelaria' },
  cotacoes: [],
};

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const chain: Record<string, unknown> = {};
    const resultado = () =>
      tabela === 'approval_workflows'
        ? { data: h.fluxosPendentes, error: null }
        : h.erroDaGravacao
          ? { data: null, error: h.erroDaGravacao }
          : { data: [{ id: SOLICITACAO.id }], error: null };
    chain.update = (payload: Record<string, unknown>) => {
      h.updates.push({ tabela, payload });
      return chain;
    };
    chain.insert = (payload: Record<string, unknown>) => {
      h.inserts.push({ tabela, payload });
      return Promise.resolve({ data: null, error: null });
    };
    for (const metodo of ['eq', 'in', 'order', 'limit', 'or', 'is']) chain[metodo] = () => chain;
    chain.select = () => chain;
    chain.single = async () => ({ data: SOLICITACAO, error: null });
    chain.maybeSingle = async () => ({ data: SOLICITACAO, error: null });
    chain.then = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve(resultado()).then(ok, falha);
    return chain;
  };
  return {
    supabase: {
      from: (tabela: string) => criarChain(tabela),
      functions: { invoke: vi.fn(async () => ({ data: { success: true }, error: null })) },
    },
  };
});

const renderSheet = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/compras']}>
        <UrgencyDetailsSheet itemId="sol-1" isOpen onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('painel de urgencia: Aprovar/Rejeitar', () => {
  beforeEach(() => {
    h.fluxosPendentes = [];
    h.updates.length = 0;
    h.inserts.length = 0;
    h.erroDaGravacao = null;
    h.toast.success.mockClear();
    h.toast.error.mockClear();
    h.toast.warning.mockClear();
  });

  it('sem fluxo aberto, grava quem decidiu e o valor na trilha de aprovacao', async () => {
    renderSheet();
    const aprovar = await screen.findByRole('button', { name: /aprovar/i });
    fireEvent.click(aprovar);

    await waitFor(() => expect(h.inserts).toHaveLength(1));

    const atualizacao = h.updates.find((u) => u.tabela === 'solicitacoes');
    expect(atualizacao?.payload.status).toBe('aprovada');
    expect(atualizacao?.payload.data_aprovacao).toBeTruthy();

    const trilha = h.inserts.find((i) => i.tabela === 'approval_history');
    expect(trilha?.payload).toMatchObject({
      solicitacao_id: 'sol-1',
      acao: 'approved',
      usuario_id: 'user-admin',
      tenant_id: 'tenant-1',
    });
    expect((trilha?.payload.detalhes as { valor_estimado?: number }).valor_estimado).toBe(18500);
  });

  it('quem criou a solicitacao ve o motivo da recusa e nada entra na trilha', async () => {
    h.erroDaGravacao = {
      message: 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la',
      code: '42501',
    };
    renderSheet();
    fireEvent.click(await screen.findByRole('button', { name: /aprovar/i }));

    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith(MENSAGEM_AUTOAPROVACAO));
    expect(h.inserts).toHaveLength(0);
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('com fluxo de aprovacao pendente, nao aprova por fora do workflow', async () => {
    h.fluxosPendentes = [{ id: 'wf-1' }];
    renderSheet();
    const aprovar = await screen.findByRole('button', { name: /aprovar/i });
    fireEvent.click(aprovar);

    await waitFor(() => expect(h.toast.error).toHaveBeenCalled());
    expect(h.updates.filter((u) => u.tabela === 'solicitacoes')).toHaveLength(0);
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
