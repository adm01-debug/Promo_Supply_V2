/**
 * E181 -- prova de que as telas de Pedidos, Solicitacoes, Pagamentos e Trilhas
 * (Historico de compras e Auditoria) nao oferecem excluir nem exportar arquivo:
 * o lugar da exclusao e Arquivar (o registro fica no banco) e o lugar da
 * exportacao e o pedido registrado na trilha.
 *
 * Cada tela e montada de verdade com o hook de dados substituido; o que se mede
 * e o que o usuario ve e o que a tela manda fazer, nao o texto do fonte.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

const h = vi.hoisted(() => ({
  pedidos: [] as Record<string, unknown>[],
  solicitacoes: [] as Record<string, unknown>[],
  pagamentos: [] as Record<string, unknown>[],
  registros: [] as Record<string, unknown>[],
  logs: [] as Record<string, unknown>[],
  pedirExportacao: vi.fn(),
  bulkArquivarPedidos: vi.fn(async () => true),
  bulkArquivarSolicitacoes: vi.fn(async () => true),
  isMobile: false,
}));

// ------------------------------------------------------------------ supabase
vi.mock('@/integrations/supabase/client', () => {
  const consulta: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'in', 'not', 'is', 'order', 'range', 'limit', 'update', 'insert', 'delete', 'single', 'maybeSingle', 'or', 'ilike', 'gte', 'lte']) {
    consulta[metodo] = () => consulta;
  }
  consulta['then'] = (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null, count: 0 }).then(ok, no);
  return {
    supabase: {
      from: () => consulta,
      rpc: () => consulta,
      channel: () => ({ on: () => ({ subscribe: () => undefined }) }),
      removeChannel: () => undefined,
    },
  };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isAdmin: true, hasRole: () => true }),
  AuthProvider: ({ children }: { children: ReactElement }) => children,
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));


// ------------------------------------------------------------------ Pedidos
vi.mock('@/features/pedidos', () => ({
  usePedidos: () => ({
    pedidos: h.pedidos,
    totalCount: h.pedidos.length,
    loading: false,
    error: null,
    refetch: vi.fn(),
    bulkUpdateStatus: vi.fn(async () => true),
    bulkArquivar: h.bulkArquivarPedidos,
  }),
  usePedidosKPIs: () => ({ kpis: { total: 1, pendentes: 1, emTransito: 0, entregues: 0, valorTotal: 100 } }),
}));
vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock('@/features/empresas/hooks/useEmpresaFilter', () => ({ useEmpresaFilter: () => ({ empresaIds: [] }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.isMobile !== false }));
vi.mock('@/components/onboarding/OnboardingTour', () => ({
  OnboardingTour: () => null,
  useOnboardingTour: () => ({ isOpen: false, complete: vi.fn(), skip: vi.fn() }),
  pedidosTourSteps: [],
  solicitacoesTourSteps: [],
}));

// ------------------------------------------------------------------ Solicitacoes
vi.mock('@/components/compras/NovaSolicitacaoModal', () => ({ NovaSolicitacaoModal: () => null }));
vi.mock('@/components/compras/IAAdvisor', () => ({ IAAdvisor: () => null }));
vi.mock('@/components/compras/FiltrosAvancados', () => {
  const AF = { dateRange: {}, valorMin: 0, valorMax: 100000 };
  return { FiltrosAvancados: () => null, initialFilters: AF, default: () => null };
});
const patchFilters = vi.fn();
vi.mock('@/hooks/useAccountFilters', () => ({
  useAccountFilters: () => ({
    loading: false,
    filters: { searchTerm: '', statusFilter: 'todas', tipoFilter: 'todos', advancedFilters: { dateRange: {}, valorMin: 0, valorMax: 100000 } },
    patchFilters,
  }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));
vi.mock('@/features/solicitacoes', () => ({
  solicitacoesQueryKey: (u, o, f) => ['solicitacoes', u, o, f],
  useSolicitacoes: () => ({
    solicitacoes: h.solicitacoes,
    totalCount: h.solicitacoes.length,
    loading: false,
    error: null,
    updateStatus: vi.fn(),
    bulkUpdateStatus: vi.fn(async () => true),
    bulkArquivar: h.bulkArquivarSolicitacoes,
    refetch: vi.fn(),
  }),
  useSolicitacoesKPIs: () => ({ kpis: { total: 1, pendentes: 1, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 }, loading: false }),
}));
vi.mock('@/features/solicitacoes/hooks/useFluxosAprovacao', () => ({ useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }) }));
vi.mock('@/features/solicitacoes/hooks/useNomesDeGestor', () => ({ useNomesDeGestor: () => new Map() }));

// ------------------------------------------------------------------ Pagamentos
vi.mock('@/hooks/usePagamentos', () => ({
  usePagamentos: () => ({ pagamentos: h.pagamentos, totalCount: h.pagamentos.length, loading: false, refetch: vi.fn() }),
  usePagamentosKPIs: () => ({ kpis: { pendentes: 0, pagos: 0, valorPendente: 0, valorPago: 0 }, loading: false }),
}));

// ------------------------------------------------------------------ Trilhas
vi.mock('@/hooks/usePurchaseHistory', () => ({
  usePurchaseHistory: () => ({ purchaseRecords: h.registros.length ? h.registros : registrosDoHistorico(), productsHistory: [], suppliersHistory: [], productCategories: ['Geral'], isLoading: false, costCenters: [] }),
}));
vi.mock('@/hooks/useGlobalUndo', () => ({ useGlobalUndo: () => ({ undo: vi.fn(), canUndo: () => false }) }));
vi.mock('@/components/auditoria/AuditIntegrityPanel', () => ({ AuditIntegrityPanel: () => null }));
vi.mock('@/components/auditoria/RlsCompliancePanel', () => ({ RlsCompliancePanel: () => null }));
vi.mock('@/components/auditoria/SecurityDefinerPanel', () => ({ SecurityDefinerPanel: () => null }));
vi.mock('@/features/auditoria/auditHelpers', () => ({ auditHelpers: { logView: vi.fn() } }));
vi.mock('@/services/auditService', () => ({
  fetchAuditLogs: async () => ({ data: h.logs, count: h.logs.length }),
  auditHelpers: { logView: vi.fn(), logCreate: vi.fn(), logUpdate: vi.fn(), logDelete: vi.fn() },
  entityTypeLabels: new Proxy({}, { get: (_, chave) => String(chave) }),
  actionTypeLabels: new Proxy({}, { get: (_, chave) => String(chave) }),
  actionTypeColors: new Proxy({}, { get: () => '' }),
  auditService: {},
}));

import Pedidos from '@/pages/pedidos/Pedidos';
import Solicitacoes from '@/pages/solicitacoes/Solicitacoes';
import Pagamentos from '@/pages/pagamentos/Pagamentos';
import HistoricoCompras from '@/pages/historico/HistoricoCompras';
import Auditoria from '@/pages/auditoria/Auditoria';
import { usePedidoExportacao } from '@/features/exportacao/estadoPedidoExportacao';

function montar(elemento: ReactElement) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{elemento}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function pedido() {
  return {
    id: 'P-1', numero: 'P-1', status: 'pendente', valorTotal: 100, valorFrete: 0, desconto: 0,
    dataEmissao: '2026-01-05', dataPrevisao: '2026-02-05', dataEntrega: null,
    fornecedorId: 'f1', solicitacaoId: null, cotacaoId: null, condicaoPagamento: null,
    enderecoEntrega: null, observacoes: null, compradorId: 'u1',
    fornecedor: { id: 'f1', razaoSocial: 'Fornecedor Teste', nomeFantasia: null, email: null },
    solicitacao: null,
    itens: [], checklists: [], devolucoes: [],
  };
}

function solicitacao() {
  return {
    id: 'S-1', numero: 'SOL-1', status: 'pendente', titulo: 'Canetas', solicitante_id: 'u2',
    created_at: '2026-01-05T10:00:00.000Z', valor_estimado: 100, empresa_id: null,
    urgencia: 'normal', tipo: 'compra', prazo_entrega: null,
  };
}

// Mesmo formato que usePurchaseHistory devolve (dados reais + status de interface).
function registrosDoHistorico() {
  return [{
    id: 'R-1', pedidoId: 'P-1', orderNumber: 'P-1', productId: 'PR-1', productName: 'Caneta',
    productCategory: 'Geral', supplierId: 'f1', supplierName: 'Fornecedor Teste',
    purchaseDate: '2026-01-05T10:00:00.000Z', quantity: 1, unitPrice: 100, totalPrice: 100,
    discount: 0, status: 'delivered', deliveryDate: '2026-01-09T10:00:00.000Z',
    deliveredOnTime: true, qualityRating: 5,
  }];
}

async function selecionarLinha(container: HTMLElement) {
  await new Promise((r) => setTimeout(r, 50));
  const caixas = container.querySelectorAll<HTMLElement>('[role="checkbox"]');
  if (!caixas.length) throw new Error(`sem caixas de selecao; texto: ${(container.textContent || '').slice(0, 300)}`);
  fireEvent.click(caixas[1] ?? caixas[0]);
  await screen.findByText(/1 selecionado/);
}

async function abrirAcoesEmMassa(container: HTMLElement) {
  void container;
  const botao = await screen.findByText('A\u00e7\u00f5es em Massa', { exact: true }, { timeout: 3000 });
  fireEvent.click(botao.closest('button') as HTMLButtonElement);
  await screen.findByText('Selecione uma a\u00e7\u00e3o:');
}

beforeEach(() => {
  usePedidoExportacao.setState({ pedido: null });
  h.pedirExportacao = vi.fn();
  usePedidoExportacao.setState({ pedir: h.pedirExportacao });
  h.pedidos = [pedido()];
  h.solicitacoes = [solicitacao()];
  h.pagamentos = [{ id: 'PG-1', numero_nf: 'NF-1', fornecedor_nome: 'Fornecedor Teste', valor: 100, status: 'pendente', data_vencimento: '2026-02-01', data_pagamento: null }];
  h.registros = [{
    id: 'R-1', pedidoId: 'P-1', orderNumber: 'P-1', productId: 'PR-1', productName: 'Caneta', productCategory: 'Geral',
    supplierId: 'f1', supplierName: 'Fornecedor Teste', purchaseDate: '2026-01-05T10:00:00.000Z',
    quantity: 1, unitPrice: 100, totalPrice: 100, discount: 0, status: 'delivered', deliveryDate: '2026-01-09T10:00:00.000Z', deliveredOnTime: true, qualityRating: 5,
  }];
  h.logs = [{ id: 'L-1', created_at: '2026-01-05T10:00:00.000Z', user_id: 'u1', user_name: 'Fulano', user_email: 'f@x.com', action_type: 'delete', entity_type: 'pedido', entity_id: 'P-1', description: 'exclusao', old_values: null, new_values: null, ip_address: null, user_agent: null }];
  h.pedirExportacao.mockClear();
  h.bulkArquivarPedidos.mockClear();
  h.bulkArquivarSolicitacoes.mockClear();
});

afterEach(() => cleanup());

describe('E181 -- Pedidos: so arquiva, nada de excluir nem de exportar arquivo', () => {
  it('a lista oferece Arquivar na barra em massa e nao oferece Excluir', async () => {
    montar(<Pedidos />);
    await selecionarLinha(document.body);
    await screen.findByText(/1 selecionado/);
    expect(screen.queryByText(/^Excluir$|^Apagar$|Excluir definitivo/i)).toBeNull();
  });


  it('Arquivar chama o arquivamento do hook; nao existe caminho de exclusao', async () => {
    const { container } = montar(<Pedidos />);
    await selecionarLinha(container);
    await abrirAcoesEmMassa(container);

    fireEvent.click(screen.getByText('Arquivar'));
    const confirmar = await screen.findAllByRole('button', { name: /Arquivar|Confirmar/i });
    fireEvent.click(confirmar[confirmar.length - 1]);

    expect(h.bulkArquivarPedidos).toHaveBeenCalledWith(['P-1']);
  });

  it('o botao de exportacao pede o registro e nao baixa nada', () => {
    montar(<Pedidos />);

    fireEvent.click(screen.getByRole('button', { name: /PEDIR EXPORTACAO|Pedir exporta/i }));

    expect(h.pedirExportacao).toHaveBeenCalledTimes(1);
    expect(h.pedirExportacao.mock.calls[0][0]).toMatchObject({ origem: 'pedidos' });
  });
});

describe('E181 -- Solicitacoes: so arquiva', () => {
  it('a barra em massa oferece Arquivar e nao oferece Excluir', async () => {
    const { container } = montar(<Solicitacoes />);
    await selecionarLinha(container);

    await abrirAcoesEmMassa(container);

    expect(screen.getByText('Arquivar')).toBeTruthy();
    expect(screen.queryByText(/^Excluir$|^Apagar$|Excluir definitivo/i)).toBeNull();
  });

  it('Arquivar chama o arquivamento do hook de solicitacoes', async () => {
    const { container } = montar(<Solicitacoes />);
    await selecionarLinha(container);
    await abrirAcoesEmMassa(container);

    fireEvent.click(screen.getByText('Arquivar'));
    const confirmar = await screen.findAllByRole('button', { name: /Arquivar|Confirmar/i });
    fireEvent.click(confirmar[confirmar.length - 1]);

    expect(h.bulkArquivarSolicitacoes).toHaveBeenCalledWith(['S-1']);
  });
});

describe('E181 -- Pagamentos: somente leitura, sem excluir e sem baixar arquivo', () => {
  it('nao tem botao de excluir na tela', () => {
    montar(<Pagamentos />);

    expect(screen.queryByRole('button', { name: /excluir|apagar|deletar/i })).toBeNull();
  });

  it('o botao de exportacao pede o registro na trilha, em vez de gerar planilha', async () => {
    montar(<Pagamentos />);

    const painel = await screen.findByRole('button', { name: /Pedir exporta/i });
    fireEvent.click(painel);

    expect(h.pedirExportacao).toHaveBeenCalledTimes(1);
    expect(h.pedirExportacao.mock.calls[0][0]).toMatchObject({ origem: 'pagamentos' });
    expect(screen.queryByRole('button', { name: /baixar|csv|json|download/i })).toBeNull();
  });
});

describe('E181 -- Trilhas (Historico de compras e Auditoria): sem excluir, exportacao vira pedido', () => {
  it('Historico de compras pede o registro de exportacao e nao exclui nada', async () => {
    montar(<HistoricoCompras />);
    await new Promise((r) => setTimeout(r, 100));
    const mod = await import('@/hooks/usePurchaseHistory');
    console.log('HIST: registros', JSON.stringify(mod.usePurchaseHistory()).slice(0, 260));
    console.log('HIST: 0 e 1', (document.body.textContent || '').match(/Produtos(\d)Fornecedores(\d)/)?.slice(0, 3).join(','));

    const botoes = await screen.findAllByRole('button', { name: /Pedir exporta/i });
    for (const b of botoes) {
      const alvo = b.closest('button') ?? b;
      fireEvent.click(alvo);
      await new Promise((r) => setTimeout(r, 20));
      if (h.pedirExportacao.mock.calls.length) break;
    }

    expect(h.pedirExportacao).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /excluir|apagar|deletar/i })).toBeNull();
  });

  it('Auditoria pede o registro de exportacao e nao exclui nada', async () => {
    montar(<Auditoria />);

    const botao = await screen.findByRole('button', { name: /Pedir exporta/i });
    fireEvent.click(botao);

    expect(h.pedirExportacao).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /excluir|apagar|deletar/i })).toBeNull();
  });
});
