import { describe, it, expect, vi, beforeEach } from 'vitest';

const chamadas: Array<{ metodo: string; args: unknown[] }> = [];
let resposta: Record<string, { data: unknown; error: { message: string } | null }> = {};

function builder(tabela: string) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'order', 'limit']) {
    b[m] = (...args: unknown[]) => { chamadas.push({ metodo: `${tabela}.${m}`, args }); return b; };
  }
  b.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resposta[tabela]).then(ok, ko);
  return b;
}

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => builder(t) } }));

import { fetchCarrinhoLogXbz, fetchHistoricoStatusXbz } from '../useXbzAuditoria';

beforeEach(() => { chamadas.length = 0; resposta = {}; });

describe('fetchHistoricoStatusXbz', () => {
  it('le so o pedido pedido, do mais novo ao mais antigo', async () => {
    const linhas = [{ id: '1', pedido_numero: 'P1', campo: 'statusLogistico', valor_anterior: 'A', valor_novo: 'B', detectado_em: '2026-12-01T00:00:00Z' }];
    resposta.xbz_pedido_status_history = { data: linhas, error: null };
    await expect(fetchHistoricoStatusXbz('P1')).resolves.toEqual(linhas);
    expect(chamadas).toContainEqual({ metodo: 'xbz_pedido_status_history.eq', args: ['pedido_numero', 'P1'] });
    expect(chamadas).toContainEqual({ metodo: 'xbz_pedido_status_history.order', args: ['detectado_em', { ascending: false }] });
  });
  it('propaga o erro do banco em vez de devolver lista vazia', async () => {
    resposta.xbz_pedido_status_history = { data: null, error: { message: 'permission denied' } };
    await expect(fetchHistoricoStatusXbz('P1')).rejects.toThrow('permission denied');
  });
});

describe('fetchCarrinhoLogXbz', () => {
  const row = (id: string, user_id: string | null) => ({
    id, user_id, action: 'gerarPedidos', payload: {}, response_status: 200, success: true, error_message: null, created_at: '2026-12-06T00:00:00Z',
  });

  it('aplica filtros no servidor e resolve nomes dos usuarios', async () => {
    resposta.xbz_carrinho_log = { data: [row('1', 'u1'), row('2', 'u1'), row('3', null)], error: null };
    // `profiles.id` e' a chave da linha do perfil; o `user_id` do log casa com `profiles.user_id`.
    resposta.profiles = { data: [{ id: 'perfil-1', user_id: 'u1', full_name: ' Ana ', display_name: null }], error: null };
    const out = await fetchCarrinhoLogXbz({ acao: 'gerarPedidos', resultado: 'erro' });
    expect(out.rows).toHaveLength(3);
    expect(out.nomes).toEqual({ u1: 'Ana' });
    expect(chamadas).toContainEqual({ metodo: 'xbz_carrinho_log.eq', args: ['action', 'gerarPedidos'] });
    expect(chamadas).toContainEqual({ metodo: 'xbz_carrinho_log.eq', args: ['success', false] });
    expect(chamadas).toContainEqual({ metodo: 'profiles.in', args: ['user_id', ['u1']] });
  });
  it('sem filtro nao restringe e sem usuario nao consulta perfis', async () => {
    resposta.xbz_carrinho_log = { data: [row('3', null)], error: null };
    await fetchCarrinhoLogXbz({ acao: 'todas', resultado: 'todos' });
    expect(chamadas.some((c) => c.metodo === 'xbz_carrinho_log.eq')).toBe(false);
    expect(chamadas.some((c) => c.metodo.startsWith('profiles'))).toBe(false);
  });
  it('lista vazia e erro sao distintos', async () => {
    resposta.xbz_carrinho_log = { data: [], error: null };
    await expect(fetchCarrinhoLogXbz({ acao: 'todas', resultado: 'todos' })).resolves.toEqual({ rows: [], nomes: {} });
    resposta.xbz_carrinho_log = { data: null, error: { message: 'boom' } };
    await expect(fetchCarrinhoLogXbz({ acao: 'todas', resultado: 'todos' })).rejects.toThrow('boom');
  });
  it('perfil ilegivel nao derruba a auditoria', async () => {
    resposta.xbz_carrinho_log = { data: [row('1', 'u1')], error: null };
    resposta.profiles = { data: null, error: { message: 'rls' } };
    const out = await fetchCarrinhoLogXbz({ acao: 'todas', resultado: 'todos' });
    expect(out.nomes).toEqual({});
  });
});
