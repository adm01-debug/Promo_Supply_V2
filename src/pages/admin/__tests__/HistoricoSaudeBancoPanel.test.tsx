import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * As três tabelas já coletavam em produção (~400 / ~230 / ~170 linhas em 16/12/2026)
 * e nenhuma tinha tela. O teste prova que o painel lê as três e mostra DELTA, não
 * o contador acumulado.
 */

const h = vi.hoisted(() => ({
  tamanhos: [] as Record<string, unknown>[],
  temporarios: [] as Record<string, unknown>[],
  deadlocks: [] as Record<string, unknown>[],
  erro: null as { message: string } | null,
  tabelasLidas: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      h.tabelasLidas.push(tabela);
      const dados =
        tabela === "table_size_snapshots"
          ? h.tamanhos
          : tabela === "temp_file_snapshots"
            ? h.temporarios
            : h.deadlocks;
      const fim = Promise.resolve({ data: dados, error: h.erro });
      const encadeia = {
        select: () => encadeia,
        gte: () => encadeia,
        order: () => encadeia,
        limit: () => fim,
      };
      return encadeia;
    },
  },
}));

import HistoricoSaudeBancoPanel from "../HistoricoSaudeBancoPanel";

const agora = Date.now();
const hAtras = (n: number) => new Date(agora - n * 3_600_000).toISOString();

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HistoricoSaudeBancoPanel />
    </QueryClientProvider>,
  );

describe("HistoricoSaudeBancoPanel", () => {
  beforeEach(() => {
    h.tamanhos = [];
    h.temporarios = [];
    h.deadlocks = [];
    h.erro = null;
    h.tabelasLidas = [];
  });

  it("le as tres tabelas de snapshot", async () => {
    montar();
    expect(await screen.findByTestId("historico-saude-banco")).toBeInTheDocument();
    expect(new Set(h.tabelasLidas)).toEqual(
      new Set(["table_size_snapshots", "temp_file_snapshots", "deadlock_snapshots"]),
    );
  });

  it("mostra o crescimento da tabela e o delta dos contadores, nao o acumulado", async () => {
    h.tamanhos = [
      { schema_name: "public", table_name: "telemetry_logs", total_bytes: 20 * 1024 * 1024, table_bytes: 1, index_bytes: 1, row_estimate: 50000, captured_at: hAtras(48) },
      { schema_name: "public", table_name: "telemetry_logs", total_bytes: 33 * 1024 * 1024, table_bytes: 1, index_bytes: 1, row_estimate: 58400, captured_at: hAtras(1) },
    ];
    // Acumulado 1.000.000 -> 1.000.002: o painel tem de dizer 2, nao 1.000.002.
    h.deadlocks = [
      { captured_at: hAtras(2), datname: "postgres", deadlocks: 1_000_000, conflicts: 0, stats_reset: "2026-08-30T00:00:00Z" },
      { captured_at: hAtras(1), datname: "postgres", deadlocks: 1_000_002, conflicts: 0, stats_reset: "2026-08-30T00:00:00Z" },
    ];
    montar();

    expect(await screen.findByText("telemetry_logs")).toBeInTheDocument();
    expect(screen.getByText("+13.0 MB")).toBeInTheDocument();
    expect(screen.getByText(/\+65\.0%/)).toBeInTheDocument();
    expect(screen.getByText("58.400")).toBeInTheDocument();

    const deadlocksCard = screen.getByText("Deadlocks na janela").closest("div")?.parentElement;
    expect(deadlocksCard?.textContent).toContain("2");
    expect(screen.queryByText("1.000.002")).not.toBeInTheDocument();
    expect(screen.getByText("Atenção")).toBeInTheDocument();
  });

  it("janela com contador reiniciado nao vira pico: e contada a parte", async () => {
    h.temporarios = [
      { captured_at: hAtras(3), datname: "postgres", temp_files: 10, temp_bytes: 900_000_000, stats_reset: "2026-08-30T00:00:00Z" },
      { captured_at: hAtras(2), datname: "postgres", temp_files: 0, temp_bytes: 0, stats_reset: hAtras(2.5) },
    ];
    montar();
    expect(await screen.findByText(/janela\(s\) ignorada\(s\) porque os contadores do Postgres reiniciaram/)).toBeInTheDocument();
    expect(screen.getByText("0.0 MB/h")).toBeInTheDocument();
  });

  it("sem duas coletas da mesma tabela diz isso em vez de tabela vazia", async () => {
    h.tamanhos = [
      { schema_name: "public", table_name: "pedidos", total_bytes: 1024, table_bytes: 1, index_bytes: 1, row_estimate: 1, captured_at: hAtras(1) },
    ];
    montar();
    expect(
      await screen.findByText(/Ainda não há duas coletas da mesma tabela na janela/),
    ).toBeInTheDocument();
  });

  it("erro de leitura aparece como erro, e diz que a leitura e so de admin", async () => {
    h.erro = { message: "permission denied for table table_size_snapshots" };
    montar();
    expect(await screen.findByText("Não foi possível ler o histórico")).toBeInTheDocument();
    expect(screen.getByText(/leitura exclusiva de admin/)).toBeInTheDocument();
  });
});
