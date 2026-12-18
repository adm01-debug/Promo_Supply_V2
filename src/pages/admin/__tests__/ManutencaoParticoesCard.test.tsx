import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ManutencaoParticoesCard from "../ManutencaoParticoesCard";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const confirmar = () => {
  fireEvent.click(screen.getByRole("button", { name: "Rodar manutenção agora" }));
  fireEvent.click(screen.getByRole("button", { name: "Rodar agora" }));
};

describe("ManutencaoParticoesCard", () => {
  it("so invoca a edge depois da confirmacao", () => {
    mocks.invoke.mockResolvedValue({ data: { results: [] }, error: null });
    render(<ManutencaoParticoesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Rodar manutenção agora" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("confirmado: chama maintain-partitions e mostra o resultado por tabela", async () => {
    mocks.invoke.mockResolvedValue({
      data: { results: [{ table: "audit_logs", result: null, skipped: "is not partitioned" }] },
      error: null,
    });
    render(<ManutencaoParticoesCard />);
    confirmar();
    await waitFor(() => expect(screen.getByText("Tabela não particionada: nada a manter.")).toBeTruthy());
    expect(mocks.invoke).toHaveBeenCalledWith("maintain-partitions", { method: "POST" });
    expect(screen.getByText("audit_logs")).toBeTruthy();
  });

  it("erro da edge aparece na tela", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Forbidden") });
    render(<ManutencaoParticoesCard />);
    confirmar();
    await waitFor(() => expect(screen.getByText("Manutenção não executada")).toBeTruthy());
    expect(screen.getByText("Forbidden")).toBeTruthy();
  });
});
