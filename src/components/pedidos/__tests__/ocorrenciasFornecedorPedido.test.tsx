import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  papeis: [] as string[],
  linhas: [] as unknown[],
  rpc: vi.fn(),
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
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(1));
    expect(h.rpc).toHaveBeenCalledWith('fechar_ocorrencia_fornecedor', {
      p_ocorrencia_id: 'oc1',
      p_resolucao: 'reposição enviada',
      p_desfecho: 'reposicao',
      p_valor_abatimento: null,
    });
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
});
