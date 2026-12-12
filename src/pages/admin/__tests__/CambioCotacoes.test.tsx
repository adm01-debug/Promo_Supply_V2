import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Children, isValidElement, type ReactNode } from "react";

const { toastSpy, estado } = vi.hoisted(() => ({
  toastSpy: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
  estado: {
    moedas: [] as unknown[],
    cotacoes: [] as unknown[],
    erroCotacoes: null as { message: string } | null,
    rpc: vi.fn(),
    insert: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq"]) q[m] = () => q;
      q.insert = (...a: unknown[]) => Promise.resolve(estado.insert(...a));
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve(
          tabela === "currencies"
            ? { data: estado.moedas, error: null }
            : { data: estado.erroCotacoes ? null : estado.cotacoes, error: estado.erroCotacoes },
        ).then(resolve);
      return q;
    },
    rpc: (...a: unknown[]) => estado.rpc(...a),
  },
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: toastSpy }));

// Radix Select nao abre em jsdom: troca por <select> nativo, mantendo o aria-label do trigger.
vi.mock("@/components/ui/select", () => {
  const rotuloDo = (children: ReactNode): string | undefined => {
    let rotulo: string | undefined;
    Children.forEach(children, (c) => {
      if (isValidElement(c) && (c.props as Record<string, unknown>)["aria-label"]) {
        rotulo = (c.props as Record<string, string>)["aria-label"];
      }
    });
    return rotulo;
  };
  return {
    Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: ReactNode }) => (
      <select aria-label={rotuloDo(children)} value={value} onChange={(e) => onValueChange(e.target.value)}>
        <option value="">Selecione</option>
        {children}
      </select>
    ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
  };
});

import CambioCotacoes from "@/pages/admin/CambioCotacoes";

const MOEDAS = [
  { code: "BRL", name: "Real", symbol: "R$", decimal_places: 2, is_active: true, created_at: "" },
  { code: "USD", name: "US Dollar", symbol: "$", decimal_places: 2, is_active: true, created_at: "" },
];
const COTACAO = {
  id: "c1",
  base_currency: "USD",
  quote_currency: "BRL",
  rate: 5.4,
  rate_date: "2026-12-05",
  source: "manual",
  created_at: "",
};

const montar = (filho: ReactNode) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{filho}</QueryClientProvider>);
};

describe("CambioCotacoes", () => {
  beforeEach(() => {
    Object.values(toastSpy).forEach((f) => f.mockReset());
    estado.moedas = MOEDAS;
    estado.cotacoes = [];
    estado.erroCotacoes = null;
    estado.rpc.mockReset();
    estado.insert.mockReset();
  });

  it("estado vazio: sem moedas avisa e bloqueia o cadastro", async () => {
    estado.moedas = [];
    montar(<CambioCotacoes />);
    expect(await screen.findByText(/Nenhuma moeda cadastrada/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /Nova cotação/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("estado vazio de cotacoes explica que nao ha conversao", async () => {
    montar(<CambioCotacoes />);
    expect(await screen.findByText(/Nenhuma cotação cadastrada/)).toBeTruthy();
  });

  it("lista cotacoes com data e taxa formatadas", async () => {
    estado.cotacoes = [COTACAO];
    montar(<CambioCotacoes />);
    expect(await screen.findByText("05/12/2026")).toBeTruthy();
    expect(screen.getByText("5,40")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Editar cotação USD para BRL/ })).toBeTruthy();
  });

  it("erro ao carregar cotacoes aparece como alerta", async () => {
    estado.erroCotacoes = { message: "boom" };
    montar(<CambioCotacoes />);
    expect((await screen.findByRole("alert")).textContent).toMatch(/boom/);
  });

  it("cadastro com campos vazios nao chama o banco", async () => {
    montar(<CambioCotacoes />);
    await waitFor(() => expect((screen.getByRole("button", { name: /Nova cotação/ }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: /Nova cotação/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(toastSpy.error).toHaveBeenCalled());
    expect(estado.insert).not.toHaveBeenCalled();
  });

  it("conversao de teste chama fx_convert com os parametros e mostra o resultado", async () => {
    estado.rpc.mockResolvedValue({ data: 540, error: null });
    montar(<CambioCotacoes />);
    await screen.findByText(/Conversão de teste/);
    await waitFor(() => expect(screen.getAllByRole("option", { name: /USD/ }).length).toBeGreaterThan(0));
    fireEvent.change(screen.getByRole("combobox", { name: "Moeda de origem" }), { target: { value: "USD" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Moeda de destino" }), { target: { value: "BRL" } });
    fireEvent.change(screen.getByLabelText("Data"), { target: { value: "2026-12-07" } });
    fireEvent.click(screen.getByRole("button", { name: "Converter" }));
    await waitFor(() => expect(estado.rpc).toHaveBeenCalled());
    expect(estado.rpc).toHaveBeenCalledWith("fx_convert", { _amount: 100, _from: "USD", _to: "BRL", _date: "2026-12-07" });
    expect((await screen.findByRole("status")).textContent).toMatch(/100,00 USD = 540,00 BRL/);
  });

  it("conversao sem cotacao (null) avisa em vez de mostrar zero", async () => {
    estado.rpc.mockResolvedValue({ data: null, error: null });
    montar(<CambioCotacoes />);
    await waitFor(() => expect(screen.getAllByRole("option", { name: /USD/ }).length).toBeGreaterThan(0));
    fireEvent.change(screen.getByRole("combobox", { name: "Moeda de origem" }), { target: { value: "USD" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Moeda de destino" }), { target: { value: "BRL" } });
    fireEvent.click(screen.getByRole("button", { name: "Converter" }));
    expect((await screen.findByRole("status")).textContent).toMatch(/Sem cotação USD → BRL/);
  });

  it("cadastro valido grava com fonte manual e invalida a lista", async () => {
    estado.insert.mockReturnValue({ error: null });
    montar(<CambioCotacoes />);
    await waitFor(() => expect((screen.getByRole("button", { name: /Nova cotação/ }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: /Nova cotação/ }));
    await screen.findByText(/1 unidade da moeda base/);
    fireEvent.change(screen.getAllByRole("combobox", { name: "Moeda base" }).slice(-1)[0], { target: { value: "USD" } });
    fireEvent.change(screen.getAllByRole("combobox", { name: "Moeda cotada" }).slice(-1)[0], { target: { value: "BRL" } });
    fireEvent.change(screen.getByLabelText("Taxa"), { target: { value: "5,4321" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(estado.insert).toHaveBeenCalled());
    expect(estado.insert.mock.calls[0][0]).toMatchObject({ base_currency: "USD", quote_currency: "BRL", rate: 5.4321, source: "manual" });
    await waitFor(() => expect(toastSpy.success).toHaveBeenCalled());
  });
});
