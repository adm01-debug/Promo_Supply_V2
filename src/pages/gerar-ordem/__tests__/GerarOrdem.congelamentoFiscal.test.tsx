/**
 * Cenario J10-17: OC emitida sem congelamento fiscal, em silencio.
 *
 * A etapa 169 ja bloqueava "bridge fora do ar" e "produto nao encontrado".
 * Faltava o caso do meio, que e o mais comum: o produto EXISTE no catalogo do
 * PIM mas vem sem NCM e/ou sem IPI (medido em producao, view
 * `v_compras_catalogo`: 122 linhas sem NCM e 252 sem IPI). Nesse caso
 * `pimProduto` era truthy, `pimBloqueia` dava false e a ordem saia com
 * `ncm`/`ipi_rate` gravados nulos, exibindo "Ordem Gerada!".
 *
 * Decisao: bloqueia, nao pede confirmacao. O congelamento e exigencia fiscal e
 * imutavel (AGENTS.md / docs/agentes/catalogo-e-fornecedores.md), e registrar um
 * "motivo de emissao sem congelamento" exigiria coluna nova em `pedido_itens`
 * -- DDL em producao, decisao do dono.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SOLICITACAO = {
  id: 'sol-1',
  titulo: 'Caneca personalizada',
  descricao: 'Caneca personalizada',
  status: 'aprovada',
  quantidade: 100,
  unidade: 'un',
  valor_estimado: 1000,
  data_necessidade: '2026-12-20',
  pim_product_id: 'prod-1',
  pim_variant_id: 'var-azul',
};

const FORNECEDOR = {
  id: 'forn-1',
  razao_social: 'Fornecedor Teste LTDA',
  nome_fantasia: 'Fornecedor Teste',
  cnpj: '00.000.000/0001-00',
  email: 'vendas@exemplo.com',
  telefone: '11999999999',
  tipo: 'fabricante',
  status: 'ativo',
};

const COTACAO = {
  id: 'cot-1',
  fornecedor_id: 'forn-1',
  valor_unitario: 10,
  quantidade: 100,
  valor_frete: 0,
  desconto_percentual: 0,
  selecionada: true,
};

// Linha da view do PIM; cada teste ajusta o que falta.
let linhaPim: Record<string, unknown> | null = null;
let bridgeBodies: Record<string, unknown>[] = [];

const envelope = (data: unknown[]) => ({
  data,
  count: data.length,
  meta: { durationMs: 1, status: 200, recordCount: data.length },
});

vi.mock('@/integrations/supabase/client', () => {
  const resultado = (dados: unknown) => {
    const alvo: Record<string, unknown> = {
      select: () => alvo,
      eq: () => alvo,
      single: async () => ({ data: dados, error: null }),
      maybeSingle: async () => ({ data: dados, error: null }),
      then: (resolve: (v: unknown) => unknown) => resolve({ data: dados, error: null }),
    };
    return alvo;
  };
  return {
    supabase: {
      from: (tabela: string) => {
        if (tabela === 'solicitacoes') return resultado(SOLICITACAO);
        if (tabela === 'v_fornecedores_ativos') return resultado([FORNECEDOR]);
        if (tabela === 'tenants') return resultado({ name: 'Empresa', endereco_fiscal: null });
        return resultado(null);
      },
      functions: {
        invoke: async (_nome: string, opts: { body: Record<string, unknown> }) => {
          bridgeBodies.push(opts.body);
          return { data: envelope(linhaPim ? [linhaPim] : []), error: null };
        },
      },
    },
  };
});

const criarPedido = vi.fn();
vi.mock('@/features/pedidos', () => ({ usePedidos: () => ({ createPedido: criarPedido }) }));
vi.mock('@/features/cotacoes', () => ({ useCotacoes: () => ({ cotacoes: [COTACAO] }) }));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u-1' }, tenantId: 'tn-1', selectedEmpresaId: 'tn-1' }),
}));
vi.mock('@/lib/pdfGenerator', () => ({ generateOrderPDF: vi.fn() }));

import GerarOrdem from '../GerarOrdem';

const tela = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/gerar-ordem?solicitacao=sol-1&cotacao=cot-1']}>
        <GerarOrdem />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const botaoOC = () => screen.getByRole('button', { name: /Finalizar e Salvar OC/i });

describe('GerarOrdem — congelamento fiscal (J10-17)', () => {
  beforeEach(() => {
    bridgeBodies = [];
    criarPedido.mockReset();
    linhaPim = {
      pim_product_id: 'prod-1',
      pim_variant_id: 'var-azul',
      supplier_reference: 'REF-AZUL',
      ncm_code: '95059000',
      ipi_rate: 5,
    };
  });

  it('produto com NCM, IPI e codigo do fornecedor libera a emissao', async () => {
    tela();

    await waitFor(() => expect(botaoOC()).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('consulta o PIM pela variante da solicitacao, nao so pelo produto', async () => {
    tela();

    await waitFor(() => expect(bridgeBodies.length).toBeGreaterThan(0));
    expect(bridgeBodies[0]).toMatchObject({
      table: 'v_compras_catalogo',
      filters: { pim_product_id: 'prod-1', pim_variant_id: 'var-azul' },
    });
  });

  it('produto achado SEM NCM bloqueia a OC e diz o que falta', async () => {
    linhaPim = { ...linhaPim, ncm_code: null };
    tela();

    // Esperar pelo aviso, nao pelo botao: o botao ja nasce desabilitado
    // enquanto a solicitacao carrega, e um waitFor nele passaria de imediato
    // sem nunca observar a resposta do PIM.
    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent(/NCM/);
    expect(aviso).toHaveTextContent(/congelamento fiscal/i);
    expect(botaoOC()).toBeDisabled();
    expect(criarPedido).not.toHaveBeenCalled();
  });

  it('produto achado SEM IPI bloqueia a OC', async () => {
    linhaPim = { ...linhaPim, ipi_rate: null };
    tela();

    expect(await screen.findByRole('alert')).toHaveTextContent(/IPI/);
    expect(botaoOC()).toBeDisabled();
  });

  it('produto achado SEM codigo do fornecedor bloqueia a OC', async () => {
    linhaPim = { ...linhaPim, supplier_reference: null };
    tela();

    expect(await screen.findByRole('alert')).toHaveTextContent(/codigo do fornecedor/i);
    expect(botaoOC()).toBeDisabled();
  });

  it('IPI zero e aliquota valida: nao bloqueia', async () => {
    linhaPim = { ...linhaPim, ipi_rate: 0 };
    tela();

    await waitFor(() => expect(botaoOC()).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
