import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SourcingPipeline from '../SourcingPipeline';

const h = vi.hoisted(() => ({
  projetos: [] as unknown[],
  savings: [] as unknown[],
  papel: 'admin',
  operacoes: [] as { op: string; tabela: string; valores?: unknown; id?: string }[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    organizationId: 'org-1',
    tenantId: 'ten-1',
    hasRole: (r: string | string[]) => (Array.isArray(r) ? r : [r]).includes(h.papel),
  }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      let op = 'select';
      let valores: unknown;
      let id: string | undefined;
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.order = () => c;
      c.eq = (_col: string, v: string) => { id = v; return c; };
      c.update = (v: unknown) => { op = 'update'; valores = v; return c; };
      c.delete = () => { op = 'delete'; return c; };
      c.insert = (v: unknown) => { op = 'insert'; valores = v; return c; };
      c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => {
        if (op === 'select') {
          const data = tabela === 'sourcing_projects' ? h.projetos : tabela === 'savings_tracker' ? h.savings : [];
          return Promise.resolve({ data, error: null }).then(ok, ko);
        }
        h.operacoes.push({ op, tabela, valores, id });
        return Promise.resolve({ data: [{ id: id ?? 'novo' }], error: null }).then(ok, ko);
      };
      return c;
    },
  },
}));

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SourcingPipeline />
    </QueryClientProvider>,
  );
}

const projeto = (extra: Record<string, unknown> = {}) => ({
  id: 'p1', title: 'Embalagens 2027', status: 'planning', category_id: null,
  estimated_spend: 1000, target_saving_pct: 10, description: null, categorias: null, ...extra,
});
const saving = (extra: Record<string, unknown> = {}) => ({
  id: 's1', title: 'Frete', type: 'negotiated', project_id: null, baseline_value: 100,
  negotiated_value: 80, actual_saving: 20, realized_date: null, validated_by_finance: false, ...extra,
});

beforeEach(() => {
  h.projetos = [];
  h.savings = [];
  h.papel = 'admin';
  h.operacoes = [];
  vi.clearAllMocks();
});
afterEach(() => cleanup());

describe('CRUD do Pipeline de Sourcing', () => {
  it('admin ve os botoes de criar; leitor nao', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /Novo projeto de sourcing/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Registrar saving realizado/ })).toBeTruthy();
    cleanup();

    h.papel = 'viewer';
    h.projetos = [projeto()];
    renderPage();
    expect(await screen.findByText('Embalagens 2027')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Novo projeto de sourcing/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar projeto/ })).toBeNull();
  });

  it('o botao abre o formulario de projeto novo', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Novo projeto de sourcing/ }));

    expect(await screen.findByLabelText('Título')).toBeTruthy();
    expect(screen.getByLabelText(/Meta de saving/)).toBeTruthy();
  });

  it('formulario invalido nao grava e avisa o motivo', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Novo projeto de sourcing/ }));
    await screen.findByLabelText('Título');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(h.toast.error).toHaveBeenCalledWith(expect.stringMatching(/título/i));
    expect(h.operacoes).toEqual([]);
  });

  it('formulario valido grava o projeto novo com tenant', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Novo projeto de sourcing/ }));
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Frete 2027' } });
    fireEvent.change(screen.getByLabelText(/Meta de saving/), { target: { value: '8,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(h.operacoes).toHaveLength(1));
    expect(h.operacoes[0]).toMatchObject({
      op: 'insert',
      tabela: 'sourcing_projects',
      valores: { title: 'Frete 2027', status: 'backlog', target_saving_pct: 8.5, tenant_id: 'ten-1' },
    });
  });

  it('arquivar grava status cancelled pelo id do projeto', async () => {
    h.projetos = [projeto()];
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Arquivar projeto Embalagens 2027/ }));

    await waitFor(() => expect(h.operacoes).toHaveLength(1));
    expect(h.operacoes[0]).toMatchObject({ op: 'update', tabela: 'sourcing_projects', valores: { status: 'cancelled' }, id: 'p1' });
  });

  it('projeto arquivado mostra o selo e oferece reativar', async () => {
    h.projetos = [projeto({ status: 'cancelled' })];
    renderPage();

    expect(await screen.findByText('Arquivado')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reativar projeto Embalagens 2027/ })).toBeTruthy();
  });

  it('lista todos os projetos, nao so os 5 primeiros', async () => {
    h.projetos = Array.from({ length: 7 }, (_, i) => projeto({ id: `p${i}`, title: `Projeto ${i}` }));
    renderPage();

    expect(await screen.findByText('Projeto 6')).toBeTruthy();
  });

  it('saving validado pelo Finance fica travado; pendente pode editar e excluir', async () => {
    h.savings = [saving(), saving({ id: 's2', title: 'Validado', validated_by_finance: true })];
    renderPage();

    expect(await screen.findByRole('button', { name: /Editar saving Frete/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Excluir saving Frete/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Editar saving Validado/ })).toBeNull();
    expect(screen.getByText(/Validado — travado/)).toBeTruthy();
  });

  it('excluir saving pede confirmacao e apaga pelo id', async () => {
    h.savings = [saving()];
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Excluir saving Frete/ }));
    expect(h.operacoes).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(h.operacoes).toHaveLength(1));
    expect(h.operacoes[0]).toMatchObject({ op: 'delete', tabela: 'savings_tracker', id: 's1' });
  });
});
