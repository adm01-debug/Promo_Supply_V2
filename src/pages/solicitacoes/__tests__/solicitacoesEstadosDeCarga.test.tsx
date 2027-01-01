import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Solicitacoes from "@/pages/solicitacoes/Solicitacoes";

const estado = vi.hoisted(() => ({
  solicitacoes: [] as Array<Record<string, unknown>>,
  totalCount: 0,
  loading: false,
  error: null as string | null,
  refetch: vi.fn(),
  ultimaChamada: undefined as Record<string, unknown> | undefined,
}));

const empresaIdsVazio: string[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const consulta: Record<string, unknown> = {};
  for (const metodo of ["select", "eq", "in", "not", "order", "range", "limit", "update", "insert", "delete", "single", "maybeSingle"]) {
    consulta[metodo] = () => consulta;
  }
  consulta.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null, count: 0 }).then(resolve, reject);
  return { supabase: { from: () => consulta, channel: () => ({ on: () => ({ subscribe: () => undefined }) }), removeChannel: () => undefined } };
});

vi.mock("@/components/compras/NovaSolicitacaoModal", () => ({
  NovaSolicitacaoModal: () => null,
}));

vi.mock("@/components/compras/IAAdvisor", () => ({
  IAAdvisor: () => null,
}));

// O Planning Console faz a consulta propria dele (lotes aguardando cotacao) com
// useQuery; aqui nao ha QueryClientProvider e o que se mede e a chamada DA PAGINA.
vi.mock("@/components/compras/BulkPlanningConsole", () => ({
  BulkPlanningConsole: () => null,
}));

vi.mock("@/components/compras/FiltrosAvancados", () => ({
  FiltrosAvancados: () => null,
  initialFilters: {},
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

vi.mock("@/hooks/useAccountFilters", () => ({
  useAccountFilters: () => ({
    loading: true,
    filters: { searchTerm: "", statusFilter: "todas", tipoFilter: "todos", advancedFilters: {} },
    patchFilters: vi.fn(),
  }),
}));

vi.mock("@/hooks/useRealtimeSubscription", () => ({
  useRealtimeSubscription: () => undefined,
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: empresaIdsVazio }),
}));

vi.mock("@/features/solicitacoes", () => ({
  useSolicitacoes: (filtros: Record<string, unknown>) => {
    estado.ultimaChamada = filtros;
    return {
      solicitacoes: estado.solicitacoes,
      totalCount: estado.totalCount,
      loading: estado.loading,
      error: estado.error,
      updateStatus: vi.fn(),
      bulkUpdateStatus: vi.fn(),
      refetch: estado.refetch,
    };
  },
  // E051: os cartoes do topo leem o total do banco por esta RPC.
  useSolicitacoesKPIs: () => ({
    kpis: { total: 0, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 },
    loading: false,
  }),
}));

vi.mock("@/features/solicitacoes/hooks/useFluxosAprovacao", () => ({
  useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }),
}));

// A pagina resolve o nome do gestor com useQuery; este teste nao monta
// QueryClientProvider e nao esta medindo esse dado - o mapa fica vazio.
const semNomes = new Map<string, string>();
vi.mock("@/features/solicitacoes/hooks/useNomesDeGestor", () => ({
  useNomesDeGestor: () => semNomes,
}));

const renderSolicitacoes = () =>
  render(
    <MemoryRouter>
      <Solicitacoes />
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.solicitacoes = [];
  estado.totalCount = 0;
  estado.loading = false;
  estado.error = null;
  estado.refetch = vi.fn();
  estado.ultimaChamada = undefined;
});

describe("Solicitacoes - falha de carga nao vira lista vazia (QA 250)", () => {
  it("mostra o erro da consulta no lugar do 'Nenhum registro encontrado'", () => {
    estado.error = "permission denied for table solicitacoes";
    renderSolicitacoes();

    expect(screen.getByText(/carregar as solicita/i)).toBeInTheDocument();
    expect(screen.getByText("permission denied for table solicitacoes")).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum registro encontrado/i)).not.toBeInTheDocument();
  });

  it("o botao de nova tentativa chama o refetch do hook", () => {
    estado.error = "timeout";
    renderSolicitacoes();

    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/i }));

    expect(estado.refetch).toHaveBeenCalledTimes(1);
  });

  it("pede a pagina ao hook, em vez de aceitar a fatia padrao", () => {
    renderSolicitacoes();

    // A primeira pagina e 1, nao 0: `useSolicitacoes` calcula a fatia como
    // `(page - 1) * pageSize` e `page || 1` transformava o 0 em 1 -- com isso as
    // paginas 0 e 1 pediam a MESMA faixa e as ultimas 96 das 296 solicitacoes de
    // producao nao abriam por clique nenhum. Ver src/lib/paginacao.ts.
    expect(estado.ultimaChamada).toMatchObject({ page: 1, pageSize: 100 });
  });
});

describe("Solicitacoes - paginador ligado ao total (QA 250)", () => {
  it("o fonte usa totalCount no badge e no rodape, e desabilita Anterior na primeira pagina", () => {
    const fonte = readFileSync(resolve(process.cwd(), "src/pages/solicitacoes/Solicitacoes.tsx"), "utf8");

    expect(fonte).toContain("totalCount > filteredSolicitacoes.length");
    expect(fonte).toContain("Mostrando {filteredSolicitacoes.length} de {totalCount}");
    // A conta de limite saiu do JSX para src/lib/paginacao.ts, onde e testada:
    // foi dentro do JSX que o off-by-one de pagina passou.
    expect(fonte).toContain("disabled={!temPaginaAnterior(page)}");
    expect(fonte).toContain("temProximaPagina(page, SOLICITACOES_PAGE_SIZE, totalCount)");
    expect(fonte).not.toContain("useState(0)");
  });
});
