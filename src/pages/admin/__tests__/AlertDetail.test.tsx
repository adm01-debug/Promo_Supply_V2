import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AlertDetail from "../AlertDetail";

const mocks = vi.hoisted(() => ({ query: vi.fn(), navigate: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: mocks.query }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("react-router-dom", () => ({
  useParams: () => ({ id: "alerta-1" }),
  useNavigate: () => mocks.navigate,
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

type Alerta = {
  id: string;
  alert_type: string;
  severity: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
};

function payload(alert: Partial<Alerta>, related: unknown[] = []) {
  return {
    alert: {
      id: "alerta-1",
      alert_type: "fk_missing_cascade",
      severity: "HIGH",
      message: "87 FK em public sem ON DELETE/ON UPDATE explicito, nivel HIGH.",
      metadata: null,
      created_at: "2026-12-06T13:00:00Z",
      resolved_at: null,
      resolved_by: null,
      ...alert,
    },
    timeline: [],
    related_same_type: related,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("AlertDetail", () => {
  it("mostra o runbook proprio do alerta de FK sem cascata, nao o generico", () => {
    mocks.query.mockReturnValue({ data: payload({}), isLoading: false, error: null });
    render(<AlertDetail />);

    expect(screen.getByText("fk_missing_cascade")).toBeTruthy();
    expect(
      screen.getByText(/Runbook: Chaves estrangeiras sem politica de exclusao/),
    ).toBeTruthy();
    expect(screen.queryByText(/Runbook: Runbook genérico/)).toBeNull();
  });

  it("mostra o runbook proprio do alerta de tabela sem chave primaria", () => {
    mocks.query.mockReturnValue({
      data: payload({ alert_type: "db_missing_pk_or_replica_identity", severity: "CRITICAL" }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    expect(
      screen.getByText(/Runbook: Tabela sem chave primaria utilizavel/),
    ).toBeTruthy();
    expect(screen.getByText("CRITICAL")).toBeTruthy();
  });

  it("lista os passos sugeridos do runbook", () => {
    mocks.query.mockReturnValue({ data: payload({}), isLoading: false, error: null });
    render(<AlertDetail />);

    expect(screen.getByText("Passos sugeridos")).toBeTruthy();
    expect(screen.getByText(/Comecar pelo nivel HIGH/)).toBeTruthy();
  });

  it("mostra o metadata do alerta agrupado, com total e o SQL de diagnostico", () => {
    mocks.query.mockReturnValue({
      data: payload({
        metadata: {
          total: 87,
          nivel: "HIGH",
          diagnostic_sql:
            "SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = 'HIGH';",
          amostra: [{ child_table: "pedidos", suggested_sql: "ALTER TABLE public.pedidos ..." }],
        },
      }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    // O JSON bruto fica dentro do <details>; os blocos de payload acima dele
    // tambem usam <pre>, por isso a busca e ancorada no <details>.
    const bruto = document.querySelector("details pre");
    expect(bruto).toBeTruthy();
    expect(bruto!.textContent).toContain('"total": 87');
    expect(bruto!.textContent).toContain("suggested_sql");
    expect(bruto!.textContent).toContain("scan_fk_without_cascade_listar");
  });

  it("alerta aberto aparece como Aberto e resolvido como Resolvido", () => {
    mocks.query.mockReturnValue({ data: payload({}), isLoading: false, error: null });
    const { unmount } = render(<AlertDetail />);
    expect(screen.getByText("Aberto")).toBeTruthy();
    unmount();

    mocks.query.mockReturnValue({
      data: payload({ resolved_at: "2026-12-06T14:00:00Z", resolved_by: "abc" }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);
    expect(screen.getByText("Resolvido")).toBeTruthy();
  });

  it("estado de carregando nao renderiza runbook", () => {
    mocks.query.mockReturnValue({ data: undefined, isLoading: true, error: null });
    render(<AlertDetail />);
    expect(screen.queryByText(/Runbook:/)).toBeNull();
  });

  it("estado de erro mostra a mensagem da edge", () => {
    mocks.query.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error("Alert not found"),
    });
    render(<AlertDetail />);
    expect(screen.getByText(/Falha ao carregar detalhe: Alert not found/)).toBeTruthy();
  });

  it("o card de recentes do mesmo tipo linka para o detalhe de cada um", () => {
    mocks.query.mockReturnValue({
      data: payload({}, [
        { id: "alerta-2", severity: "MEDIUM", created_at: "2026-12-05T13:00:00Z", resolved_at: null },
      ]),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    expect(screen.getByText("Recentes do mesmo tipo")).toBeTruthy();
    const link = screen.getByText("Abrir") as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("/admin/health/alerts/alerta-2");
  });

  it("sem recentes do mesmo tipo o card nao aparece", () => {
    mocks.query.mockReturnValue({ data: payload({}, []), isLoading: false, error: null });
    render(<AlertDetail />);
    expect(screen.queryByText("Recentes do mesmo tipo")).toBeNull();
  });
  it("traz o conselho do banco para a tela: o que fazer e a consulta de diagnostico", () => {
    mocks.query.mockReturnValue({
      data: payload({
        metadata: {
          total: 87,
          hint: "Decida o que acontece ao excluir o pai antes de rodar o ALTER.",
          diagnostic_sql:
            "SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = 'HIGH';",
        },
      }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    // O texto tambem existe no JSON bruto, por isso a checagem e ancorada no bloco.
    const bloco = screen.getByText("O que fazer").parentElement!;
    expect(bloco.textContent).toContain("Decida o que acontece ao excluir o pai");
    expect(screen.getByText("Consulta de diagnostico")).toBeTruthy();
    const blocos = Array.from(document.querySelectorAll("pre")).map((e) => e.textContent ?? "");
    expect(blocos.some((t) => t.includes("WHERE severity = 'HIGH'"))).toBe(true);
  });

  it("a amostra do scanner vira tabela com uma linha por objeto e o SQL pronto", () => {
    mocks.query.mockReturnValue({
      data: payload({
        metadata: {
          amostra: [
            {
              child_table: "active_sessions",
              coluna: "tenant_id",
              coluna_obrigatoria: true,
              parent: "tenants",
              suggested_sql:
                "ALTER TABLE public.active_sessions DROP CONSTRAINT active_sessions_tenant_id_fkey",
            },
            {
              child_table: "aliquotas_tributarias",
              coluna: "organization_id",
              coluna_obrigatoria: false,
              parent: "organizations",
              suggested_sql: "ALTER TABLE public.aliquotas_tributarias DROP CONSTRAINT x",
            },
          ],
        },
      }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    expect(screen.getByText("Objetos encontrados (2)")).toBeTruthy();
    expect(screen.getByText("active_sessions")).toBeTruthy();
    expect(screen.getByText("aliquotas_tributarias")).toBeTruthy();
    // coluna_obrigatoria sai legivel, nao como "true"/"false"
    expect(screen.getByText("sim")).toBeTruthy();
    expect(screen.getByText("nao")).toBeTruthy();
    // suggested_sql nao e coluna da tabela: vira linha propria com botao
    const cabecalhos = Array.from(document.querySelectorAll("th")).map((e) => e.textContent);
    expect(cabecalhos).toContain("child_table");
    expect(cabecalhos).not.toContain("suggested_sql");
    expect(screen.getAllByText("Copiar").length).toBe(2);
  });

  it("copiar manda o SQL exato da linha para a area de transferencia", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    mocks.query.mockReturnValue({
      data: payload({
        metadata: {
          amostra: [{ child_table: "pedidos", suggested_sql: "ALTER TABLE public.pedidos ADD X" }],
        },
      }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    screen.getByText("Copiar").click();
    expect(writeText).toHaveBeenCalledWith("ALTER TABLE public.pedidos ADD X");
  });

  it("alerta sem payload acionavel nao mostra os blocos, so o JSON bruto", () => {
    mocks.query.mockReturnValue({
      data: payload({ alert_type: "stale_alerts", metadata: { total: 2 } }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);

    expect(screen.queryByText("O que fazer")).toBeNull();
    expect(screen.queryByText("Consulta de diagnostico")).toBeNull();
    expect(screen.queryByText(/Objetos encontrados/)).toBeNull();
    expect(document.querySelector("details pre")!.textContent).toContain('"total": 2');
  });

  it("amostra vazia ou com item que nao e objeto nao quebra a tela", () => {
    mocks.query.mockReturnValue({
      data: payload({ metadata: { amostra: [] } }),
      isLoading: false,
      error: null,
    });
    const { unmount } = render(<AlertDetail />);
    expect(screen.queryByText(/Objetos encontrados/)).toBeNull();
    unmount();

    mocks.query.mockReturnValue({
      data: payload({ metadata: { amostra: ["texto solto", 3] } }),
      isLoading: false,
      error: null,
    });
    render(<AlertDetail />);
    expect(screen.queryByText(/Objetos encontrados/)).toBeNull();
  });
});
