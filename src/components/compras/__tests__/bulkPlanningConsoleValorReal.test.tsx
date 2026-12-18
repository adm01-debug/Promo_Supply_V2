import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BulkPlanningConsole } from "@/components/compras/BulkPlanningConsole";

const estado = vi.hoisted(() => ({
  solicitacoes: [] as Array<Record<string, unknown>>,
  totalCount: 0,
  erroLista: null as Error | null,
  sourcing: [] as Array<Record<string, unknown>>,
  erroSourcing: null as { message: string } | null,
  empresaIds: null as string[] | null,
  filtrosRecebidos: undefined as Record<string, unknown> | undefined,
  tabelasConsultadas: [] as string[],
  filtroTenant: undefined as string[] | undefined,
}));

vi.mock("@/features/solicitacoes", () => ({
  fetchSolicitacoesData: async (
    _userId: string | undefined,
    _orgId: string | null | undefined,
    filtros: Record<string, unknown>,
  ) => {
    estado.filtrosRecebidos = filtros;
    if (estado.erroLista) throw estado.erroLista;
    return { data: estado.solicitacoes, totalCount: estado.totalCount };
  },
  solicitacoesQueryKey: (
    userId: string | undefined,
    orgId: string | null | undefined,
    filtros?: Record<string, unknown>,
  ) => ["solicitacoes", userId, orgId, filtros?.status, filtros?.pageSize, filtros?.empresaIds ?? "all"],
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "u1" }, organizationId: "org1" }),
}));

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({
    empresaIds: estado.empresaIds,
    queryKeyPart: estado.empresaIds?.join(",") ?? "all",
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (tabela: string) => {
    const resultado = () => ({
      data: estado.erroSourcing ? null : estado.sourcing,
      error: estado.erroSourcing,
    });
    const chain: Record<string, unknown> = {
      select: () => chain,
      in: (_coluna: string, valores: string[]) => {
        estado.filtroTenant = valores;
        return chain;
      },
      then: (onFulfilled: (v: unknown) => unknown) => Promise.resolve(resultado()).then(onFulfilled),
    };
    estado.tabelasConsultadas.push(tabela);
    return chain;
  };
  return { supabase: { from: (tabela: string) => builder(tabela) } };
});

const rota = { atual: "/solicitacoes", busca: "" };

const RotaAtual = () => {
  const local = useLocation();
  rota.atual = local.pathname;
  rota.busca = local.search;
  return null;
};

const renderConsole = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/solicitacoes"]}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <RotaAtual />
                <BulkPlanningConsole />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const solicitacao = (over: Record<string, unknown>) => ({
  id: "s1",
  numero: "SOL-001",
  titulo: "Mochila executiva",
  categoria: { nome: "Brindes" },
  quantidade: 10,
  unidade: "un",
  prioridade: "media",
  valor_estimado: null,
  ...over,
});

beforeEach(() => {
  estado.solicitacoes = [];
  estado.totalCount = 0;
  estado.erroLista = null;
  estado.sourcing = [];
  estado.erroSourcing = null;
  estado.empresaIds = null;
  estado.filtrosRecebidos = undefined;
  estado.tabelasConsultadas = [];
  estado.filtroTenant = undefined;
  rota.atual = "/solicitacoes";
  rota.busca = "";
});

