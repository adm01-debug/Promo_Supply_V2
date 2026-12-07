/**
 * CRUD-02: nada gravava `sourcing_responses` (so SELECT), entao o RFx nunca tinha
 * proposta para adjudicar. Contrato lido da documentacao gerada das tabelas
 * sourcing_responses e sourcing_response_items (branch `contexto`):
 * UNIQUE (event_id, fornecedor_id), invitation_id NOT NULL, UNIQUE (response_id, lot_id).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { calcularTotalProposta, useSourcingWorkflow } from '../useSourcingWorkflow';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 'org1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/realtime', () => ({
  abrirCanalPostgres: () => ({ on: () => ({ subscribe: () => ({}) }) }),
}));

type Chamada = {
  table: string;
  op: 'select' | 'insert' | 'update' | 'delete';
  payload?: unknown;
  filtros: Array<[string, unknown]>;
};

const chamadas: Chamada[] = [];
const estado = {
  existentes: [] as Array<{ id: string }>,
  insertResposta: { data: { id: 'r1' } as unknown, error: null as unknown },
  insertItens: { error: null as unknown },
  updateConvite: { error: null as unknown },
};

function chain(registro: Chamada, resolver: () => Promise<unknown>) {
  const c = {
    eq(col: string, val: unknown) {
      registro.filtros.push([col, val]);
      return c;
    },
    limit: () => c,
    select: () => c,
    single: () => resolver(),
    then: (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => resolver().then(ok, err),
  };
  return c;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const nova = (op: Chamada['op'], payload?: unknown) => {
        const r: Chamada = { table, op, payload, filtros: [] };
        chamadas.push(r);
        return r;
      };
      return {
        select: () => chain(nova('select'), async () => ({ data: estado.existentes, error: null })),
        insert: (payload: unknown) =>
          chain(nova('insert', payload), async () =>
            table === 'sourcing_responses' ? estado.insertResposta : estado.insertItens,
          ),
        update: (payload: unknown) =>
          chain(nova('update', payload), async () => estado.updateConvite),
        delete: () => chain(nova('delete'), async () => ({ error: null })),
      };
    },
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const de = (table: string, op: Chamada['op']) =>
  chamadas.filter((c) => c.table === table && c.op === op);

const input = {
  invitationId: 'inv1',
  fornecedorId: 'f1',
  itens: [
    { lotId: 'l1', quantidade: 10, precoUnitario: 2.5, prazoDias: 7 },
    { lotId: 'l2', quantidade: 3, precoUnitario: 10 },
  ],
  observacoes: '  frete incluso ',
};

beforeEach(() => {
  chamadas.length = 0;
  estado.existentes = [];
  estado.insertResposta = { data: { id: 'r1' }, error: null };
  estado.insertItens = { error: null };
  estado.updateConvite = { error: null };
});

describe('calcularTotalProposta', () => {
  it('soma preco unitario x quantidade e arredonda a 2 casas', () => {
    expect(calcularTotalProposta(input.itens)).toBe(55);
    expect(calcularTotalProposta([{ lotId: 'a', quantidade: 3, precoUnitario: 0.1 }])).toBe(0.3);
  });
  it('sem lotes usa o total direto; sem nada, zero', () => {
    expect(calcularTotalProposta([], 99.995)).toBe(100);
    expect(calcularTotalProposta([])).toBe(0);
  });
});

describe('registrarProposta', () => {
  it('grava resposta, itens e marca o convite como submitted', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await result.current.registrarProposta.mutateAsync(input);
    });

    expect(de('sourcing_responses', 'insert')[0].payload).toMatchObject({
      event_id: 'e1',
      invitation_id: 'inv1',
      fornecedor_id: 'f1',
      total_preco: 55,
      observacoes: 'frete incluso',
      tenant_id: expect.any(String),
    });
    expect(de('sourcing_response_items', 'insert')[0].payload).toEqual([
      expect.objectContaining({
        response_id: 'r1',
        lot_id: 'l1',
        preco_unitario: 2.5,
        preco_total: 25,
        prazo_dias: 7,
      }),
      expect.objectContaining({
        response_id: 'r1',
        lot_id: 'l2',
        preco_unitario: 10,
        preco_total: 30,
        prazo_dias: null,
      }),
    ]);
    expect(de('sourcing_invitations', 'update')[0]).toMatchObject({
      payload: { status: 'submitted' },
      filtros: [['id', 'inv1']],
    });
  });

  it('evento sem lotes grava so o cabecalho com o total direto', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await result.current.registrarProposta.mutateAsync({
        invitationId: 'inv1',
        fornecedorId: 'f1',
        itens: [],
        totalDireto: 800,
      });
    });
    expect(de('sourcing_responses', 'insert')[0].payload).toMatchObject({ total_preco: 800 });
    expect(de('sourcing_response_items', 'insert')).toHaveLength(0);
  });

  it('recusa segunda proposta do mesmo fornecedor sem gravar nada', async () => {
    estado.existentes = [{ id: 'r0' }];
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await expect(result.current.registrarProposta.mutateAsync(input)).rejects.toThrow(
        /já tem proposta/,
      );
    });
    expect(de('sourcing_responses', 'insert')).toHaveLength(0);
  });

  it('recusa total zero', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await expect(
        result.current.registrarProposta.mutateAsync({ ...input, itens: [] }),
      ).rejects.toThrow(/maior que zero/);
    });
    expect(chamadas.filter((c) => c.op === 'insert')).toHaveLength(0);
  });

  it('se os itens falham desfaz o cabecalho para nao deixar proposta fantasma', async () => {
    estado.insertItens = { error: { message: 'fk violada' } };
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper });
    await act(async () => {
      await expect(result.current.registrarProposta.mutateAsync(input)).rejects.toBeTruthy();
    });
    expect(de('sourcing_responses', 'delete')[0].filtros).toEqual([['id', 'r1']]);
    expect(de('sourcing_invitations', 'update')).toHaveLength(0);
  });
});
