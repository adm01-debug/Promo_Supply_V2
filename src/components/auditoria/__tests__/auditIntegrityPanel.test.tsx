import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuditIntegrityPanel } from '../AuditIntegrityPanel';

/**
 * A funcao public.verificar_integridade_audit_logs() existia em producao sem
 * nenhuma tela: ninguem conseguia provar que a trilha de auditoria nao tinha
 * sido apagada ou editada. O painel chama a RPC e nunca inventa veredito --
 * sem clique nao ha resultado; erro aparece como erro.
 */

const rpcMock = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...(args as [])) },
}));

const renderPanel = () => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuditIntegrityPanel />
    </QueryClientProvider>,
  );
};

describe('AuditIntegrityPanel', () => {
  beforeEach(() => rpcMock.mockReset());

  it('nao mostra veredito antes de o administrador verificar', () => {
    renderPanel();
    expect(screen.getByText(/Nenhuma verificação nesta sessão/)).toBeTruthy();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('mostra cadeia integra com a contagem devolvida pelo banco', async () => {
    rpcMock.mockResolvedValue({
      data: [{
        situacao: 'INTEGRO',
        total_registros: 32,
        verificados_ate: 32,
        primeiro_divergente: null,
        sequencia_divergente: null,
        detalhe: 'Cadeia integra: 32 registro(s) verificados byte a byte.',
      }],
      error: null,
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    await waitFor(() => expect(screen.getByText('INTEGRO')).toBeTruthy());
    expect(rpcMock).toHaveBeenCalledWith('verificar_integridade_audit_logs');
    expect(screen.getByText(/32 de 32 registro\(s\) conferido\(s\)/)).toBeTruthy();
  });

  it('aponta o registro divergente quando a cadeia foi adulterada', async () => {
    rpcMock.mockResolvedValue({
      data: [{
        situacao: 'ADULTERADO',
        total_registros: 10,
        verificados_ate: 4,
        primeiro_divergente: 'aaaa-bbbb',
        sequencia_divergente: 5,
        detalhe: 'Conteudo alterado: hash gravado X, hash recalculado Y.',
      }],
      error: null,
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    await waitFor(() => expect(screen.getByText('ADULTERADO')).toBeTruthy());
    expect(screen.getByText(/sequência 5/)).toBeTruthy();
    expect(screen.getByText(/aaaa-bbbb/)).toBeTruthy();
  });

  it('mostra erro do banco em vez de alegar integridade', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: 'Apenas administradores podem verificar a integridade da auditoria' },
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    await waitFor(() => expect(screen.getByText(/Não foi possível verificar/)).toBeTruthy());
    expect(screen.getByText(/Apenas administradores/)).toBeTruthy();
    expect(screen.queryByText('INTEGRO')).toBeNull();
  });
});
