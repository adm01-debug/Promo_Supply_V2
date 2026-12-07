import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { somarDemandaDoMes } from "@/components/compras/demandPredictionData";
import { EnhancedBulkActionsBar } from "@/components/compras/EnhancedBulkActionsBar";
import type { BulkItem } from "@/components/compras/BulkOperationsPreview";

type Linhas = Record<string, unknown[]>;
const dados: { linhas: Linhas } = { linhas: {} };
let queryFns: Array<() => Promise<unknown>> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const cadeia: Record<string, unknown> = {
        select: () => cadeia,
        gte: () => cadeia,
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: dados.linhas[tabela] ?? [] }).then(ok),
      };
      return cadeia;
    },
  },
}));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ user: { id: "u1" }, organizationId: "o1" }) }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: { queryFn: () => Promise<unknown> }) => {
    queryFns.push(opts.queryFn);
    return { data: undefined, isLoading: false };
  },
}));

import { useSupplierScorecardData, calcularNotaGeral, classificarRisco, getRiskBadge } from "@/components/compras/scorecard/supplierScorecardData";

async function rodarScorecard() {
  queryFns = [];
  const Probe = () => {
    useSupplierScorecardData(30);
    return null;
  };
  render(<Probe />);
  return (await queryFns[0]()) as Array<{
    id: string;
    overallScore: number | null;
    riskLevel: string;
    avgDeliveryDays: number | null;
    metrics: Record<string, number | null>;
  }>;
}

beforeEach(() => {
  dados.linhas = {};
});

describe("scorecard de fornecedores: sem nota inventada", () => {
  it("fornecedor sem entrega, sem avaliacao e sem qualificacao fica 'sem avaliacao' (antes: 70/75/80 fixos)", async () => {
    dados.linhas = {
      fornecedores: [{ id: "f1", razao_social: "Alfa", segmento: null, avaliacao: null, prazo_medio_entrega: null, status: "ativo" }],
      pedidos: [{ id: "p1", fornecedor_id: "f1", status: "aberto", valor_total: 10, data_entrega: null, data_previsao: null, created_at: new Date().toISOString() }],
    };
    const [f] = await rodarScorecard();
    expect(f.overallScore).toBeNull();
    expect(f.riskLevel).toBe("unrated");
    expect(f.avgDeliveryDays).toBeNull();
    expect(f.metrics).toEqual({ slaCompliance: null, deliveryTime: null, quality: null });
  });

  it("nao existem mais metricas comunicacao/flexibilidade/preco nem tendencia", async () => {
    dados.linhas = {
      fornecedores: [{ id: "f1", razao_social: "Alfa", segmento: "X", avaliacao: 4, prazo_medio_entrega: 5, status: "ativo" }],
    };
    const [f] = await rodarScorecard();
    expect(Object.keys(f.metrics).sort()).toEqual(["deliveryTime", "quality", "slaCompliance"]);
    expect(f).not.toHaveProperty("trend");
    expect(f).not.toHaveProperty("previousScore");
  });

  it("usa a avaliacao real do cadastro quando e o unico dado, e ordena sem-avaliacao por ultimo", async () => {
    dados.linhas = {
      fornecedores: [
        { id: "f1", razao_social: "Sem dado", segmento: null, avaliacao: null, prazo_medio_entrega: null, status: "ativo" },
        { id: "f2", razao_social: "Com nota", segmento: null, avaliacao: 4, prazo_medio_entrega: null, status: "ativo" },
      ],
      pedidos: [{ id: "p1", fornecedor_id: "f1", status: "aberto", valor_total: 1, data_entrega: null, data_previsao: null, created_at: new Date().toISOString() }],
    };
    const lista = await rodarScorecard();
    expect(lista.map((f) => f.id)).toEqual(["f2", "f1"]);
    expect(lista[0].overallScore).toBe(80);
  });
});

describe("calcularNotaGeral / classificarRisco", () => {
  it("renormaliza os pesos so entre as metricas existentes", () => {
    expect(calcularNotaGeral({ slaCompliance: 100, deliveryTime: null, quality: null })).toBe(100);
    expect(calcularNotaGeral({ slaCompliance: 100, deliveryTime: 60, quality: 80 })).toBe(Math.round((100 * 0.25 + 60 * 0.2 + 80 * 0.25) / 0.7));
  });

  it("sem nenhuma metrica devolve null e risco 'unrated'", () => {
    expect(calcularNotaGeral({ slaCompliance: null, deliveryTime: null, quality: null })).toBeNull();
    expect(classificarRisco(null)).toBe("unrated");
    expect(getRiskBadge("unrated").label).toBe("Sem avaliação");
  });

  it("faixas de risco seguem 50/65/80", () => {
    expect([49, 50, 64, 65, 79, 80].map(classificarRisco)).toEqual(["critical", "high", "high", "medium", "medium", "low"]);
  });
});

describe("previsao de demanda: quantidade real", () => {
  it("soma pedido_itens.quantidade em vez de pedidos * 10", () => {
    const r = somarDemandaDoMes([
      { valor_total: 100, data_emissao: "2026-11-01", pedido_itens: [{ quantidade: 3 }, { quantidade: 7 }] },
      { valor_total: 50, data_emissao: "2026-11-02", pedido_itens: [{ quantidade: 250 }] },
    ]);
    expect(r).toEqual({ totalValue: 150, totalQuantity: 260 });
  });

  it("pedido sem itens conta 0, nao 10", () => {
    expect(somarDemandaDoMes([{ valor_total: 5, data_emissao: "2026-11-01", pedido_itens: [] }]).totalQuantity).toBe(0);
    expect(somarDemandaDoMes([{ valor_total: 5, data_emissao: "2026-11-01" }]).totalQuantity).toBe(0);
    expect(somarDemandaDoMes([]).totalQuantity).toBe(0);
  });
});

describe("barra de acoes em massa: sem saving inventado", () => {
  it("a previa expandida nao mostra mais 'Previsao de Saving' (15% do valor)", () => {
    render(
      <EnhancedBulkActionsBar
        entityType="pedidos"
        selectedItems={[{ id: "p1", title: "PO-1", subtitle: "F", value: 1000 }] as unknown as BulkItem[]}
        totalCount={1}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onExecute={vi.fn(async () => true)}
        isAllSelected={false}
        statusOptions={[]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /prévia da seleção/ }));
    expect(screen.getByText("Impacto Financeiro")).toBeInTheDocument();
    expect(screen.queryByText(/Previsão de Saving/)).not.toBeInTheDocument();
  });
});
