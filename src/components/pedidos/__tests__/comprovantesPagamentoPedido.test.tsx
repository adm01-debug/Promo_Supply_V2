import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
vi.mock('@/lib/storageFiles', () => ({
  resolveStoredFileUrl: vi.fn(async (_b: string, caminho: string) => `https://assinada.test/${caminho}`),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

import { ComprovantesPagamentoPedido } from '../ComprovantesPagamentoPedido';

const linha = (o: Record<string, unknown>) => ({
  id: 'c1', parcela: 1, total_parcelas: 2, valor: 987.65, valor_solicitado: 987.65, data_pagamento: '2026-12-15',
  envio_status: 'pendente_envio', enviado_em: null, arquivo_caminho: 't1/finance/oc/ev.pdf', arquivo_erro: null, ...o,
});

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ComprovantesPagamentoPedido pedidoId="oc1" />
    </QueryClientProvider>,
  );

describe('RB-013 · comprovantes de pagamento na OC', () => {
  beforeEach(() => {
    h.papeis = ['buyer'];
    h.linhas = [];
    h.rpc.mockReset();
    h.rpc.mockResolvedValue({ data: { ja_enviado: false }, error: null });
  });

  it('sem pagamento confirmado mostra o estado vazio', async () => {
    montar();
    expect(await screen.findByText(/Nenhum pagamento confirmado/)).toBeInTheDocument();
  });

  it('comprador ve o comprovante, o aviso de enviar e marca como enviado uma vez', async () => {
    h.linhas = [linha({})];
    montar();
    expect(await screen.findByText(/Parcela 1\/2/)).toBeInTheDocument();
    expect(screen.getByText('Enviar ao fornecedor')).toBeInTheDocument();
    const ver = await screen.findByRole('link', { name: 'Ver comprovante' });
    expect(ver).toHaveAttribute('href', 'https://assinada.test/t1/finance/oc/ev.pdf');
    fireEvent.click(screen.getByRole('button', { name: /Marcar como enviado/ }));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(1));
    expect(h.rpc).toHaveBeenCalledWith('marcar_comprovante_enviado', { p_comprovante_id: 'c1' });
  });

  it('enviado nao oferece o botao; aguardando arquivo mostra o motivo e nao oferece envio', async () => {
    h.linhas = [
      linha({ id: 'c1', envio_status: 'enviado', enviado_em: '2026-12-16T13:00:00Z' }),
      linha({ id: 'c2', parcela: 2, envio_status: 'aguardando_arquivo', arquivo_caminho: null, arquivo_erro: 'sha256_diferente' }),
    ];
    montar();
    expect(await screen.findByText('Enviado ao fornecedor')).toBeInTheDocument();
    expect(screen.getByText('Aguardando o arquivo do Financeiro')).toBeInTheDocument();
    expect(screen.getByText(/sha256_diferente/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar como enviado/ })).toBeNull();
  });

  it('pagamento a menor aparece na parcela e no rodape', async () => {
    // O contrato de pagamento.efetuado carrega os dois valores e o proprio teste do Deno usa
    // 987.65 pago contra 1000 pedidos (supabase/functions/eventos-inbox/pagamentoEfetuado_test.ts:41-42).
    h.linhas = [linha({ valor: 987.65, valor_solicitado: 1000 })];
    montar();
    const aviso = await screen.findByTestId('comprovante-diferenca-c1');
    expect(aviso).toHaveTextContent('Pago R$ 12,35 a MENOS que os R$ 1.000,00 pedidos nesta parcela.');
    expect(screen.getByTestId('comprovantes-com-diferenca')).toHaveTextContent(
      '1 parcela foi paga em valor diferente do pedido nesta OC',
    );
  });

  it('pagamento a maior tambem aparece, e o rodape conta as parcelas divergentes', async () => {
    h.linhas = [
      linha({ id: 'c1', valor: 1100, valor_solicitado: 1000 }),
      linha({ id: 'c2', parcela: 2, valor: 900, valor_solicitado: 1000 }),
    ];
    montar();
    expect(await screen.findByTestId('comprovante-diferenca-c1')).toHaveTextContent(
      'Pago R$ 100,00 a MAIS que os R$ 1.000,00 pedidos nesta parcela.',
    );
    expect(screen.getByTestId('comprovante-diferenca-c2')).toHaveTextContent('a MENOS');
    expect(screen.getByTestId('comprovantes-com-diferenca')).toHaveTextContent(
      '2 parcelas foram pagas em valor diferente do pedido nesta OC',
    );
  });

  it('pago igual ao pedido nao polui a tela com aviso de diferenca', async () => {
    h.linhas = [linha({ valor: 1000, valor_solicitado: 1000 })];
    montar();
    expect(await screen.findByText(/Parcela 1\/2/)).toBeInTheDocument();
    expect(screen.queryByTestId('comprovante-diferenca-c1')).toBeNull();
    expect(screen.queryByTestId('comprovantes-com-diferenca')).toBeNull();
  });

  it('o aviso de diferenca aparece para quem nao envia (financeiro e leitor)', async () => {
    h.papeis = ['finance', 'viewer'];
    h.linhas = [linha({ valor: 500, valor_solicitado: 1000 })];
    montar();
    expect(await screen.findByTestId('comprovante-diferenca-c1')).toHaveTextContent('R$ 500,00 a MENOS');
    expect(screen.getByTestId('comprovantes-com-diferenca')).toBeInTheDocument();
  });

  it('financeiro e leitor veem o comprovante mas nao marcam envio (quem envia e o Compras)', async () => {
    h.papeis = ['finance', 'viewer'];
    h.linhas = [linha({})];
    montar();
    expect(await screen.findByText(/Parcela 1\/2/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar como enviado/ })).toBeNull();
  });
});
