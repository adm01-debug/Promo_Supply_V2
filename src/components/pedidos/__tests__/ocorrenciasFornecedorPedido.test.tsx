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
    fireEvent.click(await screen.findByRole('button', { name: 'Fornecedor vai repor' }));
    await waitFor(() => expect(screen.getByTestId('ocorrencia-encerrar')).toBeEnabled());
    fireEvent.click(screen.getByTestId('ocorrencia-encerrar'));
    // Encerrar invalida a situacao-da-compra, entao a tela rele a situacao (RPC `situacao_da_compra`)
    // depois do RPC de encerrar; filtra a chamada que importa.
    const encerrarRpc = () => h.rpc.mock.calls.find((c: unknown[]) => c[0] === 'fechar_ocorrencia_fornecedor');
    await waitFor(() => expect(encerrarRpc()).toBeTruthy());
    expect(encerrarRpc()?.[1]).toMatchObject({
      p_ocorrencia_id: 'oc1',
      p_resolucao: 'reposição enviada',
      p_desfecho: 'reposicao',
    });
  });
});