describe("BulkPlanningConsole - valor em reais so quando ha dado real", () => {
  it("le as solicitacoes aguardando cotacao do banco, nao uma lista fixa no codigo", async () => {
    estado.solicitacoes = [solicitacao({})];
    estado.totalCount = 1;
    renderConsole();

    expect(await screen.findByText("Brindes")).toBeInTheDocument();
    expect(estado.filtrosRecebidos).toMatchObject({ status: "pendente", pageSize: 20 });
    // As categorias/itens inventados do mock nao existem mais.
    expect(screen.queryByText("Insumos TI")).not.toBeInTheDocument();
    expect(screen.queryByText("Brindes Premium")).not.toBeInTheDocument();
  });

  it("aplica o recorte do seletor de empresa na consulta (nao soma entre tenants)", async () => {
    estado.empresaIds = ["empresa-A"];
    estado.solicitacoes = [solicitacao({ valor_estimado: 1000 })];
    estado.totalCount = 1;
    renderConsole();

    await screen.findByText("Brindes");
    expect(estado.filtrosRecebidos).toMatchObject({ empresaIds: ["empresa-A"] });
    expect(estado.filtroTenant).toEqual(["empresa-A"]);
  });

  it("sem valor estimado em nenhuma solicitacao, NAO renderiza valor monetario", async () => {
    estado.solicitacoes = [solicitacao({}), solicitacao({ id: "s2", numero: "SOL-002" })];
    estado.totalCount = 2;
    renderConsole();

    expect(await screen.findByText("Sem valor estimado nas solicitações selecionadas")).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("com valor estimado, soma o valor REAL das selecionadas e declara o recorte carregado", async () => {
    estado.solicitacoes = [
      solicitacao({ valor_estimado: 1200.5 }),
      solicitacao({ id: "s2", numero: "SOL-002", valor_estimado: 800 }),
      solicitacao({ id: "s3", numero: "SOL-003", valor_estimado: null }),
    ];
    estado.totalCount = 287;
    renderConsole();

    // O total fica no bloco "Valor Planejado" do cabecalho (o valor por lote
    // aparece tambem na linha, por isso o escopo).
    const total = () => screen.getByText("Valor Planejado").parentElement as HTMLElement;
    await waitFor(() => expect(total()).toHaveTextContent("R$ 2.000,50"));
    expect(total()).toHaveTextContent("2 de 3 selecionados com valor estimado");
    // O recorte de 20 linhas nao pode ficar escondido atras de "aguardando cotacao".
    expect(total()).toHaveTextContent("3 de 287 pendentes carregados");

    // Desmarcar um lote tira o valor dele do total.
    fireEvent.click(screen.getByText("SOL-002 • 10 UN"));
    expect(total()).toHaveTextContent("R$ 1.200,50");
    expect(total()).toHaveTextContent("1 de 2 selecionados com valor estimado");
  });

  it("nao exibe savings projetado, frete, compliance nem meta inventados", async () => {
    estado.solicitacoes = [solicitacao({ valor_estimado: 1000 })];
    estado.totalCount = 1;
    renderConsole();

    expect(await screen.findByText(/não existe preço-alvo por item em compras/i)).toBeInTheDocument();
    expect(screen.getByText(/não há regra de conformidade por lote/i)).toBeInTheDocument();
    expect(screen.queryByText("98.2%")).not.toBeInTheDocument();
    expect(screen.queryByText(/85% alcançado/)).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$ 4\.2k/)).not.toBeInTheDocument();
    expect(screen.queryByText(/correlação de 94%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/% FRETE/)).not.toBeInTheDocument();
  });
});

describe("BulkPlanningConsole - consulta que falha nao vira tela vazia", () => {
  it("com erro na consulta, mostra o erro e NAO afirma que nao ha solicitacoes", async () => {
    estado.erroLista = new Error("permission denied for table solicitacoes");
    renderConsole();

    expect(await screen.findByText(/A lista vazia não significa que não há solicitações/i)).toBeInTheDocument();
    expect(screen.getByText("permission denied for table solicitacoes")).toBeInTheDocument();
    expect(screen.getByText(/Indisponível: a consulta das solicitações falhou/i)).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma solicitação aguardando cotação neste recorte/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tentar carregar os lotes de novo/i })).toBeInTheDocument();
  });

  it("sem erro e sem linhas, o estado vazio continua existindo", async () => {
    renderConsole();

    expect(await screen.findByText(/Nenhuma solicitação aguardando cotação neste recorte/i)).toBeInTheDocument();
    expect(screen.queryByText(/a consulta falhou/i)).not.toBeInTheDocument();
  });
});

