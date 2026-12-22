import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  papeis: [] as string[],
  coleta: null as null | { coleta_autorizada_em: string | null; coleta_tipo: string | null },
  rpc: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ hasRole: (r: string[]) => r.some((x) => h.papeis.includes(x)) }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: h.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: h.coleta, error: null }) }) }) }),
  },
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { LiberarColetaBotao } from '../LiberarColetaDialog';

const pedido = { id: 'ped1', numero: 'PED-1', status: 'enviado' };
const montar = (p = pedido) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LiberarColetaBotao pedido={p} />
    </QueryClientProvider>,
  );
const abrir = () => fireEvent.click(screen.getByRole('button', { name: 'LIBERAR COLETA' }));

describe('RB-083 · botao LIBERAR COLETA', () => {
  beforeEach(() => {
    h.papeis = ['buyer'];
    h.coleta = { coleta_autorizada_em: null, coleta_tipo: null };
    h.rpc.mockReset();
    Object.values(h.toast).forEach((f) => f.mockReset());
  });

  it('so aparece para Compras e em OC emitida', () => {
    const { unmount } = montar({ ...pedido, status: 'aprovado' });
    expect(screen.queryByRole('button', { name: 'LIBERAR COLETA' })).toBeNull();
    unmount();
    h.papeis = ['finance'];
    montar();
    expect(screen.queryByRole('button', { name: 'LIBERAR COLETA' })).toBeNull();
  });

  it('nao libera sem volumes, peso e tipos', async () => {
    montar();
    abrir();
    await screen.findByLabelText('Volumes');
    expect(screen.getByRole('button', { name: 'Liberar coleta' })).toBeDisabled();
  });

  it('coleta ja liberada reenvia o aviso e diz quando o Loggi nao recebe', async () => {
    h.coleta = { coleta_autorizada_em: '2026-12-21T12:00:00Z', coleta_tipo: 'interna' };
    h.rpc.mockResolvedValue({ data: { evento_id: 'e1', ja_autorizada: true, destinos: ['finance'] }, error: null });
    montar();
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Reenviar aviso' }));
    await waitFor(() => expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('Loggi ainda não recebe')));
    expect(h.rpc).toHaveBeenCalledWith('autorizar_coleta_pedido', expect.objectContaining({ p_pedido_id: 'ped1' }));
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('recusa do banco aparece e nao vira sucesso', async () => {
    h.coleta = { coleta_autorizada_em: '2026-12-21T12:00:00Z', coleta_tipo: null };
    h.rpc.mockResolvedValue({ data: null, error: { message: 'Importadora só libera a coleta depois do pagamento integral' } });
    montar();
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Reenviar aviso' }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('pagamento integral')));
  });
});
