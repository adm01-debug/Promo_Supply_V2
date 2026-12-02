import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
    const lista = id
      ? ([estado.porId.get(id)].filter(Boolean) as Array<Record<string, unknown>>)
      : estado.paginaUm;
    return { solicitacoes: lista, loading: false, totalCount: lista.length, error: null };
  },
}));

vi.mock('@/features/cotacoes', () => ({
  useCotacoes: () => ({ cotacoes: [], createCotacao: vi.fn(), selectCotacao: vi.fn() }),
}));

vi.mock('@/hooks/useFornecedores', () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1' }) }));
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
