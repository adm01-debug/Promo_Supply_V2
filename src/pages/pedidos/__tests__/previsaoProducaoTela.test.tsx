import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Pedido } from '@/features/pedidos';
import { PedidoDetailsDialog } from '../PedidoDetailsDialog';
import { previsaoParaInput } from '../previsaoProducaoItem';

// Papel da sessao: a RLS de pedido_itens deixa admin/coordinator/buyer escrever
// e finance so ler.
let papeis: string[] = ['buyer'];
// Linhas devolvidas pelo update. Lista vazia = a RLS recusou sem erro.
let linhasDoUpdate: Array<{ id: string }> = [{ id: 'item-1' }];
const updates: Array<Record<string, unknown>> = [];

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
vi.mock('@/components/pedidos/TriagemRecebimentoCard', () => ({ TriagemRecebimentoCard: () => <div /> }));
vi.mock('@/components/pedidos/OcorrenciasFornecedorPedido', () => ({ OcorrenciasFornecedorPedido: () => <div /> }));

let itemDoPedido: Record<string, unknown> = {};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela !== 'pedido_itens') throw new Error(`tabela inesperada: ${tabela}`);
      return {
        select: () => ({ eq: () => Promise.resolve({ data: [itemDoPedido], error: null }) }),
        update: (payload: Record<string, unknown>) => {
          updates.push(payload);
          return {
            eq: () => ({ select: () => Promise.resolve({ data: linhasDoUpdate, error: null }) }),
          };
        },
      };
    },
  },
}));

const { toast } = await import('@/lib/feedbackToast');

const pedido = {
  id: 'ped-1',
  numero_pedido: 'OC-1',
  status: 'aprovado',
  valor_total: 1000,
  cotacao_id: null,
  solicitacao_id: null,
  fornecedor_id: 'forn-1',
  data_emissao: '2026-06-01T00:00:00.000Z',
  data_entrega: null,
  fornecedor: { nome: 'Fornecedor A' },
} as unknown as Pedido;

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PedidoDetailsDialog open onOpenChange={() => {}} pedido={pedido} />
    </QueryClientProvider>,
  );
}

/** Troca para a aba ATIVOS & PRODUCAO (Radix Tabs muda no mouseDown). */
async function abrirAbaDeItens() {
  const aba = await screen.findByRole('tab', { name: /ATIVOS & PRODUÇÃO/i });
  fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
  fireEvent.click(aba);
  return screen.findByTestId('previsao-producao-item-1');
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 5, 15, 10, 0, 0));
  papeis = ['buyer'];
  linhasDoUpdate = [{ id: 'item-1' }];
  updates.length = 0;
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  itemDoPedido = {
    id: 'item-1',
    descricao: 'Caneca personalizada',
    quantidade: 100,
    preco_unitario: 10,
    status_producao: 'em_producao',
    data_previsao_producao: null,
    produto: { tipo_produto: 'fabricado', nome: 'Caneca' },
  };
});

afterEach(() => {
  vi.useRealTimers();
});

