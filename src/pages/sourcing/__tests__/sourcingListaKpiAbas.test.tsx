import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Sourcing from "../Sourcing";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  events: [] as Array<Record<string, unknown>>,
  isLoading: false,
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("@/hooks/useLicitacoes", () => ({
  useSourcingEvents: () => ({ events: mocks.events, isLoading: mocks.isLoading }),
}));

const evento = (over: Record<string, unknown>) => ({
  id: "x",
  numero: "SRC-0001",
  title: "Evento",
  type: "rfp",
  status: "draft",
  closes_at: "2026-12-20T12:00:00.000Z",
  updated_at: "2026-12-01T13:00:00.000Z",
  budget_estimate: 1000,
  currency: "BRL",
  category: null,
  ...over,
});

// Fuso dos testes e America/Sao_Paulo (vitest.config.ts); "mes corrente" = dezembro/2026.
const EVENTOS = [
  evento({ id: "1", numero: "SRC-0001", title: "Camisetas corporativas", type: "rfp", status: "published" }),
  evento({ id: "2", numero: "SRC-0002", title: "Canetas metalicas", type: "rfq", status: "in_progress" }),
  evento({ id: "3", numero: "SRC-0003", title: "Mochilas", type: "auction", status: "evaluation" }),
  evento({ id: "4", numero: "SRC-0004", title: "Garrafas", type: "rfq", status: "awarded", updated_at: "2026-12-01T13:00:00.000Z" }),
  evento({ id: "5", numero: "SRC-0005", title: "Bones", type: "rfp", status: "awarded", updated_at: "2026-11-15T13:00:00.000Z" }),
];

const valorDoKpi = (rotulo: string) => {
  const bloco = screen.getByText(rotulo).parentElement as HTMLElement;
  return within(bloco).getAllByText(/./)[1]?.textContent ?? "";
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-02T12:00:00.000Z"));
  mocks.events = EVENTOS;
  mocks.isLoading = false;
  mocks.navigate.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("J11-02: KPIs do Strategic Sourcing saem dos eventos reais", () => {
  it("conta ativos, aguardando avaliacao e adjudicados do mes a partir da lista", () => {
    render(<Sourcing />);

    expect(valorDoKpi("Eventos Ativos")).toBe("2");
    expect(valorDoKpi("Aguardando Avaliação")).toBe("1");
    expect(valorDoKpi("Adjudicados (Mês)")).toBe("1");
  });

  it("nao exibe mais os numeros cravados 12 / 4 / 28 / R$ 142k", () => {
    render(<Sourcing />);

    expect(screen.queryByText("12")).toBeNull();
    expect(screen.queryByText("28")).toBeNull();
    expect(screen.queryByText("R$ 142k")).toBeNull();
  });

  it("zera os KPIs quando nao ha evento, em vez de mostrar 12", () => {
    mocks.events = [];
    render(<Sourcing />);

    expect(valorDoKpi("Eventos Ativos")).toBe("0");
    expect(valorDoKpi("Aguardando Avaliação")).toBe("0");
    expect(valorDoKpi("Adjudicados (Mês)")).toBe("0");
    expect(screen.getByText("Nenhum evento encontrado")).toBeTruthy();
  });

  it("mostra '-' no saving com title explicando que falta dado", () => {
    render(<Sourcing />);

    const saving = screen.getByTitle(/valor adjudicado/i);
    expect(saving.textContent).toBe("-");
  });
});

describe("J11-03: busca, abas e botao de filtros", () => {
  it("filtra pelo titulo digitado na busca", () => {
    render(<Sourcing />);
    expect(screen.getByText("Canetas metalicas")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Buscar por/i), { target: { value: "camise" } });

    expect(screen.getByText("Camisetas corporativas")).toBeTruthy();
    expect(screen.queryByText("Canetas metalicas")).toBeNull();
  });

  it("filtra pelo numero do evento", () => {
    render(<Sourcing />);

    fireEvent.change(screen.getByPlaceholderText(/Buscar por/i), { target: { value: "SRC-0003" } });

    expect(screen.getByText("Mochilas")).toBeTruthy();
    expect(screen.queryByText("Camisetas corporativas")).toBeNull();
  });

  it("mostra aviso de filtro sem resultado sem fingir que a base esta vazia", () => {
    render(<Sourcing />);

    fireEvent.change(screen.getByPlaceholderText(/Buscar por/i), { target: { value: "zzz-nao-existe" } });

    expect(screen.getByText(/Nenhum evento corresponde/i)).toBeTruthy();
    expect(screen.queryByText("Nenhum evento encontrado")).toBeNull();
  });

  it("aba RFQs mostra so eventos type=rfq e nao area em branco", () => {
    render(<Sourcing />);

    // Radix ativa a aba no mousedown, nao no click sintetico.
    fireEvent.mouseDown(screen.getByRole("tab", { name: "RFQs" }), { button: 0 });

    expect(screen.getByText("Canetas metalicas")).toBeTruthy();
    expect(screen.getByText("Garrafas")).toBeTruthy();
    expect(screen.queryByText("Camisetas corporativas")).toBeNull();
    expect(screen.queryByText("Mochilas")).toBeNull();
  });

  it("aba Leiloes mostra so eventos type=auction", () => {
    render(<Sourcing />);

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Leilões" }), { button: 0 });

    expect(screen.getByText("Mochilas")).toBeTruthy();
    expect(screen.queryByText("Canetas metalicas")).toBeNull();
  });

  it("nao renderiza o botao decorativo Filtros", () => {
    render(<Sourcing />);

    expect(screen.queryByRole("button", { name: /Filtros/i })).toBeNull();
  });
});
