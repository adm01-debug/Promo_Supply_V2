import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * QA J2-18 - a tela de cotacao achava a solicitacao do link com `find` sobre a
 * primeira pagina da lista (100 linhas mais recentes). Acima de 100 linhas,
 * link de solicitacao antiga abria a tela vazia. O recorte tem de ir no
 * servidor: `filters.id` -> `.eq('id', ...)`, com chave de cache propria.
 */

const chamadas: { eq: [string, unknown][]; range: unknown[][]; select: string[] } = { eq: [], range: [], select: [] };

const criarBuilder = () => {
  const builder: Record<string, unknown> = {};
  const encadear = () => builder;
  builder.select = (colunas: string) => {
    chamadas.select.push(colunas);
    return builder;
  };
  builder.order = encadear;
  builder.gte = encadear;
  builder.lte = encadear;
  builder.or = encadear;
  builder.in = encadear;
  builder.is = encadear;
  builder.range = (...args: unknown[]) => {
    chamadas.range.push(args);
    return builder;
  };
  builder.eq = (coluna: string, valor: unknown) => {
    chamadas.eq.push([coluna, valor]);
    return builder;
  };
  builder.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
  return builder;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(() => criarBuilder()) },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, organizationId: 'org-1' }),
}));

import { fetchSolicitacoesData, solicitacoesQueryKey } from '../useSolicitacoes';

describe('recorte por id (QA J2-18)', () => {
  beforeEach(() => {
    chamadas.eq = [];
    chamadas.range = [];
  });

  it('a consulta filtra por id no servidor, sem depender da pagina', async () => {
    await fetchSolicitacoesData('user-1', 'org-1', { id: 'sol-antiga' });
    expect(chamadas.eq).toContainEqual(['id', 'sol-antiga']);
    expect(chamadas.eq).toContainEqual(['organization_id', 'org-1']);
  });

  it('sem o recorte a consulta nao filtra id', async () => {
    await fetchSolicitacoesData('user-1', 'org-1', { status: 'em_cotacao' });
    expect(chamadas.eq.map(([coluna]) => coluna)).not.toContain('id');
  });

  it('a chave de cache separa a solicitacao do link da lista completa', () => {
    const lista = solicitacoesQueryKey('user-1', 'org-1', undefined);
    const umaSo = solicitacoesQueryKey('user-1', 'org-1', { id: 'sol-antiga' });
    expect(umaSo).not.toEqual(lista);
    expect(umaSo).toContain('sol-antiga');
  });
});

describe('colunas do vendedor da venda', () => {
  it('a lista pede vendedor_nome e vendedor_email ao banco', async () => {
    chamadas.select = [];
    await fetchSolicitacoesData('user-1', 'org-1');
    expect(chamadas.select[0]).toContain('vendedor_nome');
    expect(chamadas.select[0]).toContain('vendedor_email');
  });
});
