/**
 * O RFx so sabia INSERT: um erro de titulo, prazo, lote ou peso depois de lancado
 * so se corrigia no banco. Editar vale enquanto nao houver proposta nem lance.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Op = { tabela: string; acao: string; valores?: unknown; filtros: unknown[][] };

const banco = vi.hoisted(() => ({
  linhas: {} as Record<string, Array<Record<string, unknown>>>,
  erros: {} as Record<string, { message: string }>,
  ops: [] as Op[],
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const op: Op = { tabela, acao: 'select', filtros: [] };
      const resultado = () => {
        const erro = banco.erros[`${tabela}.${op.acao}`];
        if (erro) return { data: null, error: erro };
        if (op.acao === 'select') return { data: banco.linhas[tabela] ?? [], error: null };
        const ids = op.filtros.find(([, coluna]) => coluna === 'id')?.[2];
        const n = Array.isArray(ids) ? ids.length : 1;
        return { data: Array.from({ length: n }, () => ({ id: 'x' })), error: null };
      };
      const q = {
        select: () => q,
        insert: (valores: unknown) => ((op.acao = 'insert'), (op.valores = valores), banco.ops.push(op), q),
        update: (valores: unknown) => ((op.acao = 'update'), (op.valores = valores), banco.ops.push(op), q),
        delete: () => ((op.acao = 'delete'), banco.ops.push(op), q),
        eq: (c: string, v: unknown) => (op.filtros.push(['eq', c, v]), q),
        in: (c: string, v: unknown) => (op.filtros.push(['in', c, v]), q),
        order: () => q,
        limit: () => q,
        single: () => {
          const r = resultado();
          return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error });
        },
        then: (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
          Promise.resolve(resultado()).then(ok, falha),
      };
      return q;
    },
  },
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 't1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast }));

const evento = {
  id: 'e1',
  numero: 'SRC-000001',
  title: 'Cotacao de canetas',
  description: 'desc',
  status: 'published',
  type: 'rfq',
  currency: 'BRL',
  budget_estimate: 1000,
  tenant_id: 't1',
  created_at: '2026-12-01T09:00:00Z',
  closes_at: '2099-12-10T09:00:00Z',
  award_deadline: null,
  criteria: [],
  lots: [],
  invitations: [],
  responses: [] as unknown[],
};
const detalhe = { event: evento as Record<string, unknown>, loadingEvent: false };

vi.mock('@/hooks/useLicitacoes', () => ({ useSourcingEventDetails: () => detalhe }));
vi.mock('@/hooks/useSourcingWorkflow', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/useSourcingWorkflow')>();
  const parada = { mutate: vi.fn(), isPending: false };
  return {
    ...real,
    useSourcingWorkflow: () => ({
      alterarStatus: parada,
      adjudicar: parada,
      registrarProposta: parada,
      removerConvite: parada,
      reabrirConvite: parada,
      convidarFornecedor: parada,
    }),
    useFornecedoresParaConvite: () => ({ data: [] }),
  };
});

// O acesso ao portal tem teste proprio (AcessoPortalCard.test.tsx) e precisa de AuthProvider.
vi.mock('../AcessoPortalCard', () => ({ AcessoPortalCard: () => null }));

import RFxDetails from '../RFxDetails';

const tela = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/sourcing/e1']}>
        <Routes>
          <Route path="/sourcing/:id" element={<RFxDetails />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const abrirEdicao = async () => {
  tela();
  fireEvent.click(screen.getByRole('button', { name: 'Editar Evento' }));
  return screen.findByLabelText('Título do Evento');
};
const salvar = () => fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
const digitar = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });

beforeEach(() => {
  banco.ops = [];
  banco.erros = {};
  banco.linhas = {
    sourcing_events: [evento],
    sourcing_event_lots: [
      { id: 'l1', nome: 'Caneta azul', descricao: null, quantidade: 100, preco_referencia: 2 },
      { id: 'l2', nome: 'Caneta preta', descricao: null, quantidade: 50, preco_referencia: null },
    ],
    sourcing_event_criteria: [{ id: 'c1', nome: 'Preço', peso: 100, config: { type: 'numeric' } }],
    sourcing_responses: [],
    auction_bids: [],
  };
  detalhe.event = evento;
  toast.success.mockReset();
  toast.error.mockReset();
});

describe('RFxDetails — editar evento', () => {
  it('grava so o que mudou: evento, lote alterado, lote removido e criterio novo', async () => {
    await abrirEdicao();
    digitar('Título do Evento', 'Canetas 2027');
    digitar('Nome do lote 1', 'Caneta azul fina');
    fireEvent.click(screen.getByRole('button', { name: 'Remover lote 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar Critério' }));
    digitar('Nome do critério 2', 'Prazo');
    digitar('Peso do critério 1', '70');
    digitar('Peso do critério 2', '30');
    salvar();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Evento atualizado!'));
    expect(banco.ops.map((o) => `${o.tabela}.${o.acao}`)).toEqual([
      'sourcing_events.update',
      'sourcing_event_lots.update',
      'sourcing_event_lots.delete',
      'sourcing_event_criteria.insert',
      'sourcing_event_criteria.update',
    ]);
    expect(banco.ops[0].valores).toMatchObject({ title: 'Canetas 2027' });
    // Prazo intocado nao e regravado.
    expect(banco.ops[0].valores).not.toHaveProperty('closes_at');
    expect(banco.ops[2].filtros).toEqual([['in', 'id', ['l2']]]);
    expect(banco.ops[3].valores).toEqual([
      { nome: 'Prazo', peso: 30, config: { type: 'numeric' }, event_id: 'e1', tenant_id: 't1' },
    ]);
  });

  it('pesos fora de 100% nao gravam nada', async () => {
    await abrirEdicao();
    digitar('Peso do critério 1', '40');
    salvar();

    expect(toast.error).toHaveBeenCalledWith('A soma dos pesos precisa ser 100% e está em 40%.');
    expect(banco.ops).toEqual([]);
  });

  it('peso antigo em fracao e config em texto nao travam nem sao regravados', async () => {
    banco.linhas.sourcing_event_criteria = [
      { id: 'c1', nome: 'Preço', peso: 0.4, config: '{"ordem":1,"tipo":"lower_better"}' },
      { id: 'c2', nome: 'Prazo', peso: 0.6, config: '{"ordem":2,"tipo":"lower_better"}' },
    ];
    await abrirEdicao();
    digitar('Título do Evento', 'Canetas 2027');
    salvar();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Evento atualizado!'));
    expect(banco.ops.map((o) => `${o.tabela}.${o.acao}`)).toEqual(['sourcing_events.update']);
  });

  it('trocar o tipo de um criterio com config em texto grava objeto, sem quebrar em letras', async () => {
    banco.linhas.sourcing_event_criteria = [
      { id: 'c1', nome: 'Preço', peso: 1, config: '{"ordem":1,"tipo":"lower_better"}' },
    ];
    await abrirEdicao();
    // jsdom nao implementa; o Select do Radix chama ao abrir a lista.
    Element.prototype.scrollIntoView = vi.fn();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Tipo de resposta do critério 1' }), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'Sim/Não' }));
    salvar();

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const gravado = banco.ops.find((o) => o.tabela === 'sourcing_event_criteria');
    expect(gravado?.valores).toEqual({
      nome: 'Preço',
      peso: 1,
      config: { ordem: 1, tipo: 'lower_better', type: 'boolean' },
    });
  });

  it('prazo alem do prazo de avaliacao e recusado com mensagem, sem gravar', async () => {
    banco.linhas.sourcing_events = [{ ...evento, evaluation_deadline: '2099-12-20T09:00:00Z' }];
    await abrirEdicao();
    digitar('Data de Fechamento', '2100-01-10T09:00');
    salvar();

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/não pode passar do prazo de avaliação/));
    expect(banco.ops).toEqual([]);
  });

  it('proposta que chegou com o formulario aberto impede a gravacao', async () => {
    await abrirEdicao();
    banco.linhas.auction_bids = [{ id: 'b1' }];
    salvar();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/já recebeu proposta ou lance/)));
    expect(banco.ops).toEqual([]);
  });

  it('falha no meio avisa que salvou so em parte e fecha o formulario', async () => {
    banco.erros['sourcing_event_lots.delete'] = { message: 'violates foreign key' };
    await abrirEdicao();
    fireEvent.click(screen.getByRole('button', { name: 'Remover lote 2' }));
    salvar();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/salvo só em parte \(violates foreign key\)/)));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('erro ao ler os lotes mostra o erro em vez de um formulario vazio', async () => {
    banco.erros['sourcing_event_lots.select'] = { message: 'permissão negada' };
    tela();
    fireEvent.click(screen.getByRole('button', { name: 'Editar Evento' }));

    expect(await screen.findByText(/Não foi possível carregar o evento: permissão negada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull();
  });

  it('com proposta registrada o botao fica desabilitado; evento encerrado nem mostra', () => {
    detalhe.event = { ...evento, responses: [{ id: 'r1', fornecedor_id: 'f1', total_preco: 1 }] };
    const { unmount } = tela();
    expect(screen.getByRole('button', { name: 'Editar Evento' })).toBeDisabled();
    unmount();

    detalhe.event = { ...evento, status: 'cancelled' };
    tela();
    expect(screen.queryByRole('button', { name: 'Editar Evento' })).toBeNull();
  });
});
