import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import QualificacaoFornecedores from '@/pages/qualificacao/QualificacaoFornecedores';

const estado = vi.hoisted(() => ({
  papeis: ['admin'] as string[],
  requisitos: [] as Record<string, unknown>[],
  atualizacoes: [] as { tabela: string; campos: Record<string, unknown>; id: unknown }[],
  insercoes: [] as { tabela: string; campos: Record<string, unknown> }[],
  toastErro: vi.fn(),
  toastOk: vi.fn(),
}));

const REQUISITOS = [
  {
    id: 'req-1', name: 'Certidão Federal', category: 'fiscal', is_mandatory: true, weight: 20,
    description: 'CND federal', validity_days: 90, is_active: true,
    applies_to_types: ['nacional', 'local'],
  },
  {
    id: 'req-2', name: 'ISO 9001', category: 'qualidade', is_mandatory: true, weight: 30,
    description: null, validity_days: null, is_active: false, applies_to_types: ['nacional'],
  },
];

vi.mock('@/integrations/supabase/client', () => {
  const criar = (tabela: string) => {
    let campos: Record<string, unknown> | null = null;
    let acao: 'update' | 'insert' | null = null;
    let id: unknown;
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'in', 'order', 'limit', 'maybeSingle']) b[m] = () => b;
    b.update = (c: Record<string, unknown>) => { campos = c; acao = 'update'; return b; };
    b.insert = (c: Record<string, unknown>) => { campos = c; acao = 'insert'; return b; };
    b.eq = (col: string, v: unknown) => { if (col === 'id') id = v; return b; };
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
      if (acao === 'update' && campos) {
        estado.atualizacoes.push({ tabela, campos, id });
        return Promise.resolve({ data: [{ id }], error: null }).then(ok, err);
      }
      if (acao === 'insert' && campos) {
        estado.insercoes.push({ tabela, campos });
        return Promise.resolve({ data: [{ id: 'novo' }], error: null }).then(ok, err);
      }
      const dados = tabela === 'qualification_requirements' ? estado.requisitos : [];
      return Promise.resolve({ data: dados, error: null }).then(ok, err);
    };
    return b;
  };
  return {
    supabase: {
      from: (t: string) => criar(t),
      storage: {
        from: () => ({
          upload: () => Promise.resolve({ error: null }),
          remove: () => Promise.resolve({ error: null }),
          createSignedUrl: () => Promise.resolve({ data: { signedUrl: 'x' }, error: null }),
        }),
      },
    },
  };
});

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: (m: string) => estado.toastOk(m), error: (m: string) => estado.toastErro(m), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    tenantId: 'tenant-1',
    hasRole: (r: string | string[]) => (Array.isArray(r) ? r : [r]).some((x) => estado.papeis.includes(x)),
  }),
}));

vi.mock('@/components/compras/QualificationHistoryTimeline', () => ({ QualificationHistoryTimeline: () => null }));

const irParaRequisitos = async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <QualificacaoFornecedores />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const aba = await screen.findByRole('tab', { name: /Requisitos/ }, { timeout: 4000 });
  // O TabsTrigger do Radix troca a aba no mousedown, nao no click.
  fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
  fireEvent.click(aba);
  await screen.findByRole('tabpanel');
};

