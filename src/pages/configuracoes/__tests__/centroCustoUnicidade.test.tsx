import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

// cost_centers.code e unico POR EMPRESA (uq_cost_centers_tenant_code), mas a RLS e
// por grupo: a pre-checagem enxerga centros de outras empresas do grupo e por isso
// tem de filtrar `tenant_id`. O mock abaixo aplica os `.eq()` recebidos sobre
// `h.linhas`, entao o teste prova o filtro pelo resultado, nao por spy.

const h = vi.hoisted(() => ({
  linhas: [] as Array<{ id: string; name: string; code: string; tenant_id: string }>,
  filtros: [] as Array<[string, unknown]>,
  atualizados: [] as Array<Record<string, unknown>>,
  erroInsert: null as unknown,
  inseridos: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/features/layout/components/MainLayout', () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/features/layout/transitions', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({
    costCenters: [{ id: 'cc-1', name: 'Marketing', code: 'CC-001', is_active: true, tenant_id: 'tenant-1' }],
    loadingCostCenters: false,
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'admin@empresa.com' },
    tenantId: 'tenant-1',
    organizationId: 'org-1',
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => Promise.resolve({ data: [], error: null }),
        eq: (coluna: string, valor: unknown) => {
          const filtros: Array<[string, unknown]> = [[coluna, valor]];
          const consulta = {
            eq: (c: string, v: unknown) => {
              filtros.push([c, v]);
              return consulta;
            },
            maybeSingle: () => {
              h.filtros = filtros;
              const achadas = h.linhas.filter((l) =>
                filtros.every(([c, v]) => (l as Record<string, unknown>)[c] === v),
              );
              return Promise.resolve({ data: achadas[0] ?? null, error: null });
            },
          };
          return consulta;
        },
      }),
      insert: (payload: Record<string, unknown>) => {
        h.inseridos.push(payload);
        return Promise.resolve({ data: null, error: h.erroInsert });
      },
      update: (payload: Record<string, unknown>) => {
        h.atualizados.push(payload);
        return { eq: () => Promise.resolve({ data: null, error: null }) };
      },
      delete: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
    }),
  },
}));

import { toast } from '@/lib/feedbackToast';
import ConfiguracoesCentroCusto from '../ConfiguracoesCentroCusto';

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ConfiguracoesCentroCusto />
    </QueryClientProvider>,
  );
}

async function preencherESalvar(nome: string, codigo: string) {
  fireEvent.click(screen.getByRole('button', { name: /Novo Centro de Custo/i }));
  fireEvent.change(await screen.findByPlaceholderText('Ex: Marketing'), { target: { value: nome } });
  fireEvent.change(screen.getByPlaceholderText('Ex: CC-001'), { target: { value: codigo } });
  fireEvent.click(screen.getByRole('button', { name: /Criar Centro de Custo/i }));
}

describe('ConfiguracoesCentroCusto · codigo unico por empresa', () => {
  beforeEach(() => {
    h.linhas = [];
    h.filtros = [];
    h.atualizados.length = 0;
    h.erroInsert = null;
    h.inseridos.length = 0;
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
  });
  afterEach(() => cleanup());

  it('barra o codigo ja usado na mesma empresa e diz qual centro de custo o usa', async () => {
    h.linhas = [{ id: 'cc-1', name: 'Marketing', code: 'CC-001', tenant_id: 'tenant-1' }];

    montar();
    await preencherESalvar('Marketing 2', 'CC-001');

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(h.inseridos).toHaveLength(0);
    const mensagem = vi.mocked(toast.error).mock.calls[0][0] as string;
    expect(mensagem).toContain('CC-001');
    expect(mensagem).toContain('Marketing');
    expect(h.filtros).toContainEqual(['tenant_id', 'tenant-1']);
  });

  it('nao barra o mesmo codigo quando ele pertence a outra empresa do grupo', async () => {
    h.linhas = [{ id: 'cc-9', name: 'Marketing', code: 'CC-001', tenant_id: 'tenant-2' }];

    montar();
    await preencherESalvar('Marketing 2', 'CC-001');

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Centro de custo criado'));
    expect(toast.error).not.toHaveBeenCalled();
    expect(h.inseridos).toHaveLength(1);
    expect(h.inseridos[0].tenant_id).toBe('tenant-1');
  });

  async function abrirEdicaoDoCC001() {
    const linha = screen.getByText('CC-001', { selector: 'td' }).closest('tr') as HTMLElement;
    fireEvent.click(linha.querySelectorAll('button')[1]);
    return screen.findByRole('button', { name: /Salvar Alterações/i });
  }

  it('a edicao nao se auto-bloqueia pelo proprio codigo e filtra pelo tenant do registro', async () => {
    h.linhas = [{ id: 'cc-1', name: 'Marketing', code: 'CC-001', tenant_id: 'tenant-1' }];

    montar();
    fireEvent.click(await abrirEdicaoDoCC001());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Centro de custo atualizado'));
    expect(toast.error).not.toHaveBeenCalled();
    expect(h.atualizados).toHaveLength(1);
    expect(h.filtros).toContainEqual(['tenant_id', 'tenant-1']);
  });

  it('a edicao barra o codigo que ja e de outro centro da mesma empresa', async () => {
    h.linhas = [{ id: 'cc-2', name: 'Vendas', code: 'CC-002', tenant_id: 'tenant-1' }];

    montar();
    const salvar = await abrirEdicaoDoCC001();
    fireEvent.change(screen.getByPlaceholderText('Ex: CC-001'), { target: { value: 'CC-002' } });
    fireEvent.click(salvar);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(h.atualizados).toHaveLength(0);
    expect(vi.mocked(toast.error).mock.calls[0][0] as string).toContain('Vendas');
  });

  it('traduz o 23505 quando o codigo existe em outra empresa', async () => {
    h.erroInsert = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "uq_cost_centers_tenant_code"',
      details: 'Key (tenant_id, code)=(tenant-1, CC-009) already exists.',
    };

    montar();
    await preencherESalvar('Operacoes', 'CC-009');

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(h.inseridos).toHaveLength(1);
    const mensagem = vi.mocked(toast.error).mock.calls[0][0] as string;
    expect(mensagem).toContain('CC-009');
    expect(mensagem).not.toContain('duplicate key');
  });

  it('cria o centro de custo quando o codigo esta livre', async () => {
    montar();
    await preencherESalvar('Operacoes', 'CC-009');

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Centro de custo criado'));
    expect(h.inseridos).toHaveLength(1);
    expect(h.inseridos[0].code).toBe('CC-009');
    expect(h.inseridos[0].name).toBe('Operacoes');
    expect(h.inseridos[0].tenant_id).toBe('tenant-1');
  });
});