/**
 * Pacote P1 (J11-17, J11-23, J11-24, J11-25) de `src/hooks/useLicitacoes.ts`.
 *
 * O mock do supabase aqui PROJETA a linha pelas colunas realmente pedidas no `select`
 * (ver `projetar`), igual ao PostgREST: coluna fora do select nao chega ao componente.
 * Por isso os testes de J11-17 sao de comportamento, nao de texto-fonte -- com o select
 * da `main` (sem `titulo`) o `l.titulo.toLowerCase()` que a busca faz em
 * src/pages/licitacoes/Licitacoes.tsx:40 estoura TypeError dentro do teste.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Valor = unknown;
type Linha = Record<string, Valor>;

type Chamada = {
  tabela: string;
  tipo: 'select' | 'insert' | 'update' | 'delete';
  colunas?: string;
  filtros: Record<string, Valor>;
  valores?: Linha;
};

const auth = vi.hoisted(() => ({
  tenantId: null as string | null,
  organizationId: 'org-1' as string | null,
}));

const toastError = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: auth.tenantId, organizationId: auth.organizationId }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: toastError, success: toastSuccess, warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/realtime', () => ({ abrirCanalPostgres: vi.fn() }));

const cenario = vi.hoisted(() => ({
  chamadas: [] as Array<{
    tabela: string;
    tipo: 'select' | 'insert' | 'update' | 'delete';
    colunas?: string;
    filtros: Record<string, unknown>;
    valores?: Record<string, unknown>;
  }>,
  licitacoes: [] as Array<Record<string, unknown>>,
  licitacao: null as Record<string, unknown> | null,
  propostas: [] as Array<Record<string, unknown>>,
  eventos: {} as Record<string, Array<Record<string, unknown>>>,
  erros: [] as Array<{
    quando: (c: { tabela: string; tipo: string; filtros: Record<string, unknown>; valores?: Record<string, unknown> }) => boolean;
    erro: { message: string; code?: string };
  }>,
}));

vi.mock('@/integrations/supabase/client', () => {
  // Separa a lista do select sem quebrar embeds: `a, b, fk:tabela(x, y)`.
  function raizes(colunas: string): string[] {
    const partes: string[] = [];
    let atual = '';
    let profundidade = 0;
    for (const ch of colunas) {
      if (ch === '(') profundidade += 1;
      if (ch === ')') profundidade -= 1;
      if (ch === ',' && profundidade === 0) {
        partes.push(atual.trim());
        atual = '';
        continue;
      }
      atual += ch;
    }
    if (atual.trim()) partes.push(atual.trim());
    return partes;
  }

  function projetar(linha: Record<string, unknown>, colunas?: string): Record<string, unknown> {
    if (!colunas) return { ...linha };
    const partes = raizes(colunas);
    if (partes.includes('*')) return { ...linha };
    const saida: Record<string, unknown> = {};
    for (const parte of partes) {
      if (parte.includes('(')) continue; // embed de outra tabela
      if (parte in linha) saida[parte] = linha[parte];
    }
    return saida;
  }

  function responder(reg: {
    tabela: string;
    tipo: string;
    colunas?: string;
    filtros: Record<string, unknown>;
    valores?: Record<string, unknown>;
  }): { data: unknown; error: { message: string; code?: string } | null } {
    const injetado = cenario.erros.find(e => e.quando(reg));
    if (injetado) return { data: null, error: injetado.erro };
    if (reg.tipo !== 'select') return { data: reg.valores ?? null, error: null };
    if (reg.tabela === 'licitacoes') {
      const base = reg.filtros.id ? (cenario.licitacao ? [cenario.licitacao] : []) : cenario.licitacoes;
      return { data: base.map(l => projetar(l, reg.colunas)), error: null };
    }
    if (reg.tabela === 'licitacao_propostas') {
      return { data: cenario.propostas.map(p => projetar(p, reg.colunas)), error: null };
    }
    if (reg.tabela === 'sourcing_events') {
      const tenant = reg.filtros.tenant_id as string | undefined;
      const linhas = tenant
        ? cenario.eventos[tenant] ?? []
        : Object.values(cenario.eventos).flat();
      return { data: linhas.map(e => projetar(e, reg.colunas)), error: null };
    }
    return { data: [], error: null };
  }

  type Cadeia = {
    select: (colunas?: string) => Cadeia;
    eq: (coluna: string, valor: unknown) => Cadeia;
    in: (coluna: string, valores: unknown) => Cadeia;
    order: () => Cadeia;
    single: () => Promise<unknown>;
    maybeSingle: () => Promise<unknown>;
    then: (res?: (v: unknown) => unknown, rej?: (r: unknown) => unknown) => Promise<unknown>;
  };

  function cadeia(reg: {
    tabela: string;
    tipo: string;
    colunas?: string;
    filtros: Record<string, unknown>;
    valores?: Record<string, unknown>;
  }): Cadeia {
    const resolver = (unico: boolean) => {
      const r = responder(reg);
      if (!unico) return Promise.resolve(r);
      const data = Array.isArray(r.data) ? r.data[0] ?? null : r.data;
      return Promise.resolve({ data, error: r.error });
    };
    const b: Cadeia = {
      select(colunas?: string) { reg.colunas = colunas; return b; },
      eq(coluna: string, valor: unknown) { reg.filtros[coluna] = valor; return b; },
      in(coluna: string, valores: unknown) { reg.filtros[coluna] = valores; return b; },
      order() { return b; },
      single() { return resolver(true); },
      maybeSingle() { return resolver(true); },
      then(res?: (v: unknown) => unknown, rej?: (r: unknown) => unknown) {
        return resolver(false).then(res, rej);
      },
    };
    return b;
  }

  function registrar(tabela: string, tipo: 'select' | 'insert' | 'update' | 'delete', valores?: Record<string, unknown>) {
    const reg = { tabela, tipo, filtros: {} as Record<string, unknown>, valores };
    cenario.chamadas.push(reg);
    return cadeia(reg);
  }

  return {
    supabase: {
      rpc: () => Promise.resolve({ data: 'LIC-1', error: null }),
      removeChannel: vi.fn(),
      from: (tabela: string) => ({
        select: (colunas?: string) => registrar(tabela, 'select').select(colunas),
        insert: (valores: Record<string, unknown>) => registrar(tabela, 'insert', valores),
        update: (valores: Record<string, unknown>) => registrar(tabela, 'update', valores),
        delete: () => registrar(tabela, 'delete'),
      }),
    },
  };
});

import { useLicitacoes, useLicitacaoPropostas, useSourcingEvents } from '@/hooks/useLicitacoes';

const LINHA_LICITACAO: Linha = {
  id: 'lic-1',
  numero: 'LIC-1',
  titulo: 'Pregão de Brindes',
  descricao: 'Compra anual',
  objeto: 'Brindes',
  modalidade: 'pregao',
  status: 'em_andamento',
  tipo: 'menor_preco',
  data_publicacao: null,
  data_abertura: '2026-12-01T00:00:00Z',
  // Prazo no futuro de verdade: com data fixa, o caso 'registra a proposta quando a licitacao
  // esta aberta' virava falha na virada do ano (o hook recusa proposta depois de data_encerramento).
  data_encerramento: '2099-12-31T23:59:59Z',
  valor_estimado: 1000,
  valor_vencedor: null,
  current_best_bid: 900,
  lance_minimo_decremento: 5,
  is_live: true,
  edital_url: null,
  documentos_exigidos: [],
  criterios_avaliacao: [],
  observacoes: null,
  fornecedor_vencedor_id: null,
  responsavel_id: 'u1',
  created_by: 'u1',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  tenant_id: 'org-1',
  organization_id: 'org-1',
  fornecedor_vencedor: null,
};

function envolver() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

function chamadasDe(tabela: string, tipo: Chamada['tipo']) {
  return cenario.chamadas.filter(c => c.tabela === tabela && c.tipo === tipo);
}

beforeEach(() => {
  cenario.chamadas.length = 0;
  cenario.erros.length = 0;
  cenario.licitacoes = [{ ...LINHA_LICITACAO }];
  cenario.licitacao = { ...LINHA_LICITACAO };
  cenario.propostas = [];
  cenario.eventos = {};
  toastError.mockClear();
  toastSuccess.mockClear();
  auth.tenantId = null;
  auth.organizationId = 'org-1';
});

describe('J11-17 - colunas que as telas de licitacoes leem', () => {
  it('entrega titulo utilizavel na busca da lista (Licitacoes.tsx:40)', async () => {
    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacoes(), { wrapper });

    await waitFor(() => expect(result.current.licitacoes).toHaveLength(1));

    const lic = result.current.licitacoes[0];
    // Exatamente o que o filtro da busca faz; sem `titulo` no select isto e TypeError.
    expect(lic.titulo.toLowerCase()).toBe('pregão de brindes');
    expect(lic.numero.toLowerCase()).toBe('lic-1');
  });

  it('entrega as colunas do leilao ao vivo (ReverseAuctionRoom.tsx:48,49 e lista:155)', async () => {
    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacoes(), { wrapper });

    await waitFor(() => expect(result.current.licitacoes).toHaveLength(1));

    const lic = result.current.licitacoes[0];
    expect(lic.is_live).toBe(true);
    expect(lic.current_best_bid).toBe(900);
    expect(lic.lance_minimo_decremento).toBe(5);
    expect(lic.descricao).toBe('Compra anual');
  });
});

describe('J11-23 - homologacao nao pode deixar dois vencedores', () => {
  beforeEach(() => {
    cenario.propostas = [
      { id: 'p1', licitacao_id: 'lic-1', fornecedor_id: 'f1', vencedora: true, status: 'vencedora', score_total: 90 },
      { id: 'p2', licitacao_id: 'lic-1', fornecedor_id: 'f2', vencedora: false, status: 'submetida', score_total: 95 },
    ];
  });

  it('aborta sem marcar ninguem quando o reset das vencedoras falha', async () => {
    cenario.erros.push({
      quando: c => c.tabela === 'licitacao_propostas' && c.tipo === 'update' && 'licitacao_id' in c.filtros,
      erro: { message: 'new row violates row-level security policy' },
    });

    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.selectWinner('p2', 'f2', 800);
    });

    expect(ok).toBe(false);
    expect(chamadasDe('licitacao_propostas', 'update').some(c => c.valores?.vencedora === true)).toBe(false);
    expect(chamadasDe('licitacoes', 'update')).toHaveLength(0);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('restaura o estado anterior das propostas quando a licitacao nao homologa', async () => {
    cenario.erros.push({
      quando: c => c.tabela === 'licitacoes' && c.tipo === 'update',
      erro: { message: 'permission denied for table licitacoes' },
    });

    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.selectWinner('p2', 'f2', 800);
    });

    expect(ok).toBe(false);
    const porId = chamadasDe('licitacao_propostas', 'update').filter(c => typeof c.filtros.id === 'string');
    expect(porId.filter(c => c.filtros.id === 'p1').pop()?.valores).toEqual({ vencedora: true, status: 'vencedora' });
    expect(porId.filter(c => c.filtros.id === 'p2').pop()?.valores).toEqual({ vencedora: false, status: 'submetida' });
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('homologa normalmente quando os tres passos gravam', async () => {
    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.selectWinner('p2', 'f2', 800);
    });

    expect(ok).toBe(true);
    expect(chamadasDe('licitacoes', 'update')[0]?.valores).toMatchObject({
      fornecedor_vencedor_id: 'f2',
      valor_vencedor: 800,
      status: 'homologada',
    });
    expect(toastSuccess).toHaveBeenCalledWith('Vencedor homologado!');
    // Sem falha nao ha compensacao: so o reset e a marcacao da escolhida.
    expect(chamadasDe('licitacao_propostas', 'update')).toHaveLength(2);
  });
});

describe('J11-24 - proposta recusada sem erro cru do Postgres', () => {
  const proposta = { fornecedor_id: 'f9', valor_proposta: 500 };

  it('recusa proposta em licitacao encerrada por status', async () => {
    cenario.licitacao = { ...LINHA_LICITACAO, status: 'encerrada' };

    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.addProposta(proposta);
    });

    expect(retorno).toBeNull();
    expect(chamadasDe('licitacao_propostas', 'insert')).toHaveLength(0);
    expect(toastError).toHaveBeenCalledWith('Licitação já encerrada: não aceita novas propostas');
  });

  it('recusa proposta depois da data de encerramento', async () => {
    cenario.licitacao = { ...LINHA_LICITACAO, status: 'em_andamento', data_encerramento: '2020-01-01T00:00:00Z' };

    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.addProposta(proposta);
    });

    expect(retorno).toBeNull();
    expect(chamadasDe('licitacao_propostas', 'insert')).toHaveLength(0);
    expect(toastError).toHaveBeenCalledWith('Prazo de envio encerrado: esta licitação não aceita novas propostas');
  });

  it('traduz o 23505 do UNIQUE (licitacao_id, fornecedor_id)', async () => {
    cenario.erros.push({
      quando: c => c.tabela === 'licitacao_propostas' && c.tipo === 'insert',
      erro: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "licitacao_propostas_licitacao_id_fornecedor_id_key"',
      },
    });

    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.addProposta(proposta);
    });

    expect(retorno).toBeNull();
    expect(toastError).toHaveBeenCalledWith('Este fornecedor já tem proposta registrada nesta licitação');
    expect(toastError.mock.calls.flat().join(' ')).not.toContain('duplicate key');
  });

  it('registra a proposta quando a licitacao esta aberta', async () => {
    const { wrapper } = envolver();
    const { result } = renderHook(() => useLicitacaoPropostas('lic-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.addProposta(proposta);
    });

    expect(chamadasDe('licitacao_propostas', 'insert')[0]?.valores).toMatchObject({
      fornecedor_id: 'f9',
      valor_proposta: 500,
      licitacao_id: 'lic-1',
    });
    expect(toastSuccess).toHaveBeenCalledWith('Proposta registrada!');
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe('J11-25 - cache de sourcing por empresa', () => {
  beforeEach(() => {
    cenario.eventos = {
      'tenant-a': [{ id: 'ev-a', numero: 'SRC-A', tenant_id: 'tenant-a', created_at: '2026-12-01T00:00:00Z' }],
      'tenant-b': [{ id: 'ev-b', numero: 'SRC-B', tenant_id: 'tenant-b', created_at: '2026-12-01T00:00:00Z' }],
    };
  });

  it('filtra os eventos pela empresa da sessao', async () => {
    auth.tenantId = 'tenant-a';
    const { wrapper } = envolver();
    const { result } = renderHook(() => useSourcingEvents(), { wrapper });

    await waitFor(() => expect(result.current.events).toHaveLength(1));

    expect(chamadasDe('sourcing_events', 'select')[0]?.filtros.tenant_id).toBe('tenant-a');
    expect(result.current.events[0]?.numero).toBe('SRC-A');
  });

  it('nao serve o cache da empresa anterior ao trocar de empresa', async () => {
    const { wrapper } = envolver(); // mesmo QueryClient nas duas montagens
    auth.tenantId = 'tenant-a';
    const primeira = renderHook(() => useSourcingEvents(), { wrapper });
    await waitFor(() => expect(primeira.result.current.events).toHaveLength(1));
    primeira.unmount();

    auth.tenantId = 'tenant-b';
    const segunda = renderHook(() => useSourcingEvents(), { wrapper });

    // Com a chave fixa da main, o cache de tenant-a aparece ja na primeira renderizacao.
    expect(segunda.result.current.events.map(e => e.numero)).not.toContain('SRC-A');
    await waitFor(() => expect(segunda.result.current.events).toHaveLength(1));
    expect(segunda.result.current.events[0]?.numero).toBe('SRC-B');
  });

  it('nao consulta nem mostra evento quando a sessao nao tem empresa', async () => {
    auth.tenantId = null;
    auth.organizationId = null;
    const { wrapper } = envolver();
    const { result } = renderHook(() => useSourcingEvents(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(chamadasDe('sourcing_events', 'select')).toHaveLength(0);
    expect(result.current.events).toEqual([]);
  });
});

/**
 * Costuras entre pacotes, fechadas na integracao do modulo (nenhum agente de pacote
 * podia resolver sozinho, porque cada uma atravessa dois arquivos de donos diferentes).
 */
