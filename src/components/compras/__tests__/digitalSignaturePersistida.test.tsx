import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DigitalSignature } from '../DigitalSignature';

/**
 * A tela de Assinatura Digital afirmava "Valida juridicamente conforme
 * MP 2.200-2/2001", listava tres solicitacoes inventadas (inclusive uma como
 * "Assinado em 16/12/2024" em verde de sucesso) e, nos dois botoes de acao,
 * esperava um setTimeout e avisava "Email enviado para <x>" e "A assinatura foi
 * registrada com sucesso" -- sem enviar nem gravar nada. Nao existe tabela de
 * assinatura no banco (information_schema, 02/12/2026).
 *
 * Estes testes travam a honestidade da tela: nenhuma afirmacao juridica, nenhuma
 * solicitacao inventada, e nenhum aviso de sucesso nas acoes.
 *
 * Os mocks de Dialog/Tabs renderizam tudo de uma vez para medir o conteudo sem
 * depender do Radix no jsdom, no mesmo padrao de contratoAbasItensDocs.test.tsx.
 */

const toastSpy = vi.fn();

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: toastSpy }) }));

const { insertSpy, rpcSpy } = vi.hoisted(() => ({ insertSpy: vi.fn(), rpcSpy: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
      }),
      insert: insertSpy,
    }),
    rpc: rpcSpy,
  },
}));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1' }),
}));

vi.mock('@/lib/storageFiles', () => ({
  getStorageTenantId: () => Promise.resolve('t1'),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <button type="button">{children}</button>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe('DigitalSignature ? persistencia real', () => {
  beforeEach(() => {
    toastSpy.mockClear();
  });

  it('nao afirma validade juridica em lugar nenhum da tela', () => {
    render(<DigitalSignature />);
    expect(screen.queryByText(/MP 2\.200-2/i)).toBeNull();
    expect(screen.queryByText(/v[áa]lida juridicamente/i)).toBeNull();
    expect(screen.queryByText(/carimbo de tempo/i)).toBeNull();
  });

  it('explica que a solicitacao e a assinatura ficam gravadas no sistema', () => {
    render(<DigitalSignature />);
    expect(screen.getAllByText(/Assinatura eletr.o?nica interna/i).length).toBeGreaterThan(0);
  });

  /**
   * Caso aproveitado do agente da rodada de reparo que morreu no limite semanal
   * (worktree wf_aed6b547-e1e-8): o badge de pendencias fica no gatilho do
   * dialogo, FORA do alcance de qualquer aviso que esteja dentro dele. Com a
   * lista vazia o `pendingCount` e 0 e o badge nao renderiza -- este teste trava
   * isso, para o numero nao voltar sem aviso.
   */
  it('nao exibe contagem de pendencias no botao do header', () => {
    render(<DigitalSignature />);
    const gatilho = screen.getByRole('button', { name: /Assinatura Digital/i });
    expect(gatilho.textContent ?? '').not.toMatch(/\d/);
  });

  it('nao lista nenhuma solicitacao inventada', () => {
    render(<DigitalSignature />);
    expect(screen.queryByText(/XBZ Brindes/i)).toBeNull();
    expect(screen.queryByText(/PC-2024-0156/i)).toBeNull();
    expect(screen.queryByText(/Assinado em/i)).toBeNull();
    expect(screen.getByText(/Nenhuma solicita[çc][ãa]o de assinatura/i)).toBeTruthy();
  });

  it('a aba de assinar nao oferece confirmacao sem documento pendente', () => {
    render(<DigitalSignature />);
    // Sem solicitacao pendente o formulario de assinatura nao e renderizado:
    // nao existe botao que faca o usuario crer que assinou algo.
    expect(screen.queryByRole('button', { name: /Confirmar Assinatura/i })).toBeNull();
    expect(screen.getByText(/Nenhum documento pendente de assinatura/i)).toBeTruthy();
  });

  it('enviar solicitacao nao diz que mandou e-mail', () => {
    render(<DigitalSignature />);
    const titulos = () => toastSpy.mock.calls.map((c) => String(c[0]?.title ?? ''));
    const descricoes = () => toastSpy.mock.calls.map((c) => String(c[0]?.description ?? ''));
    const enviar = screen.getByRole('button', { name: /Enviar Solicita/i });
    fireEvent.click(enviar);
    expect(titulos().some((t) => /Solicita[çc][ãa]o enviada/i.test(t))).toBe(false);
    expect(descricoes().some((d) => /Email enviado/i.test(d))).toBe(false);
  });

  it('cria a solicitacao em signature_requests quando o formulario esta valido', async () => {
    insertSpy.mockResolvedValue({ error: null });
    render(<DigitalSignature />);
    fireEvent.change(screen.getByLabelText(/Email do Assinante/i), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText(/Nome do Documento/i), { target: { value: 'Contrato 1' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Solicita/i }));
    await waitFor(() => expect(insertSpy).toHaveBeenCalled());
    expect(insertSpy.mock.calls[0][0]).toMatchObject({
      tenant_id: 't1',
      document_name: 'Contrato 1',
      signer_email: 'a@b.com',
    });
  });

  it('nao anuncia nada enviado por e-mail ao criar a solicitacao', async () => {
    insertSpy.mockResolvedValue({ error: null });
    render(<DigitalSignature />);
    fireEvent.change(screen.getByLabelText(/Email do Assinante/i), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText(/Nome do Documento/i), { target: { value: 'C1' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Solicita/i }));
    await waitFor(() => expect(insertSpy).toHaveBeenCalled());
    const descricoes = toastSpy.mock.calls.map((c) => String(c[0]?.description ?? '') + String(c[0]?.title ?? ''));
    expect(descricoes.some((d) => /Email enviado/i.test(d))).toBe(false);
  });

});
