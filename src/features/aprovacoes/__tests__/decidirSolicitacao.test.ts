import { describe, it, expect, vi, beforeEach } from 'vitest';

// QA J3-24: aprovar compra em um clique, sem fluxo e sem registro de quem decidiu.
// A causa raiz era alcancavel por TRES telas que faziam `update({ status })` cru em
// `solicitacoes`. A regra passou a morar num lugar so, e estes testes a cobram.

const h = vi.hoisted(() => ({
  fluxosAbertos: [] as Array<{ id: string }>,
  erroNoFluxo: null as null | { message: string },
  atualizadas: [] as string[],
  erroNoUpdate: null as null | { message: string; code?: string },
  linhasDoUpdate: [{ id: 'sol-1' }] as Array<{ id: string }>,
  trilhas: [] as Array<Record<string, unknown>>,
  erroNaTrilha: null as null | { message: string },
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const from = (tabela: string) => {
    const api: Record<string, unknown> = {};
    Object.assign(api, {
      select: () => api,
      eq: () => api,
      limit: () => Promise.resolve({ data: h.fluxosAbertos, error: h.erroNoFluxo }),
      update: () => ({
        eq: () => ({
          select: () => Promise.resolve({ data: h.linhasDoUpdate, error: h.erroNoUpdate }),
        }),
      }),
      insert: (payload: Record<string, unknown>) => {
        if (tabela === 'approval_history') h.trilhas.push(payload);
        return Promise.resolve({ data: null, error: h.erroNaTrilha });
      },
    });
    return api;
  };
  return { supabase: { from } };
});

import { decidirSolicitacao } from '../decidirSolicitacao';

const ctx = (extra: Record<string, unknown> = {}) => ({
  solicitacaoId: 'sol-1',
  decisao: 'aprovada' as const,
  tenantId: 'tenant-1',
  usuarioId: 'u1',
  usuarioNome: 'qa@empresa.com',
  origem: 'kanban',
  valorEstimado: 1500,
  ...extra,
});

describe('decidirSolicitacao (QA J3-24)', () => {
  beforeEach(() => {
    h.fluxosAbertos = [];
    h.erroNoFluxo = null;
    h.atualizadas.length = 0;
    h.erroNoUpdate = null;
    h.linhasDoUpdate = [{ id: 'sol-1' }];
    h.trilhas.length = 0;
    h.erroNaTrilha = null;
  });

  it('com fluxo de aprovacao aberto, NAO decide pela tela', async () => {
    h.fluxosAbertos = [{ id: 'wf-1' }];

    const r = await decidirSolicitacao(ctx());

    expect(r).toEqual({ situacao: 'fluxo_aberto' });
    expect(h.trilhas).toHaveLength(0);
  });

  it('sem fluxo aberto, decide E grava a trilha com origem, usuario e valor', async () => {
    const r = await decidirSolicitacao(ctx());

    expect(r).toEqual({ situacao: 'decidida', trilhaGravada: true });
    expect(h.trilhas).toHaveLength(1);
    expect(h.trilhas[0]).toMatchObject({
      solicitacao_id: 'sol-1',
      acao: 'approved',
      usuario_id: 'u1',
      tenant_id: 'tenant-1',
    });
    expect(h.trilhas[0].detalhes).toMatchObject({ origem: 'kanban', valor_estimado: 1500 });
  });

  it('rejeicao grava acao "rejected"', async () => {
    await decidirSolicitacao(ctx({ decisao: 'rejeitada' }));

    expect(h.trilhas[0].acao).toBe('rejected');
  });

  it('sem empresa na sessao, a decisao vale mas avisa que a trilha nao gravou', async () => {
    const r = await decidirSolicitacao(ctx({ tenantId: null }));

    expect(r).toEqual({ situacao: 'decidida', trilhaGravada: false });
    expect(h.trilhas).toHaveLength(0);
  });

  it('RLS filtrando a linha em silencio e tratado como sem permissao', async () => {
    h.linhasDoUpdate = [];

    expect(await decidirSolicitacao(ctx())).toEqual({ situacao: 'sem_permissao' });
  });

  it('42501 do guard do banco e tratado como sem permissao', async () => {
    h.erroNoUpdate = { message: 'permission denied', code: '42501' };

    expect(await decidirSolicitacao(ctx())).toEqual({ situacao: 'sem_permissao' });
  });
});