describe('aba Requisitos: cadastro e desativação', () => {
  beforeEach(() => {
    estado.papeis = ['admin'];
    estado.requisitos = REQUISITOS.map((r) => ({ ...r }));
    estado.atualizacoes = [];
    estado.insercoes = [];
    estado.toastErro.mockClear();
    estado.toastOk.mockClear();
  });

  it('mostra quanto a nota cobra por tipo, contando só requisito ativo', async () => {
    await irParaRequisitos();
    const resumo = await screen.findByTestId('requisitos-peso-total');
    // req-1 (20, ativo, nacional+local) conta; req-2 (30, inativo) não.
    expect(resumo).toHaveTextContent('Fabricante: 20');
    expect(resumo).toHaveTextContent('Distribuidora: 20');
    expect(resumo).toHaveTextContent('Importadora: 0');
  });

  it('esconde o requisito desativado até pedirem para mostrar', async () => {
    await irParaRequisitos();
    expect(screen.queryByText('ISO 9001')).toBeNull();
    fireEvent.click(await screen.findByTestId('alternar-inativos'));
    expect(await screen.findByText('ISO 9001')).toBeInTheDocument();
    expect(screen.getByTestId('requisito-inativo-req-2')).toHaveTextContent('Inativo');
  });

  it('cadastra requisito novo com os campos normalizados', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('novo-requisito'));
    const dialogo = await screen.findByTestId('editar-requisito');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: '  Alvará sanitário  ' } });
    fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText(/Validade em dias/), { target: { value: '365' } });
    fireEvent.click(screen.getByTestId('salvar-requisito'));

    await waitFor(() => expect(estado.insercoes).toHaveLength(1));
    expect(estado.insercoes[0]).toMatchObject({
      tabela: 'qualification_requirements',
      campos: {
        name: 'Alvará sanitário',
        weight: 15,
        validity_days: 365,
        is_active: true,
        is_mandatory: true,
        applies_to_types: ['nacional', 'internacional', 'local'],
      },
    });
    expect(dialogo).not.toBeInTheDocument();
  });

  it('recusa o cadastro sem gravar quando o nome é curto demais', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('novo-requisito'));
    await screen.findByTestId('editar-requisito');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'AB' } });
    fireEvent.click(screen.getByTestId('salvar-requisito'));

    await waitFor(() => expect(estado.toastErro).toHaveBeenCalled());
    expect(estado.insercoes).toHaveLength(0);
    expect(screen.getByTestId('editar-requisito')).toBeInTheDocument();
  });

  it('abre a edição já preenchida e grava só o que mudou', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('editar-requisito-req-1'));
    await screen.findByTestId('editar-requisito');
    expect(screen.getByLabelText('Nome')).toHaveValue('Certidão Federal');
    expect(screen.getByLabelText(/^Peso/)).toHaveValue(20);

    fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '35' } });
    fireEvent.click(screen.getByTestId('salvar-requisito'));

    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    expect(estado.atualizacoes[0].id).toBe('req-1');
    expect(estado.atualizacoes[0].campos).toMatchObject({ name: 'Certidão Federal', weight: 35 });
  });

  it('mostra no formulário quanto a nota passa a cobrar com o peso novo', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('editar-requisito-req-1'));
    await screen.findByTestId('editar-requisito');
    fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '35' } });
    const previsao = screen.getByTestId('requisito-peso-por-tipo');
    expect(previsao).toHaveTextContent('Fabricante: 35');
    expect(previsao).toHaveTextContent('Distribuidora: 35');
  });

  it('desativa pedindo confirmação, e diz o que sai da nota', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('desativar-requisito-req-1'));
    const confirmacao = await screen.findByTestId('confirmacao-desativar-requisito');
    expect(confirmacao).toHaveTextContent('20 ponto(s)');
    expect(confirmacao).toHaveTextContent('Desativar não apaga nada');
    expect(estado.atualizacoes).toHaveLength(0);

    fireEvent.click(screen.getByTestId('confirmar-desativar-requisito'));
    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    expect(estado.atualizacoes[0]).toMatchObject({
      tabela: 'qualification_requirements',
      id: 'req-1',
      campos: { is_active: false },
    });
  });

  it('reativa o requisito desativado', async () => {
    await irParaRequisitos();
    fireEvent.click(await screen.findByTestId('alternar-inativos'));
    fireEvent.click(await screen.findByTestId('reativar-requisito-req-2'));
    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    expect(estado.atualizacoes[0]).toMatchObject({ id: 'req-2', campos: { is_active: true } });
  });

  it('comprador não vê botão de cadastro nem de desativação (espelha a RLS)', async () => {
    estado.papeis = ['buyer'];
    await irParaRequisitos();
    await screen.findByText('Certidão Federal');
    expect(screen.queryByTestId('novo-requisito')).toBeNull();
    expect(screen.queryByTestId('editar-requisito-req-1')).toBeNull();
    expect(screen.queryByTestId('desativar-requisito-req-1')).toBeNull();
  });
});
