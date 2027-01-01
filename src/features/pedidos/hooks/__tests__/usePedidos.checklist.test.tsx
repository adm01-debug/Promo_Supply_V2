import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// E181: o pedido deixou de ser apagavel por botao. A guarda de checklist de
// recebimento nao some do sistema: agora ela barra o ARQUIVAMENTO, porque a
// conferencia de recebimento nao pode ficar escondida junto com o pedido.
const estado = vi.hoisted(() => ({
  checklists: [] as { pedido_id: string | null }[],
  falharContagem: false,
  arquivados: [] as string[],
  apagados: [] as string[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));


vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: vi.fn() }));
vi.mock('@/lib/feedbackToast', () => ({ toast: estado.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

type Filtro = (linha: Record<string, unknown>) => boolean;

vi.mock('@/integrations/supabase/client', () => {
  // Mini banco em memoria: cada from(tabela) devolve uma consulta encadeavel
  // que ENCERRA em si mesma (igual ao PostgREST), sem promise no meio.
  const tabelas: Record<string, Record<string, unknown>[]> = {
    pedidos: [],
    receiving_checklists: [],
  };

  const criarConsulta = (tabela: string) => {
    const filtros: Filtro[] = [];
    let acao: 'select' | 'update' | 'delete' = 'select';
    let valores: Record<string, unknown> = {};
    const linhas = () => (tabelas[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));

    const consulta: Record<string, unknown> = {};
    consulta.select = vi.fn(() => {
      // igual ao PostgREST: select devolve a propria consulta (thenable).
      // Quem da o await recebe o resultado; quem encadeia .in() continua na consulta.
      return consulta;
    });
    consulta.update = vi.fn((v: Record<string, unknown>) => { acao = 'update'; valores = v; return consulta; });
    consulta.delete = vi.fn(() => { acao = 'delete'; return consulta; });
    consulta.in = vi.fn((col: string, vs: unknown[]) => { filtros.push((l) => vs.includes(l[col])); return consulta; });
    consulta.is = vi.fn((col: string, v: unknown) => { filtros.push((l) => (l[col] ?? null) === v); return consulta; });
    consulta.eq = vi.fn((col: string, v: unknown) => { filtros.push((l) => l[col] === v); return consulta; });
    consulta.order = vi.fn(() => consulta);
    consulta.range = vi.fn(() => consulta);
    consulta.or = vi.fn(() => consulta);
    consulta.gte = vi.fn(() => consulta);
    consulta.lte = vi.fn(() => consulta);
    consulta.limit = vi.fn(() => consulta);
    consulta.then = (resolver: (v: unknown) => unknown) => {
      if (tabela === 'receiving_checklists' && estado.falharContagem) {
        return Promise.resolve({ data: null, error: { message: 'rede' } }).then(resolver);
      }
      // igual ao Postgres: o UPDATE devolve exatamente as linhas que cadaou no
      // WHERE, lidas ANTES da alteracao (nao reavalia o filtro depois de mudar)
      const alvo = acao === 'select' ? [] : linhas();
      if (acao === 'update') {
        alvo.forEach((l) => Object.assign(l, valores));
        if (tabela === 'pedidos') estado.arquivados.push(...alvo.map((l) => String(l.id)));
      }
      if (acao === 'delete') estado.apagados.push(tabela);
      return Promise.resolve({ data: acao === 'select' ? linhas() : alvo, error: null }).then(resolver);
    };
    return consulta;
  };

  return {
    supabase: {
      __tabelas: tabelas,
      from: vi.fn((tabela: string) => criarConsulta(tabela)),
      rpc: vi.fn(async () => ({ data: null, error: null })),
    },
  };
});

import { supabase } from '@/integrations/supabase/client';
import { usePedidos } from '../usePedidos';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('usePedidos - checklist de recebimento barra o arquivamento (E181)', () => {
  const banco = () => (supabase as unknown as { __tabelas: Record<string, Record<string, unknown>[]> }).__tabelas;
  const semear = (checklists: string[], pedidos: string[]) => {
    banco().receiving_checklists = checklists.map((pedido_id) => ({ pedido_id }));
    banco().pedidos = pedidos.map((id) => ({ id, arquivado_em: null }));
  };
  beforeEach(() => {
    vi.clearAllMocks();
    estado.checklists = [];
    estado.falharContagem = false;
    estado.arquivados = [];
    estado.apagados = [];
    semear([], []);
  });

  it('pedido com checklist nao e arquivado e a tela explica', async () => {
    semear(['p2'], ['p1', 'p2']);
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = true;
    await act(async () => { ok = await result.current.bulkArquivar(['p1', 'p2']); });

    // parcial: nem tudo foi arquivado, entao a acao nao anuncia sucesso
    expect(ok).toBe(false);
    // o que tem checklist fica onde esta; o outro e arquivado (nao apagado)
    expect(estado.arquivados).toEqual(['p1']);
    expect(estado.apagados).toEqual([]);
    expect(banco().pedidos.find((p) => p.id === 'p2')?.arquivado_em).toBeNull();
    expect(estado.toast.success).not.toHaveBeenCalled();
    expect(estado.toast.warning.mock.calls.flat().join(' | ')).toContain('1 de 2');
  });

  it('erro na contagem de checklist cancela o arquivamento', async () => {
    semear([], ['p1']);
    estado.falharContagem = true;
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = true;
    await act(async () => { ok = await result.current.bulkArquivar(['p1']); });

    expect(ok).toBe(false);
    expect(estado.arquivados).toEqual([]);
    expect(estado.toast.error.mock.calls.flat().join(' | ')).toContain('Nao foi possivel conferir');
  });

  it('arquiva pedido sem checklist', async () => {
    semear([], ['p1']);
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = false;
    await act(async () => { ok = await result.current.bulkArquivar(['p1']); });

    expect(ok).toBe(true);
    expect(estado.arquivados).toEqual(['p1']);
    expect(estado.apagados).toEqual([]);
    expect(estado.toast.success).toHaveBeenCalled();
  });
});
