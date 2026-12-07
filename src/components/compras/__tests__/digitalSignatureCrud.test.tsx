import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { DigitalSignature } from '../DigitalSignature';

/**
 * CRUD-13: a tela so criava e assinava. Agora a lista tambem cancela e reenvia
 * (renova o prazo) e a solicitacao feita a partir de Contratos grava contract_id.
 * Estes testes travam o contrato com public.signature_requests.
 */

const toastSpy = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: toastSpy }) }));

type Linha = Record<string, unknown>;

const { state } = vi.hoisted(() => ({
  state: {
    rows: [] as Linha[],
    insert: [] as Linha[],
    updates: [] as { values: Linha; filters: [string, unknown][] }[],
    updateResult: [{ id: 'r1' }] as { id: string }[],
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ order: () => Promise.resolve({ data: state.rows, error: null }) }),
      }),
      insert: (values: Linha) => {
        state.insert.push(values);
        return Promise.resolve({ error: null });
      },
      update: (values: Linha) => {
        const rec = { values, filters: [] as [string, unknown][] };
        state.updates.push(rec);
        const chain: Record<string, unknown> = {
          eq: (col: string, v: unknown) => { rec.filters.push([col, v]); return chain; },
          in: (col: string, v: unknown) => { rec.filters.push([col, v]); return chain; },
          select: () => Promise.resolve({ data: state.updateResult, error: null }),
        };
        return chain;
      },
    }),
    rpc: vi.fn(),
  },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1' }),
}));
vi.mock('@/lib/storageFiles', () => ({ getStorageTenantId: () => Promise.resolve('t1') }));

// Abre o dialogo ao montar para disparar o carregamento da lista.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, onOpenChange }: { children: React.ReactNode; onOpenChange?: (o: boolean) => void }) => {
    useEffect(() => { onOpenChange?.(true); }, [onOpenChange]);
    return <div>{children}</div>;
  },
  DialogTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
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
// Select nativo para o teste conseguir escolher o contrato sem o Radix.
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value?: string; onValueChange?: (v: string) => void; children: React.ReactNode }) => (
    <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
}));

const linha = (over: Linha): Linha => ({
  id: 'r1',
  document_name: 'Contrato X',
  document_type: 'contract',
  status: 'pending',
  signer_name: 'Ana',
  signer_email: 'ana@x.com',
  created_at: '2026-12-01T10:00:00Z',
  signed_at: null,
  expires_at: '2026-12-08T10:00:00Z',
  contract_id: null,
  ...over,
});