describe('Integracao J11 - costuras entre hook e telas', () => {
  it('expoe o erro de leitura, para a lista nao chamar falha de "nenhum evento"', async () => {
    auth.tenantId = 'tenant-a';
    cenario.eventos = { 'tenant-a': [] };
    cenario.erros.push({
      quando: c => c.tabela === 'sourcing_events' && c.tipo === 'select',
      erro: { message: 'network error' },
    });
    const { wrapper } = envolver();
    const { result } = renderHook(() => useSourcingEvents(), { wrapper });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.message).toContain('network error');
    expect(result.current.events).toEqual([]);
    expect(typeof result.current.refetch).toBe('function');
  });

  it('criar o evento NAO anuncia sucesso: quem fala e o wizard, que sabe o resultado inteiro', async () => {
    auth.tenantId = 'tenant-a';
    cenario.eventos = { 'tenant-a': [] };
    const { wrapper } = envolver();
    const { result } = renderHook(() => useSourcingEvents(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.createEvent.mutateAsync({ title: 'RFx de teste', type: 'rfp', status: 'published' });
    });

    // O RFx sao quatro INSERTs e so o primeiro passa por esta mutation. Com o toast
    // aqui, uma falha nos lotes/criterios/convites fazia o usuario ler
    // "Evento de sourcing criado!" e logo depois "nada foi criado".
    expect(toastSuccess).not.toHaveBeenCalledWith('Evento de sourcing criado!');
    expect(chamadasDe('sourcing_events', 'insert')).toHaveLength(1);
  });
});
