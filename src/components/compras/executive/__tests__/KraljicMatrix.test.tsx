import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KraljicMatrix } from '../KraljicMatrix';

const h = vi.hoisted(() => ({
  linhas: [] as unknown[],
  papel: 'admin' as string,
  operacoes: [] as { op: string; tabela: string; valores?: unknown; id?: string }[],
  afetadas: [{ id: 'e1' }] as { id: string }[],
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
      const resolver = () => {
        if (op === 'select') {
          return { data: tabela === 'categorias' ? [{ id: 'cat-1', nome: 'Embalagens' }] : h.linhas, error: null };
        }
        h.operacoes.push({ op, tabela, valores, id });
        return { data: h.afetadas, error: null };
      };
      for (const m of ['select', 'eq', 'order']) c[m] = () => c;
      c.insert = (v: unknown) => { op = 'insert'; valores = v; return c; };
      c.update = (v: unknown) => { op = 'update'; valores = v; return c; };
      c.delete = () => { op = 'delete'; return c; };
      c.eq = (_col: string, v: string) => { id = v; return c; };
      c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resolver()).then(ok, ko);
      return c;
    },
  },
}));

function renderMatriz() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KraljicMatrix />
    </QueryClientProvider>,
  );
}

const estrategia = {
  id: 'e1',
  categoria_id: 'cat-1',
  kraljic_quadrant: 'strategic',
  spend_impact: 'high',
  risk_level: 'critical',
  strategy_description: 'parceria',
  categorias: { nome: 'Embalagens' },
};

beforeEach(() => {
  h.linhas = [];
  h.papel = 'admin';
  h.operacoes = [];
  h.afetadas = [{ id: 'e1' }];
  vi.clearAllMocks();
});
afterEach(() => cleanup());

describe('Matriz de Kraljic sem dados fixos', () => {
  it('sem linhas no banco mostra estado vazio e nenhuma categoria inventada', async () => {
    renderMatriz();

    expect(await screen.findByText(/Nenhuma categoria posicionada/)).toBeTruthy();
    for (const falso of ['Matéria Prima A', 'Energia Elétrica', 'Material de Escritório', 'Hardware/TI']) {
      expect(screen.queryByText(falso)).toBeNull();
    }
    expect(screen.queryByText(/Portfólio equilibrado/)).toBeNull();
  });

  it('admin ve o CTA de cadastro; quem nao escreve so ve a orientacao', async () => {
    renderMatriz();
    expect(await screen.findByRole('button', { name: /Cadastrar a primeira estratégia/ })).toBeTruthy();
    cleanup();

    h.papel = 'viewer';
    renderMatriz();
    expect(await screen.findByText(/Peça a um administrador/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Nova estratégia/ })).toBeNull();
  });

  it('mostra a categoria real no quadrante do banco', async () => {
    h.linhas = [estrategia];
    renderMatriz();

    expect(await screen.findByText('Embalagens')).toBeTruthy();
    expect(screen.queryByText(/Nenhuma categoria posicionada/)).toBeNull();
  });

  it('clicar na categoria abre a edicao com os valores do banco', async () => {
    h.linhas = [estrategia];
    renderMatriz();

    fireEvent.click(await screen.findByRole('button', { name: /Editar estratégia de Embalagens/ }));

    expect(await screen.findByText('Editar estratégia da categoria')).toBeTruthy();
    expect((screen.getByLabelText(/Estratégia \(opcional\)/) as HTMLTextAreaElement).value).toBe('parceria');
    expect(screen.getByRole('button', { name: /Remover da matriz/ })).toBeTruthy();
  });

  it('remover a estrategia apaga a linha pelo id', async () => {
    h.linhas = [estrategia];
    renderMatriz();

    fireEvent.click(await screen.findByRole('button', { name: /Editar estratégia de Embalagens/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Remover da matriz/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Remover$/ }));

    await waitFor(() =>
      expect(h.operacoes).toContainEqual({ op: 'delete', tabela: 'category_strategies', valores: undefined, id: 'e1' }),
    );
  });

  it('RLS que filtra em silencio nao anuncia sucesso', async () => {
    h.linhas = [estrategia];
    h.afetadas = [];
    renderMatriz();

    fireEvent.click(await screen.findByRole('button', { name: /Editar estratégia de Embalagens/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Remover da matriz/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Remover$/ }));

    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Sem permissão para excluir esta estratégia'));
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