describe('previsao de producao por item', () => {
  it('o item mostra o campo de previsao de producao', async () => {
    montar();
    const bloco = await abrirAbaDeItens();
    expect(bloco.textContent).toContain('Previsão de produção');
    expect(screen.getByLabelText('Previsão de produção de Caneca personalizada')).toBeTruthy();
  });

  it('sem previsao gravada nao inventa data nem rotulo', async () => {
    montar();
    await abrirAbaDeItens();
    const campo = screen.getByLabelText('Previsão de produção de Caneca personalizada') as HTMLInputElement;
    expect(campo.value).toBe('');
    expect(screen.queryByText(/de atraso|Vence hoje|Faltam/)).toBeNull();
  });

  it('previsao gravada aparece no campo com o dia certo', async () => {
    itemDoPedido.data_previsao_producao = new Date(2026, 5, 20).toISOString();
    montar();
    await abrirAbaDeItens();
    const campo = screen.getByLabelText('Previsão de produção de Caneca personalizada') as HTMLInputElement;
    expect(campo.value).toBe('2026-06-20');
    expect(screen.getByText('Faltam 5 dias')).toBeTruthy();
  });

  it('previsao vencida com item em producao vira aviso de atraso', async () => {
    itemDoPedido.data_previsao_producao = new Date(2026, 5, 10).toISOString();
    montar();
    await abrirAbaDeItens();
    const selo = screen.getByText('5 dias de atraso');
    expect(selo.className).toContain('text-red-400');
  });

  it('item concluido com previsao vencida nao e cobrado de atraso', async () => {
    itemDoPedido.status_producao = 'concluido';
    itemDoPedido.data_previsao_producao = new Date(2026, 5, 10).toISOString();
    montar();
    await abrirAbaDeItens();
    expect(screen.queryByText(/de atraso/)).toBeNull();
    expect(screen.getByText('Concluído')).toBeTruthy();
  });

  it('gravar a data manda meia-noite local para data_previsao_producao', async () => {
    montar();
    await abrirAbaDeItens();
    const campo = screen.getByLabelText('Previsão de produção de Caneca personalizada');
    fireEvent.change(campo, { target: { value: '2026-06-25' } });

    await waitFor(() => expect(updates.length).toBe(1));
    const gravado = updates[0].data_previsao_producao as string;
    expect(previsaoParaInput(gravado)).toBe('2026-06-25');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Previsão de produção atualizada'));
  });

  it('limpar o campo grava null e avisa que a previsao saiu', async () => {
    itemDoPedido.data_previsao_producao = new Date(2026, 5, 20).toISOString();
    montar();
    await abrirAbaDeItens();
    fireEvent.change(screen.getByLabelText('Previsão de produção de Caneca personalizada'), {
      target: { value: '' },
    });

    await waitFor(() => expect(updates.length).toBe(1));
    expect(updates[0].data_previsao_producao).toBeNull();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Previsão de produção removida'));
  });

  it('data absurda e barrada antes de ir ao banco', async () => {
    montar();
    await abrirAbaDeItens();
    const longe = new Date(2026, 5, 15);
    longe.setDate(longe.getDate() + 900);
    fireEvent.change(screen.getByLabelText('Previsão de produção de Caneca personalizada'), {
      target: { value: previsaoParaInput(longe.toISOString()) },
    });

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(updates.length).toBe(0);
  });

  it('quando a RLS recusa, o usuario ve erro e nao um sucesso falso', async () => {
    linhasDoUpdate = [];
    montar();
    await abrirAbaDeItens();
    fireEvent.change(screen.getByLabelText('Previsão de produção de Caneca personalizada'), {
      target: { value: '2026-06-25' },
    });

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Erro ao atualizar a previsão: Sem permissão para alterar o item',
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('finance le a previsao, mas nao edita nem clica nas etapas', async () => {
    papeis = ['finance'];
    itemDoPedido.data_previsao_producao = new Date(2026, 5, 20).toISOString();
    montar();
    const bloco = await abrirAbaDeItens();
    expect(screen.queryByLabelText('Previsão de produção de Caneca personalizada')).toBeNull();
    expect(bloco.textContent).toContain('20/06/2026');
    expect(screen.queryByRole('button', { name: /Marcar etapa/ })).toBeNull();
  });

  it('finance sem previsao ve "Sem previsao" no lugar de data em branco', async () => {
    papeis = ['finance'];
    montar();
    const bloco = await abrirAbaDeItens();
    expect(bloco.textContent).toContain('Sem previsão');
  });

  it('comprador continua podendo marcar a etapa de producao', async () => {
    montar();
    await abrirAbaDeItens();
    const etapas = screen.getAllByRole('button', { name: /Marcar etapa/ });
    expect(etapas.length).toBe(5);
    fireEvent.click(etapas[4]);
    await waitFor(() => expect(updates.length).toBe(1));
    expect(updates[0].status_producao).toBe('concluido');
  });
});
