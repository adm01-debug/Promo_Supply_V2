/**
 * J11-11 / J11-28 / J11-10: a tela de detalhe do RFx nascia e morria em 'published'
 * (nenhuma escrita de status depois da criacao) e trazia cinco botoes sem `onClick`
 * — Gerenciar Convites, Chat com Fornecedores, Cancelar Evento, comparativo e
 * "Cobrar Fornecedores Pendentes (WhatsApp)".
 *
 * Aqui cobramos: cada acao de fluxo chama a mutation certa, o botao da sala de leilao
 * aparece quando o evento esta em andamento, e os botoes sem backend possivel sairam.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Resposta = {
  id: string;
  fornecedor_id: string;
  total_preco: number | null;
  total_score: number | null;
  created_at: string;
  fornecedor?: { razao_social: string } | null;
};

const estadoEvento = {
  event: null as Record<string, unknown> | null,
  loadingEvent: false,
};

const estadoFornecedores = {
  data: [] as Array<{ id: string; razao_social: string | null; nome_fantasia: string | null; email: string | null }>,
};

const workflow = {
  alterarStatus: { mutate: vi.fn(), isPending: false },
  adjudicar: { mutate: vi.fn(), isPending: false },
  registrarProposta: { mutate: vi.fn(), isPending: false },
  removerConvite: { mutate: vi.fn(), isPending: false },
  convidarFornecedor: { mutate: vi.fn(), isPending: false },
  reabrirConvite: { mutate: vi.fn(), isPending: false },
};

vi.mock('@/hooks/useLicitacoes', () => ({
  useSourcingEventDetails: () => estadoEvento,
}));

// O cliente real exige VITE_SUPABASE_* no import; aqui so o modulo precisa existir
// para que `importOriginal` do hook de workflow carregue as funcoes puras de verdade.
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

vi.mock('@/hooks/useSourcingWorkflow', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/useSourcingWorkflow')>();
  return {
    ...real,
    useSourcingWorkflow: () => workflow,
    useFornecedoresParaConvite: () => estadoFornecedores,
  };
});

// O acesso ao portal tem teste proprio (AcessoPortalCard.test.tsx) e precisa de AuthProvider.
vi.mock('../AcessoPortalCard', () => ({ AcessoPortalCard: () => null }));

import RFxDetails from '../RFxDetails';

const respostas: Resposta[] = [
  {
    id: 'resp1',
    fornecedor_id: 'forn1',
    total_preco: 900,
    total_score: 8.5,
    created_at: '2026-12-01T10:00:00Z',
    fornecedor: { razao_social: 'Fornecedor Alfa' },
  },
  {
    id: 'resp2',
    fornecedor_id: 'forn2',
    total_preco: 1200,
    total_score: 7,
    created_at: '2026-12-01T11:00:00Z',
    fornecedor: { razao_social: 'Fornecedor Beta' },
  },
];

const evento = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  numero: 'SRC-000001',
  title: 'Leilao de canetas',
  description: 'desc',
  status: 'published',
  type: 'auction',
  currency: 'BRL',
  budget_estimate: 1000,
  created_at: '2026-12-01T09:00:00Z',
  closes_at: '2026-12-10T09:00:00Z',
  award_deadline: null,
  criteria: [],
  lots: [],
  questions: [],
  invitations: [{ id: 'inv1', viewed_at: null, declined_at: null }],
  responses: [] as Resposta[],
  ...over,
});

const tela = () =>
  render(
    <MemoryRouter initialEntries={['/sourcing/e1']}>
      <Routes>
        <Route path="/sourcing/:id" element={<RFxDetails />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  workflow.alterarStatus.mutate.mockReset();
  workflow.adjudicar.mutate.mockReset();
  workflow.registrarProposta.mutate.mockReset();
  workflow.alterarStatus.isPending = false;
  workflow.adjudicar.isPending = false;
  estadoEvento.loadingEvent = false;
  estadoEvento.event = evento();
  workflow.convidarFornecedor.mutate.mockReset();
  workflow.convidarFornecedor.isPending = false;
  workflow.reabrirConvite.mutate.mockReset();
  workflow.reabrirConvite.isPending = false;
  estadoFornecedores.data = [];
});

describe('RFxDetails — botoes decorativos (J11-10)', () => {
  it('nao oferece mais acao sem backend: convites, chat e cobranca por WhatsApp', () => {
    tela();
    expect(screen.queryByText('Gerenciar Convites')).toBeNull();
    expect(screen.queryByText('Chat com Fornecedores')).toBeNull();
    expect(screen.queryByText('Cobrar Fornecedores Pendentes (WhatsApp)')).toBeNull();
    expect(screen.queryByText('Gerar Tabela Comparativa Automática')).toBeNull();
  });

  it('o comparativo mostra as propostas que o evento ja carregou', () => {
    estadoEvento.event = evento({ status: 'evaluation', responses: respostas });
    tela();

    fireEvent.click(screen.getByText('Ver Comparativo de Propostas'));

    expect(screen.getByText('Melhor oferta')).toBeInTheDocument();
    expect(screen.getAllByText('Fornecedor Alfa').length).toBeGreaterThan(0);
    expect(screen.getByText('+33.3%')).toBeInTheDocument();
  });

  it('comparativo sem proposta nenhuma mostra estado vazio, nao tabela em branco', () => {
    tela();
    fireEvent.click(screen.getByText('Ver Comparativo de Propostas'));
    expect(screen.getByText(/não há o que comparar/i)).toBeInTheDocument();
  });
});

describe('RFxDetails — transicoes de status (J11-11/J11-28)', () => {
  it('evento publicado promove para in_progress travando o status de origem', () => {
    tela();
    fireEvent.click(screen.getByText('Abrir Sala de Leilão'));
    expect(workflow.alterarStatus.mutate).toHaveBeenCalledWith({
      de: 'published',
      para: 'in_progress',
    });
  });

  it('evento em andamento encerra para avaliacao', () => {
    estadoEvento.event = evento({ status: 'in_progress' });
    tela();
    fireEvent.click(screen.getByText('Encerrar e Avaliar'));
    expect(workflow.alterarStatus.mutate).toHaveBeenCalledWith({
      de: 'in_progress',
      para: 'evaluation',
    });
  });

  it('Cancelar Evento agora grava o cancelamento, depois de confirmar', () => {
    tela();
    fireEvent.click(screen.getByText('Cancelar Evento'));
    fireEvent.click(screen.getByText('Confirmar cancelamento'));
    expect(workflow.alterarStatus.mutate).toHaveBeenCalledWith(
      { de: 'published', para: 'cancelled' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('o botao da sala de leilao aparece com o leilao em andamento', () => {
    estadoEvento.event = evento({ status: 'in_progress' });
    tela();
    expect(screen.getByText('Ver Sala de Leilão')).toBeInTheDocument();
  });

  it('a sala segue alcancavel depois de adjudicado (historico de lances)', () => {
    estadoEvento.event = evento({ status: 'awarded', responses: respostas });
    tela();
    expect(screen.getByText('Ver Sala de Leilão')).toBeInTheDocument();
  });

  it('evento adjudicado nao oferece mais transicao', () => {
    estadoEvento.event = evento({ status: 'awarded', responses: respostas });
    tela();
    expect(screen.getByText(/não há mais ações de fluxo/i)).toBeInTheDocument();
    expect(screen.queryByText('Cancelar Evento')).toBeNull();
  });
});

describe('RFxDetails — adjudicacao grava sourcing_awards (J11-11)', () => {
  it('sem proposta recebida o botao de adjudicar fica desabilitado e explica o motivo', () => {
    estadoEvento.event = evento({ status: 'evaluation', responses: [] });
    tela();
    const botao = screen.getByText('Adjudicar Vencedor').closest('button')!;
    expect(botao).toBeDisabled();
    expect(botao).toHaveAttribute('title', expect.stringMatching(/Nenhuma proposta/i));
  });

  it('exige vencedor e justificativa antes de liberar a confirmacao', () => {
    estadoEvento.event = evento({ status: 'evaluation', responses: respostas });
    tela();

    fireEvent.click(screen.getByText('Adjudicar Vencedor'));
    const confirmar = screen.getByText('Confirmar adjudicação').closest('button')!;
    expect(confirmar).toBeDisabled();

    fireEvent.click(screen.getByText('Fornecedor Beta'));
    expect(confirmar).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Justificativa/i), {
      target: { value: 'melhor prazo' },
    });
    expect(confirmar).toBeEnabled();
  });

  it('manda proposta, fornecedor, valor, justificativa e saving para a mutation', () => {
    estadoEvento.event = evento({ status: 'evaluation', responses: respostas });
    tela();

    fireEvent.click(screen.getByText('Adjudicar Vencedor'));
    fireEvent.click(screen.getByText('Fornecedor Alfa'));
    fireEvent.change(screen.getByLabelText(/Justificativa/i), {
      target: { value: 'melhor preco' },
    });
    fireEvent.click(screen.getByText('Confirmar adjudicação'));

    expect(workflow.adjudicar.mutate).toHaveBeenCalledWith(
      {
        responseId: 'resp1',
        fornecedorId: 'forn1',
        valor: 900,
        justificativa: 'melhor preco',
        savingEstimado: 100,
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});

describe('RFxDetails — comprador registra a proposta do convidado (CRUD-02)', () => {
  const convites = [
    { id: 'inv1', fornecedor_id: 'forn1', email_contato: 'a@alfa.com', status: 'pending', viewed_at: null, declined_at: null, fornecedor: { razao_social: 'Fornecedor Alfa' } },
    { id: 'inv2', fornecedor_id: 'forn2', email_contato: 'b@beta.com', status: 'declined', viewed_at: null, declined_at: '2026-12-02T10:00:00Z', fornecedor: { razao_social: 'Fornecedor Beta' } },
    { id: 'inv3', fornecedor_id: 'forn3', email_contato: 'c@gama.com', status: 'pending', viewed_at: null, declined_at: null, fornecedor: { razao_social: 'Fornecedor Gama' } },
  ];
  const lotes = [
    { id: 'l1', nome: 'Caneta azul', descricao: null, quantidade: 10, preco_referencia: 3 },
    { id: 'l2', nome: 'Caderno', descricao: null, quantidade: 2, preco_referencia: null },
  ];
  const abrirAbaRespostas = () => fireEvent.mouseDown(screen.getByRole('tab', { name: /Respostas/ }), { button: 0 });

  it('lista so convidados sem proposta e que nao declinaram', () => {
    estadoEvento.event = evento({
      invitations: convites,
      responses: [{ ...respostas[0], fornecedor_id: 'forn3' }],
    });
    tela();
    abrirAbaRespostas();
    expect(screen.getByText('Convidados sem proposta')).toBeInTheDocument();
    expect(screen.getByText('a@alfa.com')).toBeInTheDocument();
    expect(screen.queryByText('b@beta.com')).toBeNull();
    expect(screen.queryByText('c@gama.com')).toBeNull();
  });

  it('nao oferece registro depois de adjudicado', () => {
    estadoEvento.event = evento({ status: 'awarded', invitations: convites });
    tela();
    abrirAbaRespostas();
    expect(screen.queryByText('Convidados sem proposta')).toBeNull();
  });

  it('remover convite pede confirmacao e so chama a mutation ao confirmar', () => {
    estadoEvento.event = evento({ invitations: convites });
    tela();
    abrirAbaRespostas();

    fireEvent.click(screen.getAllByText('Remover')[0]);
    expect(workflow.removerConvite.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('Remover convite de Fornecedor Alfa?')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Remover convite'));
    expect(workflow.removerConvite.mutate).toHaveBeenCalledWith(
      { invitationId: 'inv1', razaoSocial: 'Fornecedor Alfa' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('manter convite fecha o dialogo sem chamar a mutation', () => {
    estadoEvento.event = evento({ invitations: convites });
    tela();
    abrirAbaRespostas();

    fireEvent.click(screen.getAllByText('Remover')[0]);
    fireEvent.click(screen.getByText('Manter convite'));
    expect(workflow.removerConvite.mutate).not.toHaveBeenCalled();
    expect(screen.queryByText('Remover convite de Fornecedor Alfa?')).toBeNull();
  });

  it('convidar fornecedor so lista quem tem email e ainda nao foi convidado', () => {
    estadoEvento.event = evento({ invitations: convites });
    estadoFornecedores.data = [
      { id: 'forn1', razao_social: 'Fornecedor Alfa', nome_fantasia: null, email: 'a@alfa.com' },
      { id: 'forn9', razao_social: 'Fornecedor Novo', nome_fantasia: null, email: 'novo@novo.com' },
      { id: 'forn10', razao_social: 'Fornecedor Sem Email', nome_fantasia: null, email: null },
    ];
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getByText('Convidar fornecedor'));

    const dialogo = screen.getByText(/Só aparecem fornecedores/).closest('[role="dialog"]') as HTMLElement;
    expect(within(dialogo).queryByText('Fornecedor Alfa')).toBeNull();
    expect(within(dialogo).getByText('Fornecedor Novo')).toBeInTheDocument();
    expect(within(dialogo).getByText('Fornecedor Sem Email')).toBeInTheDocument();
    expect(within(dialogo).getByText('Sem e-mail cadastrado')).toBeInTheDocument();
  });

  it('convidar fornecedor chama a mutation com id, email e razao social', () => {
    estadoEvento.event = evento({ invitations: convites });
    estadoFornecedores.data = [
      { id: 'forn9', razao_social: 'Fornecedor Novo', nome_fantasia: null, email: 'novo@novo.com' },
    ];
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getByText('Convidar fornecedor'));
    fireEvent.click(screen.getByText('Fornecedor Novo'));

    expect(workflow.convidarFornecedor.mutate).toHaveBeenCalledWith(
      { fornecedorId: 'forn9', email: 'novo@novo.com', razaoSocial: 'Fornecedor Novo' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('convidar fornecedor sem email nao chama a mutation', () => {
    estadoEvento.event = evento({ invitations: convites });
    estadoFornecedores.data = [
      { id: 'forn10', razao_social: 'Fornecedor Sem Email', nome_fantasia: null, email: null },
    ];
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getByText('Convidar fornecedor'));
    fireEvent.click(screen.getByText('Fornecedor Sem Email'));

    expect(workflow.convidarFornecedor.mutate).not.toHaveBeenCalled();
  });

  it('falha ao listar fornecedores nao vira "nenhum disponivel" e oferece tentar de novo', () => {
    estadoEvento.event = evento({ invitations: convites });
    const refetch = vi.fn();
    Object.assign(estadoFornecedores, { data: undefined, isError: true, refetch });
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getByText('Convidar fornecedor'));

    expect(screen.getByText('Não foi possível carregar os fornecedores.')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum fornecedor disponível para convidar.')).toBeNull();
    fireEvent.click(screen.getByText('Tentar de novo'));
    expect(refetch).toHaveBeenCalled();
    Object.assign(estadoFornecedores, { isError: false, refetch: undefined });
  });

  it('exige preco em todos os lotes e manda itens, total e convite para a mutation', () => {
    estadoEvento.event = evento({ invitations: convites, lots: lotes });
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getAllByText('Registrar proposta')[0]);

    const registrar = screen.getAllByText('Registrar proposta').pop()!.closest('button')!;
    expect(registrar).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Preço unitário', { selector: '#preco-l1' }), { target: { value: '2,5' } });
    expect(registrar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Preço unitário', { selector: '#preco-l2' }), { target: { value: '10' } });
    expect(registrar).toBeEnabled();
    expect(screen.getByText(/Total:/)).toHaveTextContent('R$ 45,00');

    fireEvent.click(registrar);
    expect(workflow.registrarProposta.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        invitationId: 'inv1',
        fornecedorId: 'forn1',
        itens: [
          expect.objectContaining({ lotId: 'l1', quantidade: 10, precoUnitario: 2.5 }),
          expect.objectContaining({ lotId: 'l2', quantidade: 2, precoUnitario: 10 }),
        ],
      }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('evento sem lotes pede o total direto', () => {
    estadoEvento.event = evento({ invitations: convites, lots: [] });
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getAllByText('Registrar proposta')[0]);
    fireEvent.change(screen.getByLabelText('Valor total da proposta'), { target: { value: '800' } });
    fireEvent.click(screen.getAllByText('Registrar proposta').pop()!);
    expect(workflow.registrarProposta.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ invitationId: 'inv1', itens: [], totalDireto: 800 }),
      expect.anything(),
    );
  });
});

describe('RFxDetails — resposta pelo portal do fornecedor', () => {
  const abrirAbaRespostas = () => fireEvent.mouseDown(screen.getByRole('tab', { name: /Respostas/ }), { button: 0 });

  it('mostra o questionario e as observacoes dentro da proposta', () => {
    estadoEvento.event = evento({
      type: 'rfq',
      status: 'evaluation',
      questions: [
        { id: 'q2', ordem: 2, type: 'multi_choice', pergunta: 'Cores?' },
        { id: 'q1', ordem: 1, type: 'date', pergunta: 'Primeira entrega?' },
        { id: 'q3', ordem: 3, type: 'number', pergunta: 'Capacidade mensal?' },
        { id: 'q4', ordem: 4, type: 'text', pergunta: 'Garantia?' },
      ],
      responses: [
        {
          ...respostas[0],
          respostas: { q1: '2027-03-01', q2: ['azul', 'preto'], q3: 5000 },
          observacoes: 'Frete incluso',
        },
        { ...respostas[1], respostas: {}, observacoes: null },
      ],
    });
    tela();
    abrirAbaRespostas();

    const termos = screen.getAllByRole('term').map((e) => e.textContent);
    expect(termos).toEqual(['Primeira entrega?', 'Cores?', 'Capacidade mensal?', 'Garantia?']);
    expect(screen.getAllByRole('definition').map((e) => e.textContent)).toEqual([
      '01/03/2027',
      'azul, preto',
      '5.000',
      'Sem resposta',
    ]);
    expect(screen.getByText('Frete incluso')).toBeInTheDocument();
  });

  it('lista quem recusou o convite, com o motivo', () => {
    estadoEvento.event = evento({
      type: 'rfq',
      invitations: [
        {
          id: 'inv9',
          fornecedor_id: 'forn9',
          status: 'declined',
          declined_at: '2026-12-02T10:00:00Z',
          declined_reason: 'Sem estoque',
          fornecedor: { razao_social: 'Fornecedor Gama' },
        },
      ],
    });
    tela();
    abrirAbaRespostas();
    expect(screen.getByText('Convites recusados')).toBeInTheDocument();
    expect(screen.getByText('Fornecedor Gama')).toBeInTheDocument();
    expect(screen.getByText('Sem estoque')).toBeInTheDocument();
  });

  const recusado = {
    id: 'inv9',
    fornecedor_id: 'forn9',
    status: 'declined',
    viewed_at: '2026-12-02T09:00:00Z',
    declined_at: '2026-12-02T10:00:00Z',
    declined_reason: 'Sem estoque',
    fornecedor: { razao_social: 'Fornecedor Gama' },
  };
  const aberto = (over: Record<string, unknown> = {}) =>
    evento({ type: 'rfq', closes_at: '2099-01-01T00:00:00Z', invitations: [recusado], ...over });

  it('reabrir convite recusado pede confirmacao e so entao chama a mutation', () => {
    estadoEvento.event = aberto();
    tela();
    abrirAbaRespostas();

    fireEvent.click(screen.getByText('Reabrir convite'));
    expect(screen.getByText('Reabrir o convite de Fornecedor Gama?')).toBeInTheDocument();
    expect(workflow.reabrirConvite.mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Confirmar reabertura'));
    expect(workflow.reabrirConvite.mutate).toHaveBeenCalledWith(
      { invitationId: 'inv9', viewedAt: '2026-12-02T09:00:00Z', razaoSocial: 'Fornecedor Gama' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('manter a recusa fecha o dialogo sem chamar a mutation', () => {
    estadoEvento.event = aberto();
    tela();
    abrirAbaRespostas();
    fireEvent.click(screen.getByText('Reabrir convite'));
    fireEvent.click(screen.getByText('Manter recusa'));
    expect(workflow.reabrirConvite.mutate).not.toHaveBeenCalled();
    expect(screen.queryByText('Reabrir o convite de Fornecedor Gama?')).toBeNull();
  });

  it.each([
    ['em avaliação', { status: 'evaluation' }],
    ['adjudicado', { status: 'awarded' }],
    ['cancelado', { status: 'cancelled' }],
    ['em rascunho', { status: 'draft' }],
    ['com prazo vencido', { closes_at: '2020-01-01T00:00:00Z' }],
    ['de leilão', { type: 'auction' }],
  ])('processo %s não oferece reabrir', (_caso, over) => {
    estadoEvento.event = aberto(over);
    tela();
    abrirAbaRespostas();
    expect(screen.getByText('Convites recusados')).toBeInTheDocument();
    expect(screen.queryByText('Reabrir convite')).toBeNull();
  });
});
