import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import QualificacaoFornecedores from '@/pages/qualificacao/QualificacaoFornecedores';

const estado = vi.hoisted(() => ({
  papeis: ['admin'] as string[],
  scores: [] as Record<string, unknown>[],
  atualizacoes: [] as { tabela: string; campos: Record<string, unknown>; id: unknown }[],
  linhasAfetadas: [{ id: 'score-1' }] as { id: string }[],
  toastErro: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const criar = (tabela: string) => {
    let campos: Record<string, unknown> | null = null;
    let id: unknown;
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'in', 'order', 'limit']) b[m] = () => b;
    b.update = (c: Record<string, unknown>) => {
      campos = c;
      return b;
    };
    b.eq = (col: string, v: unknown) => {
      if (col === 'id') id = v;
      return b;
    };
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
      if (campos) {
        estado.atualizacoes.push({ tabela, campos, id });
        return Promise.resolve({ data: estado.linhasAfetadas, error: null }).then(ok, err);
      }
      const dados =
        tabela === 'supplier_qualification_scores'
          ? estado.scores
          : tabela === 'fornecedores'
            ? [{ id: 'forn-1', razao_social: 'Gráfica Alfa', nome_fantasia: 'Alfa', codigo: 'A1', tipo: 'x', status: 'ativo' }]
            : tabela === 'profiles'
              ? [{ user_id: 'user-9', full_name: 'Maria Coordenadora', display_name: null, email: null }]
              : [];
      return Promise.resolve({ data: dados, error: null }).then(ok, err);
    };
    return b;
  };
  return { supabase: { from: (t: string) => criar(t) } };
});

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: (m: string) => estado.toastOk(m), error: (m: string) => estado.toastErro(m), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    hasRole: (r: string | string[]) => (Array.isArray(r) ? r : [r]).some((x) => estado.papeis.includes(x)),
  }),
}));

vi.mock('@/components/compras/QualificationHistoryTimeline', () => ({ QualificationHistoryTimeline: () => null }));

const scoreBase = {
  id: 'score-1',
  fornecedor_id: 'forn-1',
  overall_score: 50,
  document_score: 50,
  compliance_score: 50,
  expiry_score: 50,
  qualification_status: 'pending',
  documents_approved: 1,
  documents_pending: 0,
  documents_expired: 0,
  documents_rejected: 3,
  next_expiry_date: null,
  blocked_reason: null,
  blocked_at: null,
  blocked_by: null,
};

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <QualificacaoFornecedores />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Qualificação: bloqueio de fornecedor', () => {
  beforeEach(() => {
    estado.papeis = ['admin'];
    estado.scores = [{ ...scoreBase }];
    estado.atualizacoes = [];
    estado.linhasAfetadas = [{ id: 'score-1' }];
    estado.toastErro.mockClear();
    estado.toastOk.mockClear();
  });

  it('mostra a contagem de documentos rejeitados', async () => {
    renderizar();
    expect(await screen.findByText(/3 rejeitados/)).toBeInTheDocument();
  });

  it('exige motivo e grava motivo, data e usuário ao bloquear', async () => {
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /^Bloquear$/ }));

    const confirmar = screen.getByRole('button', { name: /Confirmar bloqueio/ });
    expect(confirmar).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Motivo do bloqueio'), { target: { value: '  Certidão vencida e não regularizada ' } });
    expect(confirmar).toBeEnabled();
    fireEvent.click(confirmar);

    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    const [u] = estado.atualizacoes;
    expect(u.tabela).toBe('supplier_qualification_scores');
    expect(u.id).toBe('score-1');
    expect(u.campos.blocked_reason).toBe('Certidão vencida e não regularizada');
    expect(u.campos.blocked_by).toBe('user-1');
    expect(Number.isNaN(Date.parse(String(u.campos.blocked_at)))).toBe(false);
    await waitFor(() => expect(estado.toastOk).toHaveBeenCalledWith('Fornecedor bloqueado'));
  });

  it('exibe motivo, data e quem bloqueou, e desbloqueia zerando os três campos', async () => {
    estado.scores = [
      { ...scoreBase, blocked_reason: 'Fraude documental', blocked_at: '2026-12-01T12:00:00.000Z', blocked_by: 'user-9' },
    ];
    renderizar();

    expect(await screen.findByText('Fraude documental')).toBeInTheDocument();
    expect(screen.getByText('Bloqueado')).toBeInTheDocument();
    expect(await screen.findByText(/por Maria Coordenadora/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desbloquear/ }));
    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    expect(estado.atualizacoes[0].campos).toEqual({ blocked_reason: null, blocked_at: null, blocked_by: null });
  });

  it('não oferece bloquear a quem a RLS não deixa escrever (comprador)', async () => {
    estado.papeis = ['buyer'];
    renderizar();
    await screen.findByText(/3 rejeitados/);
    expect(screen.queryByRole('button', { name: /^Bloquear$/ })).not.toBeInTheDocument();
  });

  it('avisa erro (e não sucesso) quando a RLS barra a escrita sem erro (0 linhas)', async () => {
    estado.linhasAfetadas = [];
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /^Bloquear$/ }));
    fireEvent.change(screen.getByLabelText('Motivo do bloqueio'), { target: { value: 'Motivo qualquer válido' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar bloqueio/ }));

    await waitFor(() => expect(estado.toastErro).toHaveBeenCalled());
    expect(estado.toastOk).not.toHaveBeenCalled();
  });
});
