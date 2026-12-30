/**
 * Quem recusa o convite pelo portal le "fale com o comprador". reabrirConvite limpa a
 * marca de recusa, so com o processo ainda recebendo respostas (relido do banco).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useSourcingWorkflow } from '../useSourcingWorkflow';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 'org1' }),
}));
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/feedbackToast', () => ({ toast }));
vi.mock('@/lib/realtime', () => ({
  abrirCanalPostgres: () => ({ on: () => ({ subscribe: () => ({}) }) }),
}));

type Resultado = { data: unknown; error: unknown };

const gravacoes: Array<{ table: string; valores: unknown; filtros: Array<[string, unknown]> }> = [];
const estado = {
  evento: { data: null, error: null } as Resultado,
  update: { data: null, error: null } as Resultado,
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve(estado.evento) }) }),
      update: (valores: unknown) => {
        const registro = { table, valores, filtros: [] as Array<[string, unknown]> };
        gravacoes.push(registro);
        const c = {
          eq(col: string, val: unknown) {
            registro.filtros.push([col, val]);
            return c;
          },
          select: () => Promise.resolve(estado.update),
        };
        return c;
      },
    }),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const aberto = { status: 'published', type: 'rfq', closes_at: '2099-01-01T00:00:00Z' };
const entrada = { invitationId: 'inv1', viewedAt: '2026-12-02T09:00:00Z', razaoSocial: 'Acme' };

const reabrir = async (input = entrada, eventId: string | null = 'e1') => {
  const { result } = renderHook(() => useSourcingWorkflow(eventId), { wrapper });
  let erro: Error | null = null;
  await act(async () => {
    await result.current.reabrirConvite.mutateAsync(input).catch((e: Error) => {
      erro = e;
    });
  });
  return erro as Error | null;
};

beforeEach(() => {
  gravacoes.length = 0;
  estado.evento = { data: aberto, error: null };
  estado.update = { data: [{ id: 'inv1' }], error: null };
  toast.success.mockClear();
  toast.error.mockClear();
});

describe('reabrirConvite', () => {
  it('limpa a recusa do convite recusado, no evento certo, e volta a visualizado', async () => {
    expect(await reabrir()).toBeNull();
    expect(gravacoes).toEqual([
      {
        table: 'sourcing_invitations',
        valores: { status: 'viewed', declined_at: null, declined_reason: null },
        filtros: [
          ['id', 'inv1'],
          ['event_id', 'e1'],
          ['status', 'declined'],
        ],
      },
    ]);
    expect(toast.success).toHaveBeenCalledWith('Convite de Acme reaberto.');
  });

  it('convite nunca visualizado volta a pendente', async () => {
    await reabrir({ ...entrada, viewedAt: null as unknown as string });
    expect(gravacoes[0].valores).toMatchObject({ status: 'pending' });
  });

  it.each([
    ['encerrado', { ...aberto, status: 'evaluation' }],
    ['com prazo vencido', { ...aberto, closes_at: '2020-01-01T00:00:00Z' }],
    ['que não veio do banco', null],
  ])('processo %s não grava nada', async (_caso, data) => {
    estado.evento = { data, error: null };
    expect((await reabrir())?.message).toMatch(/não está mais recebendo/);
    expect(gravacoes).toHaveLength(0);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('0 linhas gravadas (RLS ou outra sessão) não finge sucesso', async () => {
    estado.update = { data: [], error: null };
    expect((await reabrir())?.message).toMatch(/não foi reaberto/);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each(['evento', 'update'] as const)('erro do banco na etapa %s chega ao usuário', async (etapa) => {
    estado[etapa] = { data: null, error: new Error('sem rede') };
    await reabrir();
    expect(toast.error).toHaveBeenCalledWith('Erro: sem rede');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('sem eventId recusa antes de chamar o banco', async () => {
    expect((await reabrir(entrada, null))?.message).toBe('Evento não identificado');
    expect(gravacoes).toHaveLength(0);
  });
});
