/**
 * `sourcing_invitations` so sabia INSERT (criacao do evento, RFxCreate). Para tirar
 * um convidado adicionado por engano, antes so dava DELETE direto no banco.
 *
 * removerConvite so apaga quem ainda nao respondeu (`status in ('pending','viewed')`):
 * depois de 'submitted' o convite sustenta `sourcing_responses.invitation_id` (NOT NULL)
 * e remover quebraria o historico que a adjudicacao depende.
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

type Chamada = { table: string; op: 'delete'; filtros: Array<[string, unknown]> };

const chamadas: Chamada[] = [];
const estado = { deleteResultado: { data: [{ id: 'inv1' }] as unknown[] | null, error: null as unknown } };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      delete: () => {
        const registro: Chamada = { table, op: 'delete', filtros: [] };
        chamadas.push(registro);
        const c = {
          eq(col: string, val: unknown) {
            registro.filtros.push([col, val]);
            return c;
          },
          in(col: string, val: unknown) {
            registro.filtros.push([col, val]);
            return c;
          },
          select: () => ({ then: (ok: (v: unknown) => unknown) => Promise.resolve(estado.deleteResultado).then(ok) }),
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

beforeEach(() => {
  chamadas.length = 0;
  estado.deleteResultado = { data: [{ id: 'inv1' }], error: null };
  toast.success.mockClear();
  toast.error.mockClear();
});

describe('removerConvite', () => {
  it('apaga pelo id, no evento certo, so quem ainda nao respondeu', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await result.current.removerConvite.mutateAsync({ invitationId: 'inv1', razaoSocial: 'Acme' });
    });

    expect(chamadas[0]).toMatchObject({
      table: 'sourcing_invitations',
      filtros: [
        ['id', 'inv1'],
        ['event_id', 'e1'],
        ['status', ['pending', 'viewed']],
      ],
    });
    expect(toast.success).toHaveBeenCalledWith('Convite de Acme removido.');
  });

  it('convite ja respondido (0 linhas apagadas) nao finge sucesso', async () => {
    estado.deleteResultado = { data: [], error: null };
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await expect(
        result.current.removerConvite.mutateAsync({ invitationId: 'inv1', razaoSocial: 'Acme' }),
      ).rejects.toThrow(/já tem resposta/);
    });
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('sem eventId recusa antes de chamar o banco', async () => {
    const { result } = renderHook(() => useSourcingWorkflow(null), { wrapper });
    await act(async () => {
      await expect(
        result.current.removerConvite.mutateAsync({ invitationId: 'inv1', razaoSocial: 'Acme' }),
      ).rejects.toThrow('Evento não identificado');
    });
    expect(chamadas).toHaveLength(0);
  });
});
