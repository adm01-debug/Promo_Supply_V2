import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import QualificacaoFornecedores from '@/pages/qualificacao/QualificacaoFornecedores';

const estado = vi.hoisted(() => ({
  papeis: ['admin'] as string[],
  documentos: [] as Record<string, unknown>[],
  atualizacoes: [] as { tabela: string; campos: Record<string, unknown>; id: unknown }[],
  insercoes: [] as { tabela: string; campos: Record<string, unknown> }[],
  uploads: [] as { caminho: string; arquivo: unknown }[],
  remocoes: [] as string[][],
  erroDoUpload: null as null | { message: string },
  erroDoInsert: null as null | { message: string },
  toastErro: vi.fn(),
  toastOk: vi.fn(),
  urlAssinada: vi.fn(() => Promise.resolve('https://exemplo/assinada')),
  // `applies_to_types` decide se o requisito entra na nota de alguem:
  // calculate_supplier_qualification_score so soma o peso quando o tipo do
  // fornecedor esta no array. Por isso os testes variam este campo.
  requisitos: [] as Record<string, unknown>[],
}));

const REQUISITOS_PADRAO = [
  { id: 'req-1', name: 'Certidão Federal', category: 'fiscal', is_mandatory: true, weight: 3, description: null, validity_days: 90, is_active: true, applies_to_types: ['nacional', 'internacional', 'local'] },
  { id: 'req-2', name: 'ISO 9001', category: 'qualidade', is_mandatory: true, weight: 2, description: null, validity_days: null, is_active: true, applies_to_types: ['nacional'] },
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
        return Promise.resolve({ data: [{ id: 'doc-1' }], error: null }).then(ok, err);
      }
      if (acao === 'insert' && campos) {
        estado.insercoes.push({ tabela, campos });
        return Promise.resolve(
          estado.erroDoInsert ? { data: null, error: estado.erroDoInsert } : { data: [{ id: 'novo' }], error: null },
        ).then(ok, err);
      }
      const dados =
        tabela === 'qualification_requirements' ? estado.requisitos
          : tabela === 'supplier_documents' ? estado.documentos
            : tabela === 'fornecedores'
              ? [{ id: 'forn-1', razao_social: 'Gráfica Alfa', nome_fantasia: 'Alfa', codigo: 'A1', tipo: 'x', status: 'ativo' }]
              : tabela === 'profiles'
                ? [{ user_id: 'user-1', tenant_id: 'tenant-1', full_name: null, display_name: null, email: null }]
                : [];
      return Promise.resolve({ data: dados, error: null }).then(ok, err);
    };
    return b;
  };
  return {
    supabase: {
      from: (t: string) => criar(t),
      storage: {
        from: () => ({
          upload: (caminho: string, arquivo: unknown) => {
            estado.uploads.push({ caminho, arquivo });
            return Promise.resolve({ error: estado.erroDoUpload });
          },
          remove: (caminhos: string[]) => {
            estado.remocoes.push(caminhos);
            return Promise.resolve({ error: null });
          },
          createSignedUrl: () => estado.urlAssinada().then((signedUrl) => ({ data: { signedUrl }, error: null })),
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

const docPendente = {
  id: 'doc-1',
  fornecedor_id: 'forn-1',
  requirement_id: 'req-1',
  file_name: 'certidao.pdf',
  file_url: 'tenant-1/user-1/qualificacao/forn-1/req-1/1700000000-certidao.pdf',
  status: 'pending',
  rejection_reason: null,
  issue_date: null,
  expiry_date: null,
  created_at: '2026-12-01T10:00:00.000Z',
};

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <QualificacaoFornecedores />
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Radix Select em jsdom: abre no Enter e a opcao sai em portal, fora do dialogo.
// Mesmo padrao de src/pages/historico/__tests__/HistoricoCompras.comparacao.test.tsx.
const escolher = (rotulo: RegExp, opcao: RegExp) => {
  fireEvent.keyDown(screen.getByRole('combobox', { name: rotulo }), { key: 'Enter' });
  fireEvent.click(screen.getByRole('option', { name: opcao }));
};

const irParaDocumentos = async () => {
  renderizar();
  // Espera a carga: enquanto `loading` e true a tela so mostra Skeleton.
  const aba = await screen.findByRole('tab', { name: /Documentos/ }, { timeout: 4000 });
  // O TabsTrigger do Radix troca a aba no mousedown, nao no click.
  fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
  fireEvent.click(aba);
  await screen.findByRole('tabpanel');
};

describe('Qualificação: documento sai do papel (envio, parecer e abertura)', () => {
  beforeEach(() => {
    estado.papeis = ['admin'];
    estado.requisitos = REQUISITOS_PADRAO.map((r) => ({ ...r }));
    estado.documentos = [{ ...docPendente }];
    estado.atualizacoes = [];
    estado.insercoes = [];
    estado.uploads = [];
    estado.remocoes = [];
    estado.erroDoUpload = null;
    estado.erroDoInsert = null;
    estado.toastErro.mockClear();
    estado.toastOk.mockClear();
  });

  it('a aba mostra o requisito que o documento comprova', async () => {
    await irParaDocumentos();
    expect(await screen.findByText(/Certidão Federal/)).toBeInTheDocument();
  });

  it('quem pode gerir ve o botao de enviar documento', async () => {
    await irParaDocumentos();
    expect(await screen.findByTestId('abrir-envio-documento')).toBeInTheDocument();
  });

  it('quem nao pode gerir nao ve enviar nem dar parecer', async () => {
    estado.papeis = ['finance'];
    await irParaDocumentos();
    await screen.findByText('certidao.pdf');
    expect(screen.queryByTestId('abrir-envio-documento')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Aprovar$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rejeitar$/ })).not.toBeInTheDocument();
  });

  it('recusar exige motivo e grava rejection_reason, reviewed_at e reviewed_by', async () => {
    await irParaDocumentos();
    fireEvent.click(await screen.findByRole('button', { name: /^Rejeitar$/ }));

    const dialogo = await screen.findByTestId('confirmacao-recusa-documento');
    const confirmar = within(dialogo).getByRole('button', { name: /Confirmar recusa/ });
    expect(confirmar).toBeDisabled();

    fireEvent.change(within(dialogo).getByLabelText('Motivo da recusa'), {
      target: { value: '  Certidão vencida desde março  ' },
    });
    expect(confirmar).toBeEnabled();
    fireEvent.click(confirmar);

    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    const [u] = estado.atualizacoes;
    expect(u.tabela).toBe('supplier_documents');
    expect(u.id).toBe('doc-1');
    expect(u.campos.status).toBe('rejected');
    expect(u.campos.rejection_reason).toBe('Certidão vencida desde março');
    expect(u.campos.reviewed_by).toBe('user-1');
    expect(u.campos.reviewed_at).toEqual(expect.any(String));
  });

  it('aprovar limpa o motivo antigo e registra quem aprovou', async () => {
    await irParaDocumentos();
    fireEvent.click(await screen.findByRole('button', { name: /^Aprovar$/ }));

    await waitFor(() => expect(estado.atualizacoes).toHaveLength(1));
    const [u] = estado.atualizacoes;
    expect(u.campos.status).toBe('approved');
    expect(u.campos.rejection_reason).toBeNull();
    expect(u.campos.reviewed_by).toBe('user-1');
  });

  it('documento recusado mostra o motivo na lista', async () => {
    estado.documentos = [{ ...docPendente, status: 'rejected', rejection_reason: 'Certidão vencida' }];
    await irParaDocumentos();
    expect(await screen.findByText(/Motivo: Certidão vencida/)).toBeInTheDocument();
  });

  it('abrir usa URL assinada, nao o caminho cru', async () => {
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    await irParaDocumentos();
    fireEvent.click(await screen.findByRole('button', { name: /Abrir certidao.pdf/ }));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://exemplo/assinada', '_blank', 'noopener,noreferrer'));
    abrir.mockRestore();
  });

  it('enviar grava o arquivo no prefixo qualificacao e cadastra a linha', async () => {
    estado.documentos = [];
    await irParaDocumentos();
    fireEvent.click(await screen.findByTestId('abrir-envio-documento'));

    const dialogo = await screen.findByTestId('envio-documento');
    escolher(/Fornecedor/, /Alfa/);
    escolher(/Requisito/, /Certidão Federal/);
    const arquivo = new File(['x'], 'Certidão Federal.pdf', { type: 'application/pdf' });
    fireEvent.change(within(dialogo).getByLabelText(/Arquivo/), { target: { files: [arquivo] } });

    fireEvent.click(within(dialogo).getByRole('button', { name: /^Enviar$/ }));

    await waitFor(() => expect(estado.insercoes).toHaveLength(1));
    expect(estado.uploads).toHaveLength(1);
    expect(estado.uploads[0].caminho).toMatch(
      /^tenant-1\/user-1\/qualificacao\/forn-1\/req-1\/\d+-Certidao-Federal\.pdf$/,
    );
    const [i] = estado.insercoes;
    expect(i.tabela).toBe('supplier_documents');
    expect(i.campos).toMatchObject({
      fornecedor_id: 'forn-1',
      requirement_id: 'req-1',
      file_name: 'Certidão Federal.pdf',
      file_url: estado.uploads[0].caminho,
      status: 'pending',
      uploaded_by: 'user-1',
      tenant_id: 'tenant-1',
    });
  });

  it('se o cadastro falhar depois do upload, o arquivo e apagado', async () => {
    estado.documentos = [];
    estado.erroDoInsert = { message: 'new row violates row-level security policy' };
    await irParaDocumentos();
    fireEvent.click(await screen.findByTestId('abrir-envio-documento'));

    const dialogo = await screen.findByTestId('envio-documento');
    escolher(/Fornecedor/, /Alfa/);
    escolher(/Requisito/, /ISO 9001/);
    fireEvent.change(within(dialogo).getByLabelText(/Arquivo/), {
      target: { files: [new File(['x'], 'iso.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: /^Enviar$/ }));

    await waitFor(() => expect(estado.remocoes).toHaveLength(1));
    expect(estado.remocoes[0]).toEqual([estado.uploads[0].caminho]);
    expect(estado.toastErro).toHaveBeenCalledWith(expect.stringMatching(/registro falhou/));
  });

  it('nao deixa cadastrar dois documentos para o mesmo requisito', async () => {
    await irParaDocumentos();
    fireEvent.click(await screen.findByTestId('abrir-envio-documento'));

    const dialogo = await screen.findByTestId('envio-documento');
    escolher(/Fornecedor/, /Alfa/);
    escolher(/Requisito/, /Certidão Federal/);
    expect(within(dialogo).getByTestId('aviso-duplicado')).toBeInTheDocument();

    fireEvent.change(within(dialogo).getByLabelText(/Arquivo/), {
      target: { files: [new File(['x'], 'outra.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: /^Enviar$/ }));

    await waitFor(() => expect(estado.toastErro).toHaveBeenCalledWith(expect.stringMatching(/já tem documento/)));
    expect(estado.uploads).toHaveLength(0);
    expect(estado.insercoes).toHaveLength(0);
  });
});

/**
 * A nota de qualificacao so soma o peso do requisito quando o tipo do fornecedor
 * esta em `applies_to_types`. Ate 17/12/2026 o DEFAULT da coluna trazia
 * 'fabricante' e 'distribuidor', que `fornecedores_tipo_check` nao aceita, e
 * deixava de fora 'local' — o distribuidor nunca se qualificava. A tela nao
 * mostrava nada disso.
 */
describe('Qualificação: a aba de requisitos diz a quem cada requisito se aplica', () => {
  beforeEach(() => {
    estado.papeis = ['admin'];
    estado.requisitos = REQUISITOS_PADRAO.map((r) => ({ ...r }));
    estado.documentos = [];
    estado.atualizacoes = [];
    estado.insercoes = [];
  });

  const irParaRequisitos = async () => {
    renderizar();
    const aba = await screen.findByRole('tab', { name: /Requisitos/ }, { timeout: 4000 });
    fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
    fireEvent.click(aba);
    await screen.findByRole('tabpanel');
  };

  it('traduz os tipos do banco para o rotulo da tela de fornecedores', async () => {
    await irParaRequisitos();
    const linha = screen.getByTestId('aplicacao-requisito-req-1');
    expect(linha.textContent).toContain('Fabricante');
    expect(linha.textContent).toContain('Importadora');
    expect(linha.textContent).toContain('Distribuidora');
  });

  it('requisito que vale so para um tipo nao finge valer para os outros', async () => {
    await irParaRequisitos();
    const linha = screen.getByTestId('aplicacao-requisito-req-2');
    expect(linha.textContent).toContain('Fabricante');
    expect(linha.textContent).not.toContain('Distribuidora');
  });

  it('tipo que nao existe em fornecedores_tipo_check e denunciado na tela', async () => {
    estado.requisitos = [{ ...REQUISITOS_PADRAO[0], applies_to_types: ['nacional', 'distribuidor'] }];
    await irParaRequisitos();
    const linha = screen.getByTestId('aplicacao-requisito-req-1');
    expect(linha.textContent).toContain('distribuidor (tipo inexistente)');
    expect(linha.textContent).toContain('Fabricante');
  });

  it('requisito sem nenhum tipo valido avisa que nao entra na nota de ninguem', async () => {
    estado.requisitos = [{ ...REQUISITOS_PADRAO[0], applies_to_types: null }];
    await irParaRequisitos();
    expect(screen.getByTestId('aplicacao-requisito-req-1').textContent)
      .toContain('não entra na nota de ninguém');
  });

  it('requisito so com tipo inexistente tambem avisa que nao vale para ninguem', async () => {
    estado.requisitos = [{ ...REQUISITOS_PADRAO[0], applies_to_types: ['fabricante', 'distribuidor'] }];
    await irParaRequisitos();
    const linha = screen.getByTestId('aplicacao-requisito-req-1');
    expect(linha.textContent).toContain('não entra na nota de ninguém');
    expect(linha.textContent).toContain('fabricante (tipo inexistente)');
  });
});
