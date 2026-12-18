/**
 * `sourcing_invitations` so sabia INSERT na criacao do evento (RFxCreate). Depois de
 * publicado nao dava para convidar mais ninguem pela tela - so UPDATE direto no banco.
 *
 * convidarFornecedor cobre esse INSERT avulso; UNIQUE (event_id, fornecedor_id) e'
 * quem garante que convidar duas vezes o mesmo fornecedor falha com erro claro.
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

type Chamada = { table: string; op: 'insert'; payload: unknown };

const chamadas: Chamada[] = [];
const estado = { insertResultado: { error: null as unknown } };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      insert: (payload: unknown) => {
        chamadas.push({ table, op: 'insert', payload });
        return Promise.resolve(estado.insertResultado);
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
  estado.insertResultado = { error: null };
  toast.success.mockClear();
  toast.error.mockClear();
});

describe('convidarFornecedor', () => {
  it('insere o convite com tenant, token e email informados', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await result.current.convidarFornecedor.mutateAsync({
        fornecedorId: 'f1',
        email: 'contato@acme.com',
        razaoSocial: 'Acme',
      });
    });

    expect(chamadas[0].table).toBe('sourcing_invitations');
    expect(chamadas[0].payload).toMatchObject({
      event_id: 'e1',
      tenant_id: 't1',
      fornecedor_id: 'f1',
      email_contato: 'contato@acme.com',
    });
    expect(toast.success).toHaveBeenCalledWith('Acme convidado!');
  });

  it('fornecedor ja convidado (UNIQUE event_id+fornecedor_id) reporta o erro, nao finge sucesso', async () => {
    estado.insertResultado = { error: { message: 'duplicate key value violates unique constraint' } };
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await expect(
        result.current.convidarFornecedor.mutateAsync({
          fornecedorId: 'f1',
          email: 'contato@acme.com',
          razaoSocial: 'Acme',
        }),
      ).rejects.toThrow(/unique constraint/);
    });
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('sem eventId recusa antes de chamar o banco', async () => {
    const { result } = renderHook(() => useSourcingWorkflow(null), { wrapper });
    await act(async () => {
      await expect(
        result.current.convidarFornecedor.mutateAsync({
          fornecedorId: 'f1',
          email: 'contato@acme.com',
          razaoSocial: 'Acme',
        }),
      ).rejects.toThrow('Evento não identificado');
    });
    expect(chamadas).toHaveLength(0);
  });
});
