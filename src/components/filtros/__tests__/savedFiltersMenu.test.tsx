import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

/**
 * `public.saved_filters` nasceu completa no banco (4 policies por auth.uid(), unico por
 * (user_id, entity_type, name), indice parcial de is_default) e nunca teve tela: o usuario
 * refazia os mesmos filtros toda vez. Este teste prova salvar, aplicar, padrao e apagar.
 */

const h = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  erro: null as { message: string } | null,
  upsert: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  usuario: { id: 'u1' } as { id: string } | null,
}));

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: h.usuario }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            order: () => ({ order: () => Promise.resolve({ data: h.linhas, error: h.erro }) }),
          }),
        }),
      }),
      upsert: (valores: unknown, opts: unknown) => {
        h.upsert(tabela, valores, opts);
        return Promise.resolve({ error: null });
      },
      update: (valores: unknown) => {
        h.update(valores);
        return {
          eq: (c1: string, v1: string) => ({
            eq: (c2: string, v2: string) => {
              h.update.mock.calls[h.update.mock.calls.length - 1].push([c1, v1], [c2, v2]);
              return Promise.resolve({ error: null });
            },
            then: (res: (r: { error: null }) => unknown) => res({ error: null }),
          }),
        };
      },
      delete: () => ({
        eq: (c1: string, v1: string) => ({
          eq: () => {
            h.del(c1, v1);
            return Promise.resolve({ error: null });
          },
        }),
      }),
    }),
  },
}));

import { SavedFiltersMenu } from '../SavedFiltersMenu';

const filtro = (o: Record<string, unknown> = {}) => ({
  id: 'f1',
  name: 'Urgentes',
  filters: { statusFilter: 'pendente', searchTerm: 'nota' },
  is_default: false,
  updated_at: '2026-12-16T10:00:00Z',
  ...o,
});

const aplicados: Record<string, unknown>[] = [];

/**
 * O Radix abre o `DropdownMenu` no `pointerdown`, nao no `click` — o jsdom nao emite
 * um a partir do outro, entao o teste precisa dos dois (mesmo padrao de
 * `src/components/compras/__tests__/fornecedorModalRamos.test.tsx`).
 */
async function abrirMenu() {
  const gatilho = await screen.findByTestId('filtros-salvos-solicitacoes');
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false, pointerType: 'mouse' });
  fireEvent.click(gatilho);
  return gatilho;
}

const montar = (props: Partial<React.ComponentProps<typeof SavedFiltersMenu>> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SavedFiltersMenu
        entityType="solicitacoes"
        takeSnapshot={() => ({ statusFilter: 'aprovada', searchTerm: 'x' })}
        applySnapshot={(v) => aplicados.push(v)}
        {...props}
      />
    </QueryClientProvider>,
  );

describe('filtros salvos (saved_filters)', () => {
  beforeEach(() => {
    h.linhas = [];
    h.erro = null;
    h.usuario = { id: 'u1' };
    h.upsert.mockReset();
    h.update.mockReset();
    h.del.mockReset();
    aplicados.length = 0;
  });

  it('sem conta nao mostra o menu (a policy e por auth.uid())', () => {
    h.usuario = null;
    const { container } = montar();
    expect(container).toBeEmptyDOMElement();
  });

  it('lista os filtros do usuario e aplica o escolhido na tela', async () => {
    h.linhas = [filtro(), filtro({ id: 'f2', name: 'Do mes', is_default: true })];
    montar();
    await abrirMenu();
    expect(await screen.findByText('Urgentes')).toBeInTheDocument();
    expect(screen.getByText('padrão')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Urgentes'));
    expect(aplicados).toHaveLength(1);
    expect(aplicados[0]).toEqual({ statusFilter: 'pendente', searchTerm: 'nota' });
  });

  it('sem nenhum filtro salvo diz isso em vez de menu vazio', async () => {
    montar();
    await abrirMenu();
    expect(await screen.findByText('Nenhum filtro salvo ainda')).toBeInTheDocument();
  });

  it('salva os filtros da tela com nome, por upsert na chave unica da tabela', async () => {
    montar();
    await abrirMenu();
    fireEvent.click(await screen.findByText('Salvar filtros atuais'));
    fireEvent.change(await screen.findByLabelText('Nome do filtro'), { target: { value: '  Meus urgentes  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(h.upsert).toHaveBeenCalled());
    const [tabela, valores, opts] = h.upsert.mock.calls[0];
    expect(tabela).toBe('saved_filters');
    expect(valores).toMatchObject({
      user_id: 'u1',
      entity_type: 'solicitacoes',
      name: 'Meus urgentes',
      filters: { statusFilter: 'aprovada', searchTerm: 'x' },
    });
    expect(opts).toEqual({ onConflict: 'user_id,entity_type,name' });
  });

  it('nome vazio nao grava nada', async () => {
    montar();
    await abrirMenu();
    fireEvent.click(await screen.findByText('Salvar filtros atuais'));
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(h.upsert).not.toHaveBeenCalled();
  });

  it('marcar padrao zera o padrao dos outros antes de ligar este', async () => {
    h.linhas = [filtro()];
    montar();
    await abrirMenu();
    fireEvent.click(await screen.findByLabelText('Usar Urgentes como padrão'));
    await waitFor(() => expect(h.update.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(h.update.mock.calls[0][0]).toEqual({ is_default: false });
    expect(h.update.mock.calls[1][0]).toEqual({ is_default: true });
  });

  it('apaga o filtro escolhido', async () => {
    h.linhas = [filtro()];
    montar();
    await abrirMenu();
    fireEvent.click(await screen.findByLabelText('Apagar Urgentes'));
    await waitFor(() => expect(h.del).toHaveBeenCalledWith('id', 'f1'));
  });

  it('aplica o padrao uma unica vez ao abrir a tela sem filtro em uso', async () => {
    h.linhas = [filtro({ id: 'f2', name: 'Do mes', is_default: true, filters: { statusFilter: 'todas' } })];
    const { rerender } = montar({ aplicarPadraoAoAbrir: true });
    await waitFor(() => expect(aplicados).toHaveLength(1));
    expect(aplicados[0]).toEqual({ statusFilter: 'todas' });
    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SavedFiltersMenu
          entityType="solicitacoes"
          takeSnapshot={() => ({})}
          applySnapshot={(v) => aplicados.push(v)}
          aplicarPadraoAoAbrir
        />
      </QueryClientProvider>,
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(aplicados).toHaveLength(1);
  });

  it('com filtro em uso o padrao NAO atropela o que o usuario ja filtrou', async () => {
    h.linhas = [filtro({ id: 'f2', name: 'Do mes', is_default: true })];
    montar({ aplicarPadraoAoAbrir: false });
    await new Promise((r) => setTimeout(r, 20));
    expect(aplicados).toHaveLength(0);
  });

  it('erro de leitura aparece no menu', async () => {
    h.erro = { message: 'permission denied' };
    montar();
    await abrirMenu();
    expect(await screen.findByText(/Não foi possível ler seus filtros salvos/)).toBeInTheDocument();
  });
});
