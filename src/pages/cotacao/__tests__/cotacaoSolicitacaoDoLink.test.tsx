import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Cotacao from '@/pages/cotacao/Cotacao';

/**
 * QA J2-18 / J2-19 - a tela de cotacao abria a solicitacao errada:
 *  - procurava o id do link com `find` sobre a primeira pagina de
 *    `useSolicitacoes()` (100 linhas mais recentes), entao solicitacao antiga
 *    aberta por link caia no estado vazio;
 *  - sem `id` nenhum (menu, atalho, bottom nav) caia em `solicitacoes[0]`, a
 *    mais recente da organizacao, e gravava a cotacao nessa compra;
 *  - a rota `/cotacao/:id` (AppRoutes.tsx) era ignorada: so `?id=` era lido.
 */

const estado = vi.hoisted(() => ({
  chamadas: [] as Array<Record<string, unknown> | undefined>,
  paginaUm: [] as Array<Record<string, unknown>>,
  porId: new Map<string, Record<string, unknown>>(),
  /** Erro de leitura devolvido pelo hook (rede, RLS, timeout). */
  erro: null as { message: string } | null,
  /**
   * `placeholderData: keepPreviousData` servindo a lista da solicitacao ANTERIOR:
   * o hook devolve linha(s) que NAO sao a do id pedido, com loading=false.
   */
  servirDadoAnterior: false,
  totalCountForcado: null as number | null,
  refetches: 0,
}));

const solicitacao = (id: string, numero: string) => ({
  id,
  numero,
  titulo: `Demanda ${numero}`,
  tipo: 'material',
  status: 'em_cotacao',
  prioridade: 'normal',
  quantidade: 10,
  unidade: 'un',
  valor_estimado: 1000,
  departamento: 'COMPRAS',
  produto_id: null,
});

// O hook filtra por id no servidor: com `filters.id` a linha vem mesmo quando
// esta fora das 100 mais recentes; sem ele, so a primeira pagina.
vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: (filtros?: Record<string, unknown>) => {
    estado.chamadas.push(filtros);
    const id = filtros?.id as string | undefined;
    const busca = filtros?.search as string | undefined;
    let lista: Array<Record<string, unknown>>;
    if (estado.erro) lista = [];
    else if (id && estado.servirDadoAnterior) lista = estado.paginaUm;
    else if (id) lista = [estado.porId.get(id)].filter(Boolean) as Array<Record<string, unknown>>;
    else if (busca) {
      lista = [...estado.porId.values()].filter((s) =>
        String(s.numero).toLowerCase().includes(busca.toLowerCase()),
      );
    } else lista = estado.paginaUm;
    return {
      solicitacoes: lista,
      loading: false,
      totalCount: estado.totalCountForcado ?? lista.length,
      error: estado.erro,
      refetch: () => { estado.refetches++; },
    };
  },
}));

vi.mock('@/features/cotacoes', () => ({
  useCotacoesComPedido: () => ({ pedidosPorCotacao: {}, verificando: false, erroVerificacao: null }),
  useCotacoes: () => ({ cotacoes: [], createCotacao: vi.fn(), selectCotacao: vi.fn() }),
}));

vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1', hasRole: () => true }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({}) } }));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock('react-markdown', () => ({ default: () => null }));

vi.mock('@/components/compras/BuscaAutomatica', () => ({ BuscaAutomatica: () => null }));
vi.mock('@/components/compras/RankingCotacoes', () => ({ RankingCotacoes: () => null }));
vi.mock('@/components/compras/CotacaoManualModal', () => ({ CotacaoManualModal: () => null }));
vi.mock('@/components/compras/AISupplierSuggestion', () => ({ AISupplierSuggestion: () => null }));
vi.mock('@/components/compras/ComparadorCotacoes', () => ({ ComparadorCotacoes: () => null }));
vi.mock('@/components/compras/VisualComparadorCotacoes', () => ({ VisualComparadorCotacoes: () => null }));
vi.mock('@/components/compras/PriceHistoryModal', () => ({ PriceHistoryModal: () => null }));
vi.mock('@/components/compras/StrategicQuoteTable', () => ({ StrategicQuoteTable: () => null }));
vi.mock('@/components/compras/NeuralFollowUpMonitor', () => ({ NeuralFollowUpMonitor: () => null }));
vi.mock('@/components/compras/SupplierEcosystemSection', () => ({ SupplierEcosystemSection: () => null }));
vi.mock('@/features/layout/components/ModuleErrorBoundary', () => ({
  ModuleErrorBoundary: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/organisms/ElitePageWrapper', () => ({
  ElitePageWrapper: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/ui/illustrated-empty-state', () => ({
  IllustratedEmptyState: ({ title }: { title: string }) => <div>{title}</div>,
}));

