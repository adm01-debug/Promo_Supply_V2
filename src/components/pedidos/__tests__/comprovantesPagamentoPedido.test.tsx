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
  id: 'c1', parcela: 1, total_parcelas: 2, valor: 987.65, data_pagamento: '2026-12-15',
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

  it('financeiro e leitor veem o comprovante mas nao marcam envio (quem envia e o Compras)', async () => {
    h.papeis = ['finance', 'viewer'];
    h.linhas = [linha({})];
    montar();
    expect(await screen.findByText(/Parcela 1\/2/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar como enviado/ })).toBeNull();
  });
});
