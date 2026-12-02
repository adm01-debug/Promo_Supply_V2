import { describe, it, expect, vi, beforeEach } from 'vitest';

const { rpc, insert, from } = vi.hoisted(() => {
  const insertFn = vi.fn();
  return { rpc: vi.fn(), insert: insertFn, from: vi.fn(() => ({ insert: insertFn })) };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from } }));
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/supabaseQuery', () => ({ escapeIlike: vi.fn((s: string) => s) }));
vi.mock('sonner', () => ({ toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() } }));

import { auditService } from '../auditService';
import { logger } from '@/lib/logger';
import { toast } from 'sonner';

const entrada = {
  action_type: 'create' as const,
  entity_type: 'pedido' as const,
  entity_id: 'p1',
  entity_description: 'Pedido 1',
};

describe('auditService.logAction sem empresa vinculada (J13-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insert.mockResolvedValue({ error: null });
  });

  // J13-10: o sentinela '00000000-...' nao existe em `tenants` e `audit_logs`
  // tem FK (audit_logs_tenant_id_fkey) + policy tenant_in_my_group, logo o
  // insert era sempre rejeitado e a trilha ficava com furo.
  it('nao inventa tenant zerado quando current_tenant_id devolve null', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await auditService.logAction(entrada);

    expect(insert).not.toHaveBeenCalled();
    expect(JSON.stringify(insert.mock.calls)).not.toContain(
      '00000000-0000-0000-0000-000000000000'
    );
  });

  it('avisa o usuario e registra o erro em vez de falhar calado', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await auditService.logAction(entrada);

    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalled();
  });

  it('avisa quando o insert e rejeitado pelo banco', async () => {
    rpc.mockResolvedValue({ data: 'tenant-1', error: null });
    insert.mockResolvedValue({ error: { message: 'violates foreign key constraint' } });

    await auditService.logAction(entrada);

    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('grava com a empresa resolvida quando existe vinculo', async () => {
    rpc.mockResolvedValue({ data: 'tenant-1', error: null });

    await auditService.logAction(entrada);

    expect(from).toHaveBeenCalledWith('audit_logs');
    expect(insert).toHaveBeenCalledWith([expect.objectContaining({ tenant_id: 'tenant-1' })]);
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
