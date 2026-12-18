import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Auditoria 05/12: a DLQ de aprovacao era so do navegador que falhou -- fechar a
// aba escondia a pendencia de todo mundo. Estes testes prendem o contrato novo:
// a fila le e escreve em `workflow_dlq`, e o cache local vira mera conveniencia.

const insere = vi.fn();
const atualiza = vi.fn();
const filaBanco: Array<Record<string, unknown>> = [];

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1', tenantId: null }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const select = () => {
    const p = Promise.resolve({ data: filaBanco, error: null });
    const base = { then: p.then.bind(p), catch: p.catch.bind(p), finally: p.finally.bind(p) };
    Object.assign(base, { eq: () => base, order: () => base, in: () => base, maybeSingle: () => p });
    return base;
  };
  const from = () => ({
    select,
    insert: (valores: unknown) => {
      // O hook grava um objeto para uma falha; a migracao das antigas grava array.
      insere(Array.isArray(valores) ? valores[0] : valores);
      const p = Promise.resolve({ data: { id: 'uuid-do-banco' }, error: null });
      return { select: () => ({ maybeSingle: () => p }), then: p.then.bind(p) };
    },
    update: (valores: unknown) => {
      atualiza(valores);
      const p = Promise.resolve({ data: null, error: null });
      const base = { then: p.then.bind(p), catch: p.catch.bind(p), finally: p.finally.bind(p) };
      Object.assign(base, { eq: () => base, in: () => base });
      return base;
    },
  });
  return { supabase: { from } };
});

import { useWorkflowDLQ } from '../useWorkflowDLQ';

const montar = async () => {
  let r!: ReturnType<typeof renderHook<ReturnType<typeof useWorkflowDLQ>, unknown>>;
  await act(async () => {
    r = renderHook(() => useWorkflowDLQ());
    await Promise.resolve();
    await Promise.resolve();
  });
  return r;
};

const CHAVE = 'workflow_dead_letter_queue';

describe('useWorkflowDLQ - persistencia no banco', () => {
  beforeEach(() => {
    localStorage.clear();
    filaBanco.length = 0;
    insere.mockClear();
    atualiza.mockClear();
  });

  it('mostra as pendencias que outra pessoa gravou no banco', async () => {
    filaBanco.push({
      id: 'uuid-1', tipo: 'approve_step', payload: { stepId: 's1' }, erro: 'RLS recusou',
      retry_count: 1, falhou_em: '2026-12-05T10:00:00Z', next_retry_at: '2026-12-05T10:00:30Z',
    });

    const { result } = await montar();

    expect(result.current.dlqEntries).toHaveLength(1);
    expect(result.current.dlqEntries[0].id).toBe('uuid-1');
    expect(result.current.dlqEntries[0].type).toBe('approve_step');
    expect(result.current.dlqEntries[0].retryCount).toBe(1);
    expect(result.current.dlqEntries[0].lastError).toBe('RLS recusou');
  });

  it('grava a falha no banco com tenant e autor para outro navegador enxergar', async () => {
    const { result } = await montar();

    await act(async () => {
      await result.current.pushToDLQ('reject_step', { stepId: 's2', organizationId: 'org-1' }, 'timeout');
    });

    expect(insere).toHaveBeenCalledTimes(1);
    const linha = insere.mock.calls[0][0] as Record<string, unknown>;
    expect(linha.tipo).toBe('reject_step');
    expect(linha.erro).toBe('timeout');
    expect(linha.organization_id).toBe('org-1');
    expect(linha.criado_por).toBe('u1');
    expect(linha.tenant_id).toBe('org-1');
  });

  it('troca o id provisorio pelo id do banco para o retry achar a linha', async () => {
    const { result } = await montar();

    await act(async () => {
      await result.current.pushToDLQ('approve_step', { stepId: 's3' }, 'erro');
    });

    expect(result.current.dlqEntries).toHaveLength(1);
    expect(result.current.dlqEntries[0].id).toBe('uuid-do-banco');
  });

  it('marca como descartada no banco quando o retry da certo', async () => {
    filaBanco.push({
      id: 'uuid-9', tipo: 'approve_step', payload: { stepId: 's9' }, erro: 'erro',
      retry_count: 0, falhou_em: new Date().toISOString(), next_retry_at: new Date().toISOString(),
    });
    const { result } = await montar();

    await act(async () => {
      await result.current.retryEntry('uuid-9', async () => true);
    });

    expect(result.current.dlqEntries).toHaveLength(0);
    expect(atualiza).toHaveBeenCalledWith(expect.objectContaining({ status: 'descartada' }));
  });

  it('guarda a tentativa que falhou no banco, para o backoff valer entre abas', async () => {
    filaBanco.push({
      id: 'uuid-8', tipo: 'reject_step', payload: {}, erro: 'erro',
      retry_count: 0, falhou_em: new Date().toISOString(), next_retry_at: new Date().toISOString(),
    });
    const { result } = await montar();

    await act(async () => {
      await result.current.retryEntry('uuid-8', async () => false);
    });

    expect(atualiza).toHaveBeenCalledWith(expect.objectContaining({ retry_count: 1, erro: 'handler returned false' }));
  });

  it('sobe para o banco a pendencia que so existia no navegador, sem duplicar', async () => {
    localStorage.setItem(CHAVE, JSON.stringify([{
      id: 'wdlq_antigo', type: 'create_workflow', payload: { solicitacaoId: 'sol-1' },
      failedAt: Date.now() - 60_000, retryCount: 0, lastError: 'offline', nextRetryAt: Date.now() - 50_000,
    }]));

    const { result } = await montar();

    expect(result.current.dlqEntries).toHaveLength(1);
    expect(insere).toHaveBeenCalledTimes(1);
    const linha = insere.mock.calls[0][0] as Record<string, unknown>;
    expect(linha.tipo).toBe('create_workflow');
    expect((linha.payload as Record<string, unknown>).idLocal).toBe('wdlq_antigo');
    expect((linha.payload as Record<string, unknown>).solicitacaoId).toBe('sol-1');
  });
});