describe("BulkPlanningConsole - meta de saving vem de sourcing_projects", () => {
  it("usa a media real de target_saving_pct dos projetos em aberto", async () => {
    estado.solicitacoes = [solicitacao({})];
    estado.totalCount = 1;
    estado.sourcing = [
      { status: "planning", target_saving_pct: 16.5 },
      { status: "negotiation", target_saving_pct: 13.5 },
      { status: "completed", target_saving_pct: 99 },
    ];
    renderConsole();

    expect(await screen.findByText("15% em 2 projeto(s) em aberto")).toBeInTheDocument();
    expect(estado.tabelasConsultadas).toContain("sourcing_projects");
    expect(screen.queryByText("sem meta cadastrada")).not.toBeInTheDocument();
  });

  it("sem projeto com alvo, diz que nao ha alvo cadastrado; com erro, diz que falhou", async () => {
    estado.solicitacoes = [solicitacao({})];
    estado.totalCount = 1;
    renderConsole();
    expect(await screen.findByText("nenhum alvo cadastrado")).toBeInTheDocument();

    estado.erroSourcing = { message: "permission denied for table sourcing_projects" };
    renderConsole();
    expect(await screen.findByText("não foi possível carregar a meta")).toBeInTheDocument();
  });
});

/** Os lotes chegam por consulta assincrona: so depois disso o CTA tem lote unico. */
const esperarLotes = () => screen.findByText(/SOL-001 •/);

describe("BulkPlanningConsole - botoes deixam de ser mortos", () => {
  it("com uma solicitacao selecionada, abre a cotacao dela", async () => {
    estado.solicitacoes = [solicitacao({ valor_estimado: 500 })];
    estado.totalCount = 1;
    renderConsole();
    await esperarLotes();

    const botao = screen.getByRole("button", { name: /^Abrir cotação de SOL-001$/i });
    fireEvent.click(botao);

    expect(rota.atual).toBe("/cotacao");
    expect(rota.busca).toBe("?id=s1");
  });

  it("com mais de uma selecionada, o botao do cabecalho diz por que esta desabilitado", async () => {
    estado.solicitacoes = [solicitacao({}), solicitacao({ id: "s2", numero: "SOL-002" })];
    estado.totalCount = 2;
    renderConsole();
    await esperarLotes();

    const botao = screen.getByRole("button", { name: /Abrir cotação indisponível/i });
    expect(botao).toBeDisabled();
    expect(screen.getByText(/Disparo de cotação em lote não existe no sistema/i)).toBeInTheDocument();
  });

  it("o COTAR da linha abre a cotacao sem precisar desmarcar os outros lotes", async () => {
    estado.solicitacoes = [solicitacao({}), solicitacao({ id: "s2", numero: "SOL-002" })];
    estado.totalCount = 2;
    renderConsole();

    const cotar = await screen.findByRole("button", { name: /Abrir cotação do lote SOL-002/i });
    fireEvent.click(cotar);

    expect(rota.atual).toBe("/cotacao");
    expect(rota.busca).toBe("?id=s2");
  });

  it("a selecao do lote responde ao teclado", async () => {
    estado.solicitacoes = [solicitacao({ valor_estimado: 100 }), solicitacao({ id: "s2", numero: "SOL-002" })];
    estado.totalCount = 2;
    renderConsole();

    await esperarLotes();
    const linha = screen.getByRole("button", { name: /SOL-002 — remover da seleção/i });
    fireEvent.keyDown(linha, { key: "Enter" });

    expect(screen.getByRole("button", { name: /SOL-002 — incluir na seleção/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Abrir cotação de SOL-001$/i })).toBeEnabled();
  });

  it("VALIDAR fica desabilitado com o motivo visivel e o card de cotacoes navega", async () => {
    estado.solicitacoes = [solicitacao({})];
    estado.totalCount = 1;
    renderConsole();

    await esperarLotes();
    expect(screen.getByRole("button", { name: /Validar indisponível/i })).toBeDisabled();
    expect(screen.getByText(/Sem benchmark de mercado e sem serviço de validação por IA/i)).toBeInTheDocument();

    // Com 1 lote selecionado o card leva para a cotacao DESSE lote. O comentario
    // anterior dizia que "/cotacao sem id cai na solicitacao mais recente" -- era
    // verdade e era o defeito J2-19; hoje /cotacao sem id mostra a tela de escolha
    // da solicitacao. Mandar o id continua sendo o certo: a tela abre direto no
    // lote que o usuario selecionou, sem um passo a mais.
    fireEvent.click(screen.getByRole("button", { name: /Abrir tela de cotações em SOL-001/i }));
    expect(rota.atual).toBe("/cotacao");
    expect(rota.busca).toBe("?id=s1");
    expect(screen.queryByText(/acompanhar as propostas já recebidas/i)).not.toBeInTheDocument();
  });
});
