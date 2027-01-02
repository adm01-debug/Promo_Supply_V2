import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Pedido } from '@/features/pedidos';
import { PedidoDetailsDialog } from '../PedidoDetailsDialog';
import { montarHistoricoDoPedido } from '@/components/pedidos/HistoricoDoPedido';

/**
 * A #789 pos abertura, itens e aprovacoes na aba de historico; a #819 apagou tudo.
 * A aba passou a ler so `audit_logs`, que nao tem registro de pedido: ficava vazia.
 */
const papeis = ['buyer'];
let erroDaAprovacao: { message: string } | null = null;

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
    span: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span {...props}>{children}</span>,
    section: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => <section {...props}>{children}</section>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    hasRole: (papeisPedidos: string[]) => papeisPedidos.some((p) => papeis.includes(p)),
  }),
}));

vi.mock('@/features/pedidos', () => ({
  usePedidos: () => ({ updateStatus: vi.fn() }),
}));

vi.mock('@/hooks/useComprovantesFornecedor', () => ({
  useComprovantesFornecedor: () => ({ data: [] }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/hubEvents', () => ({ emitHubEvent: vi.fn() }));

vi.mock('@/components/compras/ProductionRoutingEngine', () => ({
  ProductionRoutingEngine: () => <div />,
  SourcingIntelligenceBanner: () => <div />,
}));
vi.mock('@/components/compras/SupplierInteractionLog', () => ({ SupplierInteractionLog: () => <div /> }));
vi.mock('@/components/compras/EnhancedPedidoTimeline', () => ({ EnhancedPedidoTimeline: () => <div /> }));
vi.mock('@/components/compras/OrderPreviewModal', () => ({ OrderPreviewModal: () => <div /> }));
vi.mock('@/pages/devolucoes/DevolucoesModals', () => ({ NovaDevolucaoModal: () => <div /> }));
vi.mock('@/components/pedidos/SolicitarPagamentoDialog', () => ({ PedirPagamentoBotao: () => <div /> }));
vi.mock('@/components/pedidos/ComprovantesPagamentoPedido', () => ({ ComprovantesPagamentoPedido: () => <div /> }));
vi.mock('@/components/pedidos/SituacaoDaCompra', () => ({ SituacaoDaCompra: () => <div /> }));
vi.mock('@/components/pedidos/OcorrenciasFornecedorPedido', () => ({ OcorrenciasFornecedorPedido: () => <div /> }));

const LINHAS: Record<string, unknown[]> = {
  pedido_itens: [{ id: 'i1', descricao: 'Caneca', quantidade: 50, created_at: '2026-06-02T12:00:00Z' }],
  approval_history: [
    { id: 'a1', created_at: '2026-06-01T12:00:00Z', acao: 'aprovado', usuario_nome: 'Ana', detalhes: { comentario: 'Dentro do orçamento' } },
  ],
  audit_logs: [],
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const resposta = {
        data: LINHAS[tabela] ?? [],
        error: tabela === 'approval_history' ? erroDaAprovacao : null,
      };
      const consulta: Record<string, unknown> = {
        then: (ok: (r: unknown) => unknown) => Promise.resolve(resposta).then(ok),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      };
      for (const m of ['select', 'eq', 'in', 'or', 'order', 'limit', 'ilike']) consulta[m] = () => consulta;
      return consulta;
    },
  },
}));

const pedido = {
  id: 'ped-1', numero: 'OC-1', status: 'aprovado', valor_total: 1000, cotacao_id: null,
  solicitacao_id: 'sol-1', fornecedor_id: 'forn-1', created_at: '2026-06-02T11:00:00Z',
  data_entrega: null, fornecedor: { razao_social: 'Fornecedor A' },
} as unknown as Pedido;

async function abrirHistorico() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PedidoDetailsDialog open onOpenChange={() => {}} pedido={pedido} />
    </QueryClientProvider>,
  );
  const abas = await screen.findAllByRole('tab');
  const aba = abas[abas.length - 1];
  fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
  fireEvent.click(aba);
}

beforeEach(() => { erroDaAprovacao = null; });

describe('aba de historico do pedido', () => {
  it('mostra abertura, itens e quem aprovou, mesmo sem trilha de auditoria', async () => {
    await abrirHistorico();
    expect(await screen.findByText('Aprovação: aprovado')).toBeInTheDocument();
    expect(screen.getByText('Dentro do orçamento')).toBeInTheDocument();
    expect(screen.getByText(/- Ana$/)).toBeInTheDocument();
    expect(screen.getByText('Pedido OC-1 criado')).toBeInTheDocument();
    expect(screen.getByText('50x Caneca')).toBeInTheDocument();
    expect(screen.getByText('Trilha de auditoria deste pedido')).toBeInTheDocument();
  });

  it('falha de leitura aparece como erro, nao como historico vazio', async () => {
    erroDaAprovacao = { message: 'sem rede' };
    await abrirHistorico();
    expect(await screen.findByText('Não foi possível ler o histórico do pedido.')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum evento registrado para este pedido.')).not.toBeInTheDocument();
  });
});

describe('montarHistoricoDoPedido', () => {
  it('ordena do mais antigo ao mais novo e nao inventa data', () => {
    const eventos = montarHistoricoDoPedido(
      { id: 'p', numero: 'OC-9', status: 'pendente', created_at: null },
      [{ id: 'i', descricao: null, quantidade: 2, created_at: null }],
      [
        { id: 'b', created_at: '2026-02-02T00:00:00Z', acao: 'rejeitado', usuario_nome: null, detalhes: null },
        { id: 'a', created_at: '2026-02-01T00:00:00Z', acao: 'enviado', usuario_nome: null, detalhes: null },
      ],
    );
    expect(eventos.map((e) => e.id)).toEqual(['aprovacao-a', 'aprovacao-b']);
  });
});
