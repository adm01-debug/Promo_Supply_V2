import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useSLASettings } from '@/stores/slaSettingsStore';
import { SLASettingsPanel } from '../SLASettingsPanel';

const banco = vi.hoisted(() => ({
  leitura: { data: null as unknown, error: null as { message: string } | null },
  upsert: vi.fn(),
  papel: 'admin',
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve(banco.leitura) }) }),
      upsert: (...args: unknown[]) => {
        banco.upsert(...args);
        return Promise.resolve({ error: null });
      },
    }),
  },
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: null,
    tenantId: 't1',
    organizationId: 'o1',
    hasRole: (papeis: string[]) => papeis.includes(banco.papel),
  }),
}));
vi.mock('@/hooks/useSupplierSlaConfig', () => {
  const vazio = {};
  return {
    useSupplierSlaConfig: () => ({ config: vazio, saveConfig: () => Promise.resolve(true), error: null }),
  };
});
vi.mock('../sla-settings/SupplierThresholdConfig', () => ({ SupplierThresholdConfig: () => null }));

// O Slider do Radix mede o proprio tamanho; o jsdom nao tem ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const abrir = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SLASettingsPanel />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button'));
};

const campo = (id: string) => document.getElementById(id) as HTMLInputElement;

describe('SLASettingsPanel - limites da empresa', () => {
  beforeEach(() => {
    useSLASettings.getState().resetToDefaults();
    banco.upsert.mockClear();
    banco.leitura = { data: { warning_days: 7, critical_days: 2 }, error: null };
    banco.papel = 'admin';
  });

  it('le os limites do banco, espelha no store e grava o que foi alterado', async () => {
    abrir();
    await waitFor(() => expect(campo('warning').value).toBe('7'));
    expect(useSLASettings.getState().settings.criticalThresholdDays).toBe(2);

    fireEvent.change(campo('warning'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() =>
      expect(banco.upsert).toHaveBeenCalledWith(
        { tenant_id: 't1', warning_days: 9, critical_days: 2 },
        { onConflict: 'tenant_id' },
      ),
    );
  });

  it('apagar o campo deixa vazio, e vazio ou zero nao sao trocados por 1 sozinhos', async () => {
    abrir();
    await waitFor(() => expect(campo('warning').value).toBe('7'));

    fireEvent.change(campo('warning'), { target: { value: '' } });
    expect(campo('warning').value).toBe('');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('NaN');
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    fireEvent.change(campo('warning'), { target: { value: '0' } });
    fireEvent.change(campo('critical'), { target: { value: '0' } });
    expect(campo('warning').value).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(banco.upsert).not.toHaveBeenCalled();
  });

  it('com erro de leitura avisa, trava os campos e nao sobrescreve o banco', async () => {
    banco.leitura = { data: null, error: { message: 'falhou' } };
    abrir();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    expect(campo('warning')).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(banco.upsert).not.toHaveBeenCalled();
  });

  it('quem nao e admin nem coordenador so le', async () => {
    banco.papel = 'buyer';
    abrir();
    await waitFor(() => expect(campo('warning').value).toBe('7'));
    expect(campo('warning')).toBeDisabled();
  });
});
