/**
 * J11-11 / J11-28 / J11-12: antes deste hook nao existia NENHUMA escrita de
 * `sourcing_events.status` depois do insert de criacao, `sourcing_awards` nao era
 * referenciada por arquivo nenhum do app e a sala de leilao lia `licitacao_lances`
 * (FK para `licitacoes`) com um id de `sourcing_events`.
 *
 * Os testes travam o contrato com o banco real (colunas NOT NULL e CHECKs lidos em
 * docs/contexto/supabase/tables/public/{sourcing_events,sourcing_awards,auction_bids}.md).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import {
  podeTransicionar,
  useAuctionBids,
  useSourcingWorkflow,
} from '../useSourcingWorkflow';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 'org1' }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/realtime', () => ({
  abrirCanalPostgres: () => ({ on: () => ({ subscribe: () => ({}) }) }),
}));

type Chamada = {
  table: string;
  op: 'select' | 'insert' | 'update';
  payload?: Record<string, unknown>;
  colunas?: string;
  filtros: Array<[string, unknown]>;
  ordem?: Array<[string, unknown]>;
};

const chamadas: Chamada[] = [];
const estado = {
  awardsExistentes: [] as Array<{ id: string }>,
  updateEvento: { data: { id: 'e1', status: 'in_progress' } as unknown, error: null as unknown },
  insertAward: { data: { id: 'aw1' } as unknown, error: null as unknown },
  selectBids: { data: [] as unknown[] | null, error: null as unknown },
};

function criarChain(registro: Chamada, resolver: () => Promise<unknown>) {
  const chain = {
    eq(col: string, val: unknown) {
      registro.filtros.push([col, val]);
      return chain;
    },
    in(col: string, val: unknown) {
      registro.filtros.push([col, val]);
      return chain;
    },
    is(col: string, val: unknown) {
      registro.filtros.push([col, val]);
      return chain;
    },
    order(col: string, opts: unknown) {
      (registro.ordem ??= []).push([col, opts]);
      return chain;
    },
    limit() {
      return chain;
    },
    select(colunas?: string) {
      registro.colunas = colunas;
      return chain;
    },
    maybeSingle: () => resolver(),
    single: () => resolver(),
    then: (onOk: (v: unknown) => unknown, onErr?: (e: unknown) => unknown) =>
      resolver().then(onOk, onErr),
  };
  return chain;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    removeChannel: vi.fn(),
    from: (table: string) => ({
      select: (colunas?: string) => {
        const registro: Chamada = { table, op: 'select', colunas, filtros: [] };
        chamadas.push(registro);
        return criarChain(registro, async () => {
          if (table === 'sourcing_awards') {
            return { data: estado.awardsExistentes, error: null };
          }
          if (table === 'auction_bids') return estado.selectBids;
          return { data: [], error: null };
        });
      },
      insert: (payload: Record<string, unknown>) => {
        const registro: Chamada = { table, op: 'insert', payload, filtros: [] };
        chamadas.push(registro);
        return criarChain(registro, async () => estado.insertAward);
      },
      update: (payload: Record<string, unknown>) => {
        const registro: Chamada = { table, op: 'update', payload, filtros: [] };
        chamadas.push(registro);
        return criarChain(registro, async () => estado.updateEvento);
      },
    }),
  },
}));

const wrapperComClient = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const updatesDe = (table: string) => chamadas.filter((c) => c.table === table && c.op === 'update');
const insertsDe = (table: string) => chamadas.filter((c) => c.table === table && c.op === 'insert');

beforeEach(() => {
  chamadas.length = 0;
  estado.awardsExistentes = [];
  estado.updateEvento = { data: { id: 'e1', status: 'in_progress' }, error: null };
  estado.insertAward = { data: { id: 'aw1' }, error: null };
  estado.selectBids = { data: [], error: null };
});

describe('podeTransicionar (J11-11)', () => {
  it('aceita o caminho published -> in_progress -> evaluation -> awarded', () => {
    expect(podeTransicionar('published', 'in_progress')).toBe(true);
    expect(podeTransicionar('in_progress', 'evaluation')).toBe(true);
    expect(podeTransicionar('evaluation', 'awarded')).toBe(true);
  });

  it('aceita cancelamento enquanto o evento esta aberto e recusa em estado terminal', () => {
    expect(podeTransicionar('published', 'cancelled')).toBe(true);
    expect(podeTransicionar('in_progress', 'cancelled')).toBe(true);
    expect(podeTransicionar('awarded', 'cancelled')).toBe(false);
    expect(podeTransicionar('cancelled', 'in_progress')).toBe(false);
  });

  it('recusa pular etapa (published -> awarded)', () => {
    expect(podeTransicionar('published', 'awarded')).toBe(false);
  });
});

describe('useSourcingWorkflow.alterarStatus (J11-11/J11-28)', () => {
  it('grava o novo status em sourcing_events travando o status de origem', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await result.current.alterarStatus.mutateAsync({ de: 'published', para: 'in_progress' });

    await waitFor(() => expect(updatesDe('sourcing_events')).toHaveLength(1));
    const update = updatesDe('sourcing_events')[0];
    expect(update.payload?.status).toBe('in_progress');
    expect(update.filtros).toEqual(
      expect.arrayContaining([
        ['id', 'e1'],
        ['status', 'published'],
      ]),
    );
  });

  it('recusa transicao invalida sem tocar no banco', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await expect(
      result.current.alterarStatus.mutateAsync({ de: 'awarded', para: 'in_progress' }),
    ).rejects.toThrow(/não é permitida/);
    expect(chamadas).toHaveLength(0);
  });

  it('avisa em vez de mentir sucesso quando nenhuma linha casa o status de origem', async () => {
    estado.updateEvento = { data: null, error: null };
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await expect(
      result.current.alterarStatus.mutateAsync({ de: 'published', para: 'evaluation' }),
    ).rejects.toThrow(/mudou em outra sessão/);
  });
});

describe('useSourcingWorkflow.adjudicar (J11-11)', () => {
  const entrada = {
    responseId: 'resp1',
    fornecedorId: 'forn1',
    valor: 900,
    justificativa: '  melhor preco e prazo  ',
    savingEstimado: 100,
  };

  it('grava sourcing_awards com todas as colunas NOT NULL e so depois muda o status', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await result.current.adjudicar.mutateAsync(entrada);

    await waitFor(() => expect(insertsDe('sourcing_awards')).toHaveLength(1));
    const award = insertsDe('sourcing_awards')[0].payload!;
    expect(award.event_id).toBe('e1');
    expect(award.winner_response_id).toBe('resp1');
    expect(award.fornecedor_id).toBe('forn1');
    expect(award.valor_adjudicado).toBe(900);
    expect(award.justificativa).toBe('melhor preco e prazo');
    expect(award.saving_estimado).toBe(100);
    expect(award.tenant_id).toBe('t1');
    expect(award.approved_by).toBe('u1');

    const update = updatesDe('sourcing_events')[0];
    expect(update.payload?.status).toBe('awarded');
    // O insert do award tem de vir antes da troca de status.
    expect(chamadas.indexOf(insertsDe('sourcing_awards')[0])).toBeLessThan(
      chamadas.indexOf(update),
    );
  });

  it('nao grava nada sem justificativa (coluna NOT NULL)', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await expect(
      result.current.adjudicar.mutateAsync({ ...entrada, justificativa: '   ' }),
    ).rejects.toThrow(/Justificativa/);
    expect(insertsDe('sourcing_awards')).toHaveLength(0);
    expect(updatesDe('sourcing_events')).toHaveLength(0);
  });

  it('recusa valor zero (CHECK valor_adjudicado > 0)', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await expect(result.current.adjudicar.mutateAsync({ ...entrada, valor: 0 })).rejects.toThrow(
      /maior que zero/,
    );
    expect(insertsDe('sourcing_awards')).toHaveLength(0);
  });

  it('manda saving_estimado nulo quando a oferta passou do budget (CHECK >= 0)', async () => {
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await result.current.adjudicar.mutateAsync({ ...entrada, savingEstimado: -250 });

    await waitFor(() => expect(insertsDe('sourcing_awards')).toHaveLength(1));
    expect(insertsDe('sourcing_awards')[0].payload?.saving_estimado).toBeNull();
  });

  it('recusa segunda adjudicacao do mesmo evento (sem UNIQUE no banco)', async () => {
    estado.awardsExistentes = [{ id: 'aw-antigo' }];
    const { result } = renderHook(() => useSourcingWorkflow('e1'), { wrapper: wrapperComClient() });

    await expect(result.current.adjudicar.mutateAsync(entrada)).rejects.toThrow(
      /já possui adjudicação/,
    );
    expect(insertsDe('sourcing_awards')).toHaveLength(0);
    expect(updatesDe('sourcing_events')).toHaveLength(0);
  });
});

describe('useAuctionBids (J11-12)', () => {
  it('le auction_bids por event_id, nunca licitacao_lances/licitacao_id', async () => {
    estado.selectBids = {
      data: [{ id: 'b1', event_id: 'e1', amount: 10, bid_time: '2026-12-01T10:00:00Z' }],
      error: null,
    };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await waitFor(() => expect(result.current.bids).toHaveLength(1));

    const leitura = chamadas.find((c) => c.op === 'select' && c.table === 'auction_bids');
    expect(leitura).toBeDefined();
    expect(chamadas.some((c) => c.table === 'licitacao_lances')).toBe(false);
    expect(leitura!.filtros).toEqual(
      expect.arrayContaining([
        ['event_id', 'e1'],
        ['status', ['valid', 'winning']],
      ]),
    );
    expect(leitura!.ordem).toEqual([['bid_time', { ascending: false }]]);
  });

  it('entrega erro de leitura em vez de lista vazia silenciosa', async () => {
    estado.selectBids = { data: null, error: new Error('permission denied for table auction_bids') };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.bids).toHaveLength(0);
    expect(result.current.error?.message).toMatch(/permission denied/);
  });
});

describe('useAuctionBids.registrarLance (CRUD-03)', () => {
  const lance = { invitationId: 'inv1', fornecedorId: 'forn1', amount: 7500 };

  it('grava em auction_bids com as colunas NOT NULL (invitation_id, tenant_id) quando menor que o melhor lance', async () => {
    estado.selectBids = { data: [{ amount: 8000 }], error: null };
    estado.insertAward = { data: { id: 'bid1' }, error: null };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await result.current.registrarLance.mutateAsync({ ...lance, lotId: 'lot1' });

    const insert = insertsDe('auction_bids')[0].payload!;
    expect(insert).toMatchObject({
      event_id: 'e1',
      invitation_id: 'inv1',
      fornecedor_id: 'forn1',
      lot_id: 'lot1',
      amount: 7500,
      status: 'valid',
      tenant_id: 't1',
    });
  });

  it('aceita o primeiro lance (sem lance anterior) e grava lot_id nulo', async () => {
    estado.selectBids = { data: [], error: null };
    estado.insertAward = { data: { id: 'bid1' }, error: null };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await result.current.registrarLance.mutateAsync(lance);

    expect(insertsDe('auction_bids')[0].payload?.lot_id).toBeNull();
  });

  it('recusa lance igual ou maior que o melhor lance sem gravar', async () => {
    estado.selectBids = { data: [{ amount: 8000 }], error: null };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await expect(
      result.current.registrarLance.mutateAsync({ ...lance, amount: 8000 }),
    ).rejects.toThrow(/menor que o melhor lance/);
    await expect(
      result.current.registrarLance.mutateAsync({ ...lance, amount: 9000 }),
    ).rejects.toThrow(/menor que o melhor lance/);
    expect(insertsDe('auction_bids')).toHaveLength(0);
  });

  it('recusa valor zero, negativo ou NaN sem tocar no banco', async () => {
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });
    const antes = chamadas.length;

    for (const amount of [0, -5, Number.NaN]) {
      await expect(result.current.registrarLance.mutateAsync({ ...lance, amount })).rejects.toThrow(
        /maior que zero/,
      );
    }
    expect(insertsDe('auction_bids')).toHaveLength(0);
    expect(chamadas.slice(antes).some((c) => c.op === 'select' && c.filtros.some(([c2]) => c2 === 'amount'))).toBe(false);
  });

  it('propaga erro do banco (RLS) em vez de fingir sucesso', async () => {
    estado.selectBids = { data: [], error: null };
    estado.insertAward = { data: null, error: new Error('new row violates row-level security policy') };
    const { result } = renderHook(() => useAuctionBids('e1'), { wrapper: wrapperComClient() });

    await expect(result.current.registrarLance.mutateAsync(lance)).rejects.toThrow(/row-level security/);
  });
});
