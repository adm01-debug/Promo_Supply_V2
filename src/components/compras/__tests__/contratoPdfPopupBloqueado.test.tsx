import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ContractDetailsModal } from '../ContractDetailsModal';
import type { Contract } from '@/types/contract';
import { toast } from '@/lib/feedbackToast';

/**
 * QA J12-16: o `toast.success("PDF gerado com sucesso!")` estava FORA do
 * `if (printWindow)`. Com o bloqueador de pop-up ativo, `window.open` devolve
 * null, nada abre -- e o usuario lia "PDF gerado com sucesso!", acreditando ter
 * impresso o contrato.
 *
 * Os mocks de Dialog/Tabs renderizam todo o conteudo de uma vez para alcancar o
 * botao sem depender do Radix no jsdom, no mesmo padrao de
 * contratoAbasItensDocs.test.tsx.
 */

const invokeMock = vi.fn(async () => ({ data: { html: '<html><body>contrato</body></html>' }, error: null }));

vi.mock('@/integrations/supabase/client', () => {
  const tabela = () => {
    const api: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'insert']) api[m] = () => api;
    (api as { then: unknown }).then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(res, rej);
    return api;
  };
  return {
    supabase: {
      from: () => tabela(),
      storage: { from: () => ({ upload: vi.fn() }) },
      functions: { invoke: (...args: unknown[]) => invokeMock(...(args as [])) },
    },
  };
});

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', hasRole: () => true }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const contrato = {
  id: 'c1',
  contract_number: 'CT-2026-001',
  title: 'Contrato de fornecimento',
  description: null,
  supplier_id: 's1',
  supplier_name: 'Fornecedor Teste',
  contract_type: 'supply',
  status: 'active',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  total_value: 250,
  payment_terms: '30 dias',
  renewal_type: 'manual',
  renewal_notice_days: 30,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
} as Contract;

const abrir = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, 'open', { value: abrir, writable: true, configurable: true });
  Object.defineProperty(URL, 'createObjectURL', { value: () => 'blob:fake', writable: true, configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), writable: true, configurable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function clicarGerarPdf() {
  render(<ContractDetailsModal open onOpenChange={() => {}} contract={contrato} />);
  const botao = await screen.findByRole('button', { name: /Exportar PDF/i });
  fireEvent.click(botao);
}

describe('ContractDetailsModal — PDF com pop-up bloqueado (QA J12-16)', () => {
  it('nao diz que gerou quando o navegador bloqueia a janela', async () => {
    abrir.mockReturnValue(null);
    await clicarGerarPdf();
    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(String((toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0])).toMatch(/bloqueou a janela/i);
  });

  it('diz que gerou quando a janela abre', async () => {
    abrir.mockReturnValue({ print: vi.fn(), close: vi.fn() });
    await clicarGerarPdf();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
  });
});
