/**
 * Mudanca de status em massa na tela real de Pedidos, ate o update no banco.
 * O update falso recusa o que o gatilho guard_pedido_cancelamento_exige_motivo recusa.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  linhas: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ dados: Record<string, unknown>; ids: string[] }>,
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  empresaIds: [] as string[],
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'eu' }, organizationId: 'org-1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/features/empresas/hooks/useEmpresaFilter', () => ({
  useEmpresaFilter: () => ({ empresaIds: h.empresaIds, queryKeyPart: 'todas' }),
}));
vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => {} }));
vi.mock('@/components/onboarding/OnboardingTour', () => ({
  OnboardingTour: () => null,
  useOnboardingTour: () => ({ isOpen: false, complete: vi.fn(), isLoading: false }),
  pedidosTourSteps: [],
}));
vi.mock('@/pages/pedidos/PedidoDetailsDialog', () => ({ PedidoDetailsDialog: () => null }));
vi.mock('@/integrations/supabase/client', () => {
  const criarChain = () => {
    let dados: Record<string, unknown> | null = null;
    let ids: string[] = [];
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'range', 'limit', 'or', 'gte', 'lte', 'is']) chain[m] = () => chain;
    chain.in = (coluna: string, valores: string[]) => { if (coluna === 'id') ids = valores; return chain; };
    chain.update = (novos: Record<string, unknown>) => { dados = novos; return chain; };
    chain.then = (ok: (v: unknown) => unknown) => {
      if (!dados) return Promise.resolve({ data: h.linhas, error: null, count: h.linhas.length }).then(ok);
      h.updates.push({ dados, ids });
      const semMotivo = dados.status === 'cancelado' && !String(dados.motivo_cancelamento ?? '').trim();
      return Promise.resolve(
        semMotivo
          ? { data: null, error: new Error('Pedido PED-1 nao pode ser cancelado sem motivo') }
          : { data: ids.map((id) => ({ id })), error: null },
      ).then(ok);
    };
    return chain;
  };
  return {
    supabase: {
      from: criarChain,
      rpc: async () => ({ data: { total: 0, pendentes: 0, emTransito: 0, entregues: 0, valorTotal: 0 }, error: null }),
    },
  };
});

import Pedidos from '@/pages/pedidos/Pedidos';

const textos = (f: ReturnType<typeof vi.fn>) => f.mock.calls.map((c) => c[0]);
const confirmar = () => screen.getByRole('button', { name: /^confirmar \(/i });
const motivo = () => screen.getByRole('textbox', { name: 'Motivo do cancelamento' });

/** Seleciona todos os pedidos e abre a janela de acoes em massa. */
const abrirJanela = async (...status: string[]) => {
  h.linhas = status.map((s, i) => ({
    id: `p${i + 1}`, numero: `PED-${i + 1}`, status: s, valor_total: 10,
    data_emissao: '2026-01-05T10:00:00.000Z', fornecedor: { razao_social: 'Fornecedor Beta' },
  }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Pedidos />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText('#PED-1');
  fireEvent.click(screen.getAllByRole('checkbox')[0]!);
  fireEvent.click(await screen.findByRole('button', { name: /ações em massa/i }));
};

const escolherStatus = async (rotulo: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: /alterar status/i }));
  fireEvent.keyDown(await screen.findByRole('combobox', { name: '' }), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: rotulo }));
};

const executar = async () => {
  await act(async () => { fireEvent.click(confirmar()); });
};

beforeEach(() => {
  h.updates.length = 0;
  Object.values(h.toast).forEach((f) => f.mockClear());
  Element.prototype.scrollIntoView = vi.fn();
});

describe('Pedidos: cancelar em massa exige motivo', () => {
  it('so confirma com motivo preenchido e grava o motivo nos pedidos do lote', async () => {
    await abrirJanela('pendente', 'aprovado');
    await escolherStatus(/cancelado/i);

    expect(confirmar()).toBeDisabled();
    fireEvent.change(motivo(), { target: { value: '   ' } });
    expect(confirmar()).toBeDisabled();

    fireEvent.change(motivo(), { target: { value: '  fornecedor sem estoque ' } });
    await executar();

    await waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(h.updates).toEqual([
      { dados: { status: 'cancelado', motivo_cancelamento: 'fornecedor sem estoque' }, ids: ['p1', 'p2'] },
    ]);
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it('mantem o aviso de quem ficou de fora', async () => {
    await abrirJanela('pendente', 'entregue');
    await escolherStatus(/cancelado/i);
    fireEvent.change(motivo(), { target: { value: 'duplicado' } });
    await executar();

    await waitFor(() => expect(h.updates).toHaveLength(1));
    expect(h.updates[0]!.ids).toEqual(['p1']);
    expect(textos(h.toast.warning)).toEqual([
      '1 de 2 pedido(s) seguem para cancelado; os demais nao aceitam essa transicao.',
    ]);
    // O que mudou e confirmado e a janela fecha: aberta, parecia que nada foi feito.
    await waitFor(() => expect(textos(h.toast.success)).toEqual(['1 pedidos atualizado(s) com sucesso!']));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('outros status nao pedem motivo nem o enviam', async () => {
    await abrirJanela('pendente');
    await escolherStatus(/aprovado/i);

    expect(screen.queryByRole('textbox', { name: 'Motivo do cancelamento' })).not.toBeInTheDocument();
    await executar();

    await waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(h.updates).toEqual([{ dados: { status: 'aprovado' }, ids: ['p1'] }]);
  });
});

describe('Pedidos: um aviso de sucesso so no status em massa', () => {
  it('conta so o que mudou', async () => {
    // p2 ja esta no destino: fica fora do envio e da contagem.
    await abrirJanela('aprovado', 'enviado', 'aprovado');
    fireEvent.click(screen.getByRole('button', { name: /marcar como enviado/i }));
    await executar();

    await waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(textos(h.toast.success)).toEqual(['2 pedidos atualizado(s) com sucesso!']);
    expect(h.updates[0]!.ids).toEqual(['p1', 'p3']);
  });
});
