import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A tela chamava `functions.invoke('system-simulation')` sem corpo: a edge caia
// nos proprios padroes (100 iteracoes x 3 cenarios = 300 chamadas, 100 pagas de
// IA) e nada confirmava o clique. Estes testes provam que o clique abre a
// confirmacao e que o disparo leva corpo explicito.
const invoke = vi.fn();
const del = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    from: () => ({
      select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }) }),
      delete: () => ({ lt: (...args: unknown[]) => del(...args) }),
    }),
  },
}));

vi.mock('@/components/admin/telemetry/TelemetryCharts', () => ({ TelemetryCharts: () => null }));
vi.mock('@/components/admin/telemetry/AppLogsView', () => ({ AppLogsView: () => null }));
vi.mock('@/components/admin/telemetry/SystemAlertsView', () => ({ SystemAlertsView: () => null }));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

import AdminTelemetria from '../AdminTelemetria';

const renderizar = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminTelemetria />
    </QueryClientProvider>,
  );
};

describe('AdminTelemetria: confirmacao antes de gastar em producao', () => {
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue({ data: { summary: { total: 0, success: 0, error: 0, avgDuration: '0ms', details: [] } }, error: null });
    del.mockReset();
    del.mockResolvedValue({ error: null });
  });

  afterEach(() => vi.clearAllMocks());

  it('o clique no botao NAO dispara a simulacao: abre a confirmacao', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-simulacao'));

    expect(await screen.findByText(/Rodar a simulação de estresse em produção\?/)).toBeTruthy();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('a confirmacao diz quantas chamadas e quantas sao pagas', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-simulacao'));

    const texto = (await screen.findByTestId('confirmacao-simulacao')).textContent ?? '';
    expect(texto).toContain('30 chamada(s)');
    expect(texto).toContain('10 são chamadas pagas de modelo de IA');
  });

  it('so apos confirmar a edge e chamada, e com corpo explicito', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-simulacao'));
    fireEvent.click(await screen.findByRole('button', { name: 'Rodar agora' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(invoke).toHaveBeenCalledWith('system-simulation', {
      body: { iterations: 10, scenarios: ['negotiation', 'workflow', 'erp'], validate_contracts: true, mode: 'normal' },
    });
  });

  it('desmarcar o cenario pago tira a chamada de IA do disparo', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-simulacao'));
    fireEvent.click(await screen.findByLabelText(/Negociação \(IA\)/));
    fireEvent.click(screen.getByRole('button', { name: 'Rodar agora' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    const corpo = (invoke.mock.calls[0][1] as { body: { scenarios: string[] } }).body;
    expect(corpo.scenarios).toEqual(['workflow', 'erp']);
  });

  it('cancelar a confirmacao nao dispara nada', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-simulacao'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByTestId('confirmacao-simulacao')).toBeNull());
    expect(invoke).not.toHaveBeenCalled();
  });

  it('o DELETE da telemetria tambem pede confirmacao antes de apagar', async () => {
    renderizar();
    fireEvent.click(screen.getByTestId('abrir-confirmacao-limpeza'));

    expect(await screen.findByText(/Apagar a telemetria com mais de 7 dias\?/)).toBeTruthy();
    expect(del).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(del).toHaveBeenCalledTimes(1));
  });
});
