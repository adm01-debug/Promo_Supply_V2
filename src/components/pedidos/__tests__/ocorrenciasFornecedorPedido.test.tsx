import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  papeis: [] as string[],
  linhas: [] as unknown[],
  rpc: vi.fn(),
  haNaoAprovadas: false,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ hasRole: (r: string[]) => r.some((x) => h.papeis.includes(x)) }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => h.rpc(...args),
    from: () => ({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: h.linhas, error: null }) }) }),
    }),
  },
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

vi.mock('@/hooks/useSituacaoDaCompra', () => ({ useSituacaoDaCompra: () => ({ data: { ha_pecas_nao_aprovadas: h.haNaoAprovadas } }) }));

import { OcorrenciasFornecedorPedido } from '../OcorrenciasFornecedorPedido';

const linha = (o: Record<string, unknown>) => ({
  id: 'oc1',
  ocorrencia_id: 'EST-55',
  motivo: 'Divergência no recebimento',
  quantidade_divergente: 12,
  champions_item_id: null,
  champions_pedido_id: null,
  singu_fornecedor_id: null,
  detalhes: {},
  aberta_em: '2026-12-16T10:00:00Z',
  resolvida_em: null,
  resolucao: null,
  ...o,
});

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OcorrenciasFornecedorPedido pedidoId="oc-1" />
    </QueryClientProvider>,
  );