const abrir = (rota: string) =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route path="/cotacao" element={<Cotacao />} />
        <Route path="/cotacao/:id" element={<Cotacao />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.chamadas = [];
  estado.erro = null;
  estado.servirDadoAnterior = false;
  estado.totalCountForcado = null;
  estado.refetches = 0;
  // A antiga NAO esta na primeira pagina (como acontece acima de 100 linhas).
  estado.paginaUm = [solicitacao('sol-nova', 'SOL-2026-0300')];
  estado.porId = new Map([
    ['sol-nova', solicitacao('sol-nova', 'SOL-2026-0300')],
    ['sol-antiga', solicitacao('sol-antiga', 'SOL-2026-0001')],
  ]);
});

describe('Cotacao - abre a solicitacao do link (QA J2-18/J2-19)', () => {
  it('pede a solicitacao do link ao servidor, mesmo fora da primeira pagina', () => {
    abrir('/cotacao?id=sol-antiga');

    expect(estado.chamadas).toContainEqual({ id: 'sol-antiga' });
    expect(screen.getByText('#SOL-2026-0001')).toBeInTheDocument();
    expect(screen.queryByText('#SOL-2026-0300')).not.toBeInTheDocument();
  });

  it('respeita o :id da rota /cotacao/:id', () => {
    abrir('/cotacao/sol-antiga');

    expect(estado.chamadas).toContainEqual({ id: 'sol-antiga' });
    expect(screen.getByText('#SOL-2026-0001')).toBeInTheDocument();
    expect(screen.queryByText('#SOL-2026-0300')).not.toBeInTheDocument();
  });

  it('sem id nenhum pede para escolher, em vez de cotar a mais recente', () => {
    abrir('/cotacao');

    expect(screen.getByText(/Escolha a solicita/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ADD QUOTE/i })).not.toBeInTheDocument();
    // O numero aparece como item da lista de escolha, nunca no cabecalho
    // "Quotation Cockpit" como se a tela ja estivesse cotando essa compra.
    expect(screen.getByRole('button', { name: /SOL-2026-0300/ })).toBeInTheDocument();
  });
});

/**
 * Revisao adversarial da correcao acima: a tela tratava tres situacoes diferentes
 * como "nao encontrada / nao ha nada", afirmando ao comprador coisas que o codigo
 * nao sabia.
 */
describe('Cotacao - nao confunde dado anterior, erro de leitura e ausencia', () => {
  it('dado anterior (keepPreviousData) nao vira "Solicitação não encontrada"', () => {
    estado.servirDadoAnterior = true;

    abrir('/cotacao?id=sol-antiga');

    expect(screen.queryByText('Solicitação não encontrada')).not.toBeInTheDocument();
    // tambem nao mostra a solicitacao ERRADA que o cache serviu
    expect(screen.queryByText('#SOL-2026-0300')).not.toBeInTheDocument();
  });

  it('erro de leitura do link diz que a leitura falhou, nao que nao existe', () => {
    estado.erro = { message: 'network error' };

    abrir('/cotacao?id=sol-antiga');

    expect(screen.getByText('Não foi possível carregar a solicitação')).toBeInTheDocument();
    expect(screen.queryByText('Solicitação não encontrada')).not.toBeInTheDocument();
  });

  it('erro na tela de escolha nao diz que nao ha solicitacoes para cotar', () => {
    estado.erro = { message: 'timeout' };

    abrir('/cotacao');

    expect(screen.getByText('Não foi possível carregar as solicitações')).toBeInTheDocument();
    expect(screen.queryByText('Empty Quote Queue')).not.toBeInTheDocument();
  });

  it('estado vazio da escolha fala portugues', () => {
    estado.paginaUm = [];

    abrir('/cotacao');

    expect(screen.queryByText('Empty Quote Queue')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma solicitação para cotar')).toBeInTheDocument();
  });

  it('busca no servidor acha a solicitacao fora das 100 mais recentes', async () => {
    estado.paginaUm = [solicitacao('sol-nova', 'SOL-2026-0300')];

    abrir('/cotacao');
    expect(screen.queryByText('#SOL-2026-0001')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar solicitação para cotar'), {
      target: { value: 'SOL-2026-0001' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Buscar$/i }));

    await waitFor(() => expect(estado.chamadas).toContainEqual({ search: 'SOL-2026-0001' }));
    await waitFor(() => expect(screen.getByText('#SOL-2026-0001')).toBeInTheDocument());
  });

  it('avisa quando ha mais solicitacoes do que a pagina mostra', () => {
    estado.paginaUm = [solicitacao('sol-nova', 'SOL-2026-0300')];
    estado.totalCountForcado = 412;

    abrir('/cotacao');

    expect(screen.getByText(/Mostrando 1 de 412 solicitações/)).toBeInTheDocument();
  });
});
