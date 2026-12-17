import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// `sourcing_event_questions` tinha RLS de escrita e nenhuma tela: o questionario
// tecnico do RFx so nascia por SQL direto no banco. Estes testes medem a aba nova.
const criar = vi.fn();
const atualizar = vi.fn();
const remover = vi.fn();
const estado = { perguntas: [] as unknown[], carregando: false, erro: null as Error | null };

vi.mock('@/hooks/useQuestionarioRFx', () => ({
  useQuestionarioRFx: () => ({
    perguntas: estado.perguntas,
    carregando: estado.carregando,
    erro: estado.erro,
    criar: { mutateAsync: criar, isPending: false },
    atualizar: { mutateAsync: atualizar, isPending: false },
    remover: { mutateAsync: remover, isPending: false },
  }),
}));
const toastErro = vi.fn();
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: (...a: unknown[]) => toastErro(...a), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { QuestionarioRFxTab } from '../QuestionarioRFxTab';

const PERGUNTA = {
  id: 'q1', event_id: 'evt-1', ordem: 1, type: 'single_choice',
  pergunta: 'Qual o prazo de entrega?', ajuda: 'em dias corridos',
  obrigatoria: true, peso: 7.5, opcoes: ['ate 10', 'acima de 10'],
  created_at: '2026-12-17T00:00:00Z',
};

const renderizar = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <QuestionarioRFxTab eventId="evt-1" />
    </QueryClientProvider>,
  );
};

describe('QuestionarioRFxTab', () => {
  beforeEach(() => {
    criar.mockReset().mockResolvedValue(undefined);
    atualizar.mockReset().mockResolvedValue(undefined);
    remover.mockReset().mockResolvedValue(undefined);
    toastErro.mockReset();
    estado.perguntas = [];
    estado.carregando = false;
    estado.erro = null;
  });

  it('RFx sem pergunta diz isso, em vez de aba em branco', () => {
    renderizar();
    expect(screen.getByTestId('questionario-vazio')).toBeTruthy();
    expect(screen.getByTestId('questionario-resumo').textContent).toBe('Nenhuma pergunta cadastrada');
  });

  it('lista a pergunta com tipo, obrigatoriedade, peso e numero de opcoes', () => {
    estado.perguntas = [PERGUNTA];
    renderizar();
    expect(screen.getByText('Qual o prazo de entrega?')).toBeTruthy();
    expect(screen.getByText('em dias corridos')).toBeTruthy();
    expect(screen.getByText('Escolha única')).toBeTruthy();
    expect(screen.getByText('Obrigatória')).toBeTruthy();
    expect(screen.getByText('Peso 7.5')).toBeTruthy();
    expect(screen.getByText('2 opções')).toBeTruthy();
    expect(screen.getByTestId('questionario-resumo').textContent).toBe('1 pergunta · 1 obrigatória · peso total 7.5');
  });

  it('falha de leitura nao vira "nenhuma pergunta"', () => {
    estado.erro = new Error('permission denied');
    renderizar();
    expect(screen.getByTestId('questionario-erro')).toBeTruthy();
    expect(screen.queryByTestId('questionario-vazio')).toBeNull();
  });

  it('grava uma pergunta nova com o que foi digitado', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('nova-pergunta'));
    fireEvent.change(await screen.findByLabelText('Pergunta'), { target: { value: 'Tem certificação ISO?' } });
    fireEvent.change(screen.getByLabelText('Peso na pontuação'), { target: { value: '12.5' } });
    fireEvent.click(screen.getByTestId('salvar-pergunta'));

    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1));
    expect(criar.mock.calls[0][0]).toMatchObject({
      pergunta: 'Tem certificação ISO?',
      type: 'text',
      peso: 12.5,
      obrigatoria: true,
    });
  });

  it('pergunta invalida nao chega ao banco: avisa e nao grava', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('nova-pergunta'));
    fireEvent.change(await screen.findByLabelText('Pergunta'), { target: { value: 'ab' } });
    fireEvent.click(screen.getByTestId('salvar-pergunta'));

    await waitFor(() => expect(toastErro).toHaveBeenCalled());
    expect(String(toastErro.mock.calls[0][0])).toMatch(/mínimo 3/);
    expect(criar).not.toHaveBeenCalled();
  });

  it('editar abre o formulario ja preenchido e grava por update', async () => {
    estado.perguntas = [PERGUNTA];
    renderizar();
    fireEvent.click(screen.getByLabelText('Editar pergunta 1'));

    const campo = await screen.findByLabelText('Pergunta');
    expect((campo as HTMLTextAreaElement).value).toBe('Qual o prazo de entrega?');
    // Tipo de escolha abre o campo de opcoes, ja com as duas do banco.
    expect((screen.getByLabelText('Opções (uma por linha)') as HTMLTextAreaElement).value).toBe('ate 10\nacima de 10');

    fireEvent.change(campo, { target: { value: 'Qual o prazo de entrega em dias?' } });
    fireEvent.click(screen.getByTestId('salvar-pergunta'));

    await waitFor(() => expect(atualizar).toHaveBeenCalledTimes(1));
    expect(atualizar.mock.calls[0][0]).toMatchObject({ id: 'q1' });
    expect(criar).not.toHaveBeenCalled();
  });

  it('remover pede confirmacao antes de apagar', async () => {
    estado.perguntas = [PERGUNTA];
    renderizar();
    fireEvent.click(screen.getByLabelText('Remover pergunta 1'));

    expect(await screen.findByText('Remover esta pergunta do questionário?')).toBeTruthy();
    expect(remover).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(remover).toHaveBeenCalledWith('q1'));
  });

  it('tipo sem opcoes nao mostra o campo de opcoes', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('nova-pergunta'));
    await screen.findByLabelText('Pergunta');
    expect(screen.queryByLabelText('Opções (uma por linha)')).toBeNull();
  });
});
