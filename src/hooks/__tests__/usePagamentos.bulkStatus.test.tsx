import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePagamentos } from '../usePagamentos';

// Etapa QA 076/077 (UI-01): bulkUpdateStatus gravava o status sem validar a
// maquina de estados. RB-008: aprovar/agendar/pagar e do Finance; o Supply so
// mexe em status que nao sao de pagamento.

const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'org1' }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) },
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/hooks/useRealtimeSubscription', () => ({
  useRealtimeSubscription: () => undefined,
}));

const pagamentos = [
  { id: 'p1', numero: 'PAG-1', status: 'pendente', valor: 100, valor_pago: 0, organization_id: 'org1', tenant_id: 'org1' },
  { id: 'p2', numero: 'PAG-2', status: 'aprovado', valor: 200, valor_pago: 0, organization_id: 'org1', tenant_id: 'org1' },
];

const updatesAplicados: Array<{ updates: Record<string, unknown>; ids: string[] }> = [];

function cadeiaDeLeitura() {
  const resultado = Promise.resolve({ data: pagamentos, error: null, count: pagamentos.length });
  const eq = vi.fn(() => resultado);
  const order = vi.fn(() => ({ eq }));
  return { order, eq };
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => cadeiaDeLeitura(),
      update: (updates: Record<string, unknown>) => ({
        in: (_col: string, ids: string[]) => {
          updatesAplicados.push({ updates, ids });
          // O hook confere as linhas realmente gravadas (RLS pode devolver 0
          // linhas sem erro), entao o mock devolve uma linha por id enviado.
          const gravadas = Promise.resolve({ data: ids.map((id) => ({ id })), error: null }) as unknown as Record<string, unknown>;
          gravadas.select = () => gravadas;
          return gravadas;
        },
      }),
    }),
  },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('usePagamentos · bulkUpdateStatus (UI-01)', () => {
  beforeEach(() => {
    toastError.mockClear();
    toastSuccess.mockClear();
    updatesAplicados.length = 0;
  });

  // RB-008: aprovar, agendar e pagar sairam do Supply. O lote e recusado
  // antes de tocar o banco (a trava a0_guard_pagamento_supply_so_pede tambem recusa).
  it.each(['aprovado', 'agendado', 'pago', 'parcial'])('recusa levar o lote para %s e nao grava nada', async (status) => {
    const { result } = renderHook(() => usePagamentos(), { wrapper });
    await waitFor(() => expect(result.current.pagamentos).toHaveLength(2));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.bulkUpdateStatus(['p1', 'p2'], status);
    });

    expect(ok).toBe(false);
    expect(updatesAplicados).toHaveLength(0);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('O Supply só pede o pagamento'));
  });

  it('o hook nao expoe mais aprovar nem marcar pago', async () => {
    const { result } = renderHook(() => usePagamentos(), { wrapper });
    await waitFor(() => expect(result.current.pagamentos).toHaveLength(2));
    expect(result.current).not.toHaveProperty('markAsPaid');
    expect(result.current).not.toHaveProperty('approvePagamento');
  });

  it('cancelar continua com o Supply e respeita a maquina de estados', async () => {
    const { result } = renderHook(() => usePagamentos(), { wrapper });
    await waitFor(() => expect(result.current.pagamentos).toHaveLength(2));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.bulkUpdateStatus(['p1'], 'cancelado');
    });

    expect(ok).toBe(true);
    expect(updatesAplicados).toEqual([{ updates: { status: 'cancelado' }, ids: ['p1'] }]);
  });
});