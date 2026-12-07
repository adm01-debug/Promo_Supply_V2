import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ organizationId: "o1" }) }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    isLoading: false,
    data:
      queryKey[0] === "risk-heatmap-fornecedores"
        ? [
            { id: "f1", razao_social: "Eletro SA", avaliacao: 5, status: "ativo", categorias: { nome: "Eletrônicos" } },
            { id: "f2", razao_social: "Papel SA", avaliacao: 5, status: "ativo", categorias: { nome: "Papelaria" } },
          ]
        : [],
  }),
}));

import { RiskHeatMap } from "@/components/compras/RiskHeatMap";

describe("RiskHeatMap sem risco geopolitico inventado", () => {
  it("nao mostra a coluna Geo-Risk", () => {
    render(<RiskHeatMap />);
    expect(screen.queryByText("Geo-Risk")).not.toBeInTheDocument();
  });

  it("a categoria do fornecedor nao muda a nota geral (antes Eletronicos ganhava 60 fixo)", () => {
    render(<RiskHeatMap />);
    const linhas = screen.getAllByRole("row").filter((r) => /SA/.test(r.textContent ?? ""));
    expect(linhas).toHaveLength(2);
    const composto = (r: HTMLElement) => r.querySelectorAll("td")[6]?.textContent;
    expect(composto(linhas[0])).toBe(composto(linhas[1]));
  });
});