describe('DigitalSignature - cancelar, reenviar e vincular contrato', () => {
  beforeEach(() => {
    toastSpy.mockClear();
    state.rows = [];
    state.insert = [];
    state.updates = [];
    state.updateResult = [{ id: 'r1' }];
  });

  it('cancela a solicitacao pendente gravando status rejected so se ainda pendente', async () => {
    state.rows = [linha({})];
    render(<DigitalSignature />);
    fireEvent.click(await screen.findByRole('button', { name: /Cancelar solicita/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Confirmar cancelamento/i }));
    await waitFor(() => expect(state.updates).toHaveLength(1));
    expect(state.updates[0].values).toEqual({ status: 'rejected' });
    expect(state.updates[0].filters).toEqual([['id', 'r1'], ['status', 'pending']]);
    await waitFor(() =>
      expect(toastSpy.mock.calls.some((c) => /Solicita[çc][ãa]o cancelada/.test(String(c[0]?.title)))).toBe(true),
    );
  });

  it('avisa quando a solicitacao ja nao esta pendente em vez de dizer que cancelou', async () => {
    state.rows = [linha({})];
    state.updateResult = [];
    render(<DigitalSignature />);
    fireEvent.click(await screen.findByRole('button', { name: /Cancelar solicita/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Confirmar cancelamento/i }));
    await waitFor(() => expect(toastSpy).toHaveBeenCalled());
    expect(toastSpy.mock.calls.some((c) => /Solicita[çc][ãa]o cancelada/.test(String(c[0]?.title)))).toBe(false);
    expect(toastSpy.mock.calls.some((c) => c[0]?.variant === 'destructive')).toBe(true);
  });

  it('reenviar renova o prazo, reabre a expirada e nao afirma envio de e-mail', async () => {
    state.rows = [linha({ status: 'expired', expires_at: '2026-11-01T10:00:00Z' })];
    render(<DigitalSignature />);
    fireEvent.click(await screen.findByRole('button', { name: /Reenviar/i }));
    await waitFor(() => expect(state.updates).toHaveLength(1));
    const { values, filters } = state.updates[0];
    expect(values.status).toBe('pending');
    expect(new Date(String(values.expires_at)).getTime()).toBeGreaterThan(Date.now());
    expect(filters).toEqual([['id', 'r1'], ['status', ['pending', 'expired']]]);
    await waitFor(() => expect(toastSpy).toHaveBeenCalled());
    const textos = toastSpy.mock.calls.map((c) => `${c[0]?.title} ${c[0]?.description ?? ''}`).join(' ');
    expect(textos).toMatch(/Prazo renovado/);
    expect(textos).toMatch(/n[ãa]o envia e-mail/i);
    expect(textos).not.toMatch(/E-?mail enviado/i);
  });

  it('solicitacao assinada nao oferece cancelar nem reenviar', async () => {
    state.rows = [linha({ status: 'signed', signed_at: '2026-12-02T10:00:00Z' })];
    render(<DigitalSignature />);
    await screen.findByText('Contrato X');
    expect(screen.queryByRole('button', { name: /Cancelar solicita/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reenviar/i })).toBeNull();
  });

  it('solicitacao cancelada aparece como Cancelado e nao oferece acoes', async () => {
    state.rows = [linha({ status: 'rejected' })];
    render(<DigitalSignature />);
    await screen.findByText('Contrato X');
    expect(screen.getByText('Cancelado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reenviar/i })).toBeNull();
  });

  it('grava contract_id quando o contrato e escolhido na solicitacao', async () => {
    render(<DigitalSignature contratos={[{ id: 'c1', label: 'CT-001 - Fornecimento' }]} />);
    const selects = screen.getAllByRole('combobox');
    const contrato = selects.find((s) => within(s).queryByText('Sem contrato'))!;
    fireEvent.change(contrato, { target: { value: 'c1' } });
    fireEvent.change(screen.getByLabelText(/Email do Assinante/i), { target: { value: 'a@b.com' } });
    expect((screen.getByLabelText(/Nome do Documento/i) as HTMLInputElement).value).toBe('CT-001 - Fornecimento');
    fireEvent.click(screen.getByRole('button', { name: /Enviar Solicita/i }));
    await waitFor(() => expect(state.insert).toHaveLength(1));
    expect(state.insert[0]).toMatchObject({ contract_id: 'c1', document_type: 'contract', signer_email: 'a@b.com' });
  });

  it('sem contrato escolhido grava contract_id nulo', async () => {
    render(<DigitalSignature contratos={[{ id: 'c1', label: 'CT-001 - Fornecimento' }]} />);
    fireEvent.change(screen.getByLabelText(/Email do Assinante/i), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText(/Nome do Documento/i), { target: { value: 'Doc' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Solicita/i }));
    await waitFor(() => expect(state.insert).toHaveLength(1));
    expect(state.insert[0].contract_id).toBeNull();
  });

  it('mostra o contrato vinculado na lista', async () => {
    state.rows = [linha({ contract_id: 'c1' })];
    render(<DigitalSignature contratos={[{ id: 'c1', label: 'CT-001 - Fornecimento' }]} />);
    expect(await screen.findByText(/Contrato: CT-001 - Fornecimento/)).toBeTruthy();
  });
});