describe('RN-34 · o que o Estoki apontou na ocorrencia', () => {
  beforeEach(() => {
    h.papeis = ['buyer'];
    h.linhas = [];
    h.haNaoAprovadas = false;
    h.rpc.mockReset();
    h.rpc.mockResolvedValue({ data: { repetido: false, ocorrencias_abertas: 0, parcelas_liberadas: 1 }, error: null });
  });

  it('sem ocorrencia mostra o estado vazio', async () => {
    montar();
    expect(await screen.findByText(/Nenhuma divergência registrada/)).toBeInTheDocument();
  });

  it('mostra o payload do Estoki alem do motivo, sem repetir o que ja esta na linha', async () => {
    h.linhas = [
      linha({
        detalhes: {
          ocorrencia_id: 'EST-55',
          motivo: 'Divergência no recebimento',
          quantidade_divergente: 12,
          nota_fiscal: '00123',
          quantidade_recebida: 1188,
          defeito: 'gravação fora do gabarito',
        },
      }),
    ];
    montar();
    const bloco = await screen.findByTestId('ocorrencia-detalhes-oc1');
    expect(bloco).toHaveTextContent('Nota fiscal: 00123');
    expect(bloco).toHaveTextContent('Quantidade recebida: 1.188');
    expect(bloco).toHaveTextContent('Defeito apontado: gravação fora do gabarito');
    // O motivo continua no titulo da linha, uma vez só.
    expect(within(bloco).queryByText(/Divergência no recebimento/)).toBeNull();
  });

  it('mostra o item divergente e o pedido no sistema de origem', async () => {
    h.linhas = [linha({ champions_item_id: 'ITEM-4242', champions_pedido_id: 'PED-9', singu_fornecedor_id: null })];
    montar();
    const refs = await screen.findByTestId('ocorrencia-referencias-oc1');
    expect(refs).toHaveTextContent('Item no Champions: ITEM-4242');
    expect(refs).toHaveTextContent('Pedido no Champions: PED-9');
    expect(refs).not.toHaveTextContent('Fornecedor no Singu');
  });

  it('payload vazio nao cria bloco vazio na tela', async () => {
    h.linhas = [linha({ detalhes: { ocorrencia_id: 'EST-55', motivo: 'Divergência no recebimento' } })];
    montar();
    expect(await screen.findByText('Divergência no recebimento')).toBeInTheDocument();
    expect(screen.queryByTestId('ocorrencia-detalhes-oc1')).toBeNull();
    expect(screen.queryByTestId('ocorrencia-referencias-oc1')).toBeNull();
  });

  it('quem nao encerra tambem ve o que foi apontado', async () => {
    h.papeis = ['viewer'];
    h.linhas = [linha({ champions_item_id: 'ITEM-1', detalhes: { lote: 'L-77' } })];
    montar();
    expect(await screen.findByTestId('ocorrencia-detalhes-oc1')).toHaveTextContent('Lote: L-77');
    expect(screen.getByTestId('ocorrencia-referencias-oc1')).toHaveTextContent('ITEM-1');
    expect(screen.queryByTestId('ocorrencia-encerrar')).toBeNull();
  });

  it('comprador encerra a ocorrencia aberta', async () => {
    h.linhas = [linha({ detalhes: { lote: 'L-77' } })];
    montar();
    fireEvent.change(await screen.findByTestId('ocorrencia-resolucao'), { target: { value: 'reposição enviada' } });
    expect(screen.getByTestId('ocorrencia-encerrar')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Fornecedor vai repor' }));
    fireEvent.click(screen.getByTestId('ocorrencia-encerrar'));
    // Encerrar invalida a situacao-da-compra, entao a tela rele a situacao (RPC `situacao_da_compra`)
    // depois do RPC de encerrar; filtra a chamada que importa.
    const encerrarRpc = () => h.rpc.mock.calls.find((c: unknown[]) => c[0] === 'fechar_ocorrencia_fornecedor');
    await waitFor(() => expect(encerrarRpc()).toBeTruthy());
    expect(encerrarRpc()?.[1]).toMatchObject({
      p_ocorrencia_id: 'oc1',
      p_resolucao: 'reposição enviada',
      p_desfecho: 'reposicao',
      p_valor_abatimento: null,
      p_ja_reprovadas: null,
    });
  });

  it('devolução pergunta se as peças já estavam reprovadas, quando há peça não aprovada', async () => {
    h.linhas = [linha({})];
    h.haNaoAprovadas = true;
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Peça devolvida' }));
    expect(screen.getByTestId('ocorrencia-encerrar')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Não, o defeito apareceu depois' }));
    fireEvent.click(screen.getByTestId('ocorrencia-encerrar'));
    const encerrarDevolucao = () => h.rpc.mock.calls.find((c: unknown[]) => c[0] === 'fechar_ocorrencia_fornecedor');
    await waitFor(() => expect(encerrarDevolucao()).toBeTruthy());
    expect(encerrarDevolucao()?.[1]).toMatchObject({ p_desfecho: 'devolucao', p_valor_abatimento: null, p_ja_reprovadas: false });
  });

  it('com tudo aprovado, devolução não pergunta nada', async () => {
    h.linhas = [linha({})];
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Peça devolvida' }));
    expect(screen.queryByText(/já tinham sido reprovadas/)).toBeNull();
    expect(screen.getByTestId('ocorrencia-encerrar')).toBeEnabled();
  });

  it('ocorrência reaberta mostra o desconto atual e avisa que o novo substitui', async () => {
    h.linhas = [linha({ valor_abatimento: 100 })];
    montar();
    expect(await screen.findByText(/Desconto atual: R\$\s100,00\. Se você digitar outro valor, ele substitui este/)).toBeInTheDocument();
  });

  it('Compras tira o desconto com motivo', async () => {
    h.linhas = [linha({ resolvida_em: '2026-12-20T10:00:00Z', desfecho: 'reposicao', valor_abatimento: 100 }), linha({ id: 'oc2', ocorrencia_id: 'EST-56' })];
    montar();
    expect(await screen.findByRole('button', { name: 'Tirar o desconto' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo para tirar o desconto'), { target: { value: 'Fornecedor repôs tudo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tirar o desconto' }));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('tirar_desconto_da_ocorrencia', { p_ocorrencia_id: 'oc1', p_motivo: 'Fornecedor repôs tudo' }));
  });

  it('o Financeiro encerra, mas não vê desconto', async () => {
    h.papeis = ['finance'];
    h.linhas = [linha({ resolvida_em: '2026-12-20T10:00:00Z', desfecho: 'abatimento', valor_abatimento: 100 }), linha({ id: 'oc2', ocorrencia_id: 'EST-56' })];
    montar();
    expect(await screen.findByRole('button', { name: 'Fornecedor vai repor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ficamos com desconto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tirar o desconto' })).toBeNull();
  });

  it('desconto só encerra com o valor informado', async () => {
    h.linhas = [linha({})];
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Ficamos com desconto' }));
    expect(screen.getByTestId('ocorrencia-encerrar')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Valor do desconto em reais'), { target: { value: '50.5' } });
    fireEvent.click(screen.getByTestId('ocorrencia-encerrar'));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(1));
    expect(h.rpc).toHaveBeenCalledWith('fechar_ocorrencia_fornecedor', expect.objectContaining({ p_desfecho: 'abatimento', p_valor_abatimento: 50.5 }));
  });

  it('ocorrência encerrada mostra o desfecho e o desconto', async () => {
    h.linhas = [linha({ resolvida_em: '2026-12-20T10:00:00Z', desfecho: 'abatimento', valor_abatimento: 50 })];
    montar();
    expect(await screen.findByText(/Ficamos com desconto · desconto de R\$\s50,00/)).toBeInTheDocument();
  });

  it('peça que só faltou não aceita desconto, e a tela diz por quê', async () => {
    h.linhas = [linha({ detalhes: { quantidade_em_falta: 10 } })];
    montar();
    expect(await screen.findByText(/peças que faltaram já não são pagas/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fornecedor vai repor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ficamos com desconto' })).toBeNull();
  });

  it('ocorrência que se resolveu sozinha ainda aceita desconto, e só isso', async () => {
    h.linhas = [linha({ resolvida_em: '2026-12-20T10:00:00Z', desfecho: 'reposicao', resolucao_automatica: true })];
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Ficamos com desconto' }));
    expect(screen.queryByRole('button', { name: 'Peça devolvida' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Valor do desconto em reais'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar desconto' }));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('fechar_ocorrencia_fornecedor', expect.objectContaining({ p_desfecho: 'abatimento', p_valor_abatimento: 50 })));
  });

  it('o Financeiro não troca por devolução uma ocorrência com desconto', async () => {
    h.papeis = ['finance'];
    h.linhas = [linha({ desconto_combinado: 50, valor_abatimento: 50 })];
    montar();
    expect(await screen.findByRole('button', { name: 'Fornecedor vai repor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Peça devolvida' })).toBeNull();
  });

  it('desconto que vale menos que o combinado diz os dois', async () => {
    h.linhas = [linha({ resolvida_em: '2026-12-20T10:00:00Z', desfecho: 'abatimento', desconto_combinado: 50, valor_abatimento: 30 })];
    montar();
    expect(await screen.findByText(/desconto de R\$\s30,00 · combinado R\$\s50,00, vale só nas peças pagas/)).toBeInTheDocument();
  });

  it('quantidade que o Estoque não sabe aparece como desconhecida, e não como zero', async () => {
    h.linhas = [linha({ quantidade_divergente: null })];
    montar();
    expect(await screen.findByText(/quantidade desconhecida/)).toBeInTheDocument();
  });
});
