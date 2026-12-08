import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { useSolicitarPagamento } from '../useSolicitarPagamento';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('RB-008 · useSolicitarPagamento', () => {
  beforeEach(() => {
    h.rpc.mockReset();
    Object.values(h.toast).forEach((f) => f.mockReset());
  });

  it('pede o pagamento com todas as parcelas e gatilhos numa chamada so', async () => {
    h.rpc.mockResolvedValue({
      data: { evento_id: 'ev1', ja_solicitado: false, parcelas: [{ parcela: 1 }, { parcela: 2 }] },
      error: null,
    });
    const { result } = renderHook(() => useSolicitarPagamento(), { wrapper });

    let resposta: unknown;
    await act(async () => {
      resposta = await result.current.solicitar({
        pedidoId: 'ped1',
        parcelas: [
          { percentual: 50, gatilho: 'entrada', vencimento: '2026-12-10' },
          { percentual: 50, gatilho: 'triagem_aprovada' },
        ],
        prioridade: 'urgente',
        costCenterId: 'cc1',
        bancoPagador: '  Inter ',
        formaPagamento: 'pix',
      });
    });

    expect(h.rpc).toHaveBeenCalledTimes(1);
    expect(h.rpc).toHaveBeenCalledWith('solicitar_pagamento_pedido', {
      p_pedido_id: 'ped1',
      p_parcelas: [
        { percentual: 50, gatilho: 'entrada', vencimento: '2026-12-10' },
        { percentual: 50, gatilho: 'triagem_aprovada' },
      ],
      p_prioridade: 'urgente',
      p_cost_center_id: 'cc1',
      p_banco_pagador: 'Inter',
      p_forma_pagamento: 'pix',
    });
    expect(resposta).toMatchObject({ evento_id: 'ev1' });
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringContaining('2 parcela'));
  });

  it('parcelas invalidas nao chegam ao banco', async () => {
    const { result } = renderHook(() => useSolicitarPagamento(), { wrapper });
    let resposta: unknown;
    await act(async () => {
      resposta = await result.current.solicitar({
        pedidoId: 'ped1',
        parcelas: [{ percentual: 60, gatilho: 'entrada' }, { percentual: 40, gatilho: 'triagem_aprovada' }],
        prioridade: 'diaria',
      });
    });
    expect(resposta).toBeNull();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('sinal vai até 50%'));
  });

  it('pedido repetido avisa que nada foi duplicado', async () => {
    h.rpc.mockResolvedValue({ data: { evento_id: 'ev1', ja_solicitado: true, parcelas: [] }, error: null });
    const { result } = renderHook(() => useSolicitarPagamento(), { wrapper });
    await act(async () => {
      await result.current.solicitar({ pedidoId: 'ped1', parcelas: [{ percentual: 100, gatilho: 'entrada' }], prioridade: 'diaria' });
    });
    expect(h.toast.info).toHaveBeenCalledWith(expect.stringContaining('Nada foi duplicado'));
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('erro do banco aparece e nao vira sucesso', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'Só Compras (comprador, coordenador ou admin) pede pagamento ao Financeiro.' } });
    const { result } = renderHook(() => useSolicitarPagamento(), { wrapper });
    let resposta: unknown;
    await act(async () => {
      resposta = await result.current.solicitar({ pedidoId: 'ped1', parcelas: [{ percentual: 100, gatilho: 'entrada' }], prioridade: 'diaria' });
    });
    expect(resposta).toBeNull();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Só Compras'));
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
