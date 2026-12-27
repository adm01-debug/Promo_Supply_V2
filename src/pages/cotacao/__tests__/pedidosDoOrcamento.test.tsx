import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PedidosDoOrcamento, comoVem, montarResposta } from "../PedidosDoOrcamento";

const m = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  rpc: vi.fn(),
  lista: vi.fn(),
  filtros: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: m.rpc, functions: { invoke: m.invoke }, from: () => ({ select: () => ({ eq: () => ({ order: m.lista }) }) }) },
}));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ user: { id: "u1" }, organizationId: "o1" }) }));
vi.mock("@/lib/feedbackToast", () => ({ toast: m.toast }));
vi.mock("@/hooks/useFornecedores", () => ({
  useFornecedores: (filtros: unknown) => {
    m.filtros(filtros);
    return { loading: false, fornecedores: [{ id: "f1", razao_social: "Marcenaria Ltda", nome_fantasia: "Marcenaria" }] };
  },
}));

const PEDIDO = {
  id: "p1", orcamento_numero: "ORC-7", revisao: 2, descricao: "Caixa de madeira", quantidade: 1200,
  gravacao: { tecnica: "laser", local: "tampa", cores: 1 }, observacao: "Com dobradiça", foto_ref: "arq", responder_ate: null,
  criado_em: "2026-12-27T18:00:00Z",
};
const CHEIO = {
  fornecedor_id: "f1", custo_unitario: "1.022,50", quantidade_cotada: "1200", prazo_entrega_dias_uteis: "10",
  validade_ate: "2027-01-30", frete_incluso: "sim", ipi_incluso: "nao", gravacao_inclusa: "nao",
};
const montar = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PedidosDoOrcamento />
  </QueryClientProvider>,
);

describe("montarResposta", () => {
  it("lê número brasileiro e leva o que a pessoa respondeu", () => {
    expect(montarResposta(CHEIO)).toEqual({
      resultado: "cotado", fornecedor_id: "f1", custo_unitario: 1022.5, quantidade_cotada: 1200, prazo_entrega_dias_uteis: 10,
      validade_ate: "2027-01-30", frete_incluso: true, ipi_incluso: false, gravacao_inclusa: false,
    });
    expect(montarResposta({ ...CHEIO, custo_unitario: "0,0875" })).toMatchObject({ custo_unitario: 0.0875 });
    expect(montarResposta({ ...CHEIO, custo_unitario: "22.5" })).toMatchObject({ custo_unitario: 22.5 });
  });

  it.each([
    [{ fornecedor_id: "" }, /quem passou o preço/],
    [{ custo_unitario: "" }, /custo por peça/],
    [{ custo_unitario: "abc" }, /custo por peça/],
    [{ quantidade_cotada: "0" }, /quantidade/],
    [{ prazo_entrega_dias_uteis: "1,5" }, /dias úteis/],
    [{ validade_ate: "" }, /até quando/],
    [{ ipi_incluso: "" }, /IPI/],
  ])("em falta, diz o que falta: %o", (troca, frase) => {
    expect(montarResposta({ ...CHEIO, ...troca })).toMatch(frase);
  });
});

it("diz como a peça vem", () => {
  expect(comoVem(null)).toBe("Peça lisa");
  expect(comoVem(PEDIDO.gravacao)).toBe("Gravada: laser, tampa, 1 cor");
  expect(comoVem({})).toBe("Gravada: ver o orçamento");
});

describe("PedidosDoOrcamento", () => {
  beforeEach(() => vi.clearAllMocks());

  it("some quando não há pedido, e também quando a tabela ainda não existe", async () => {
    for (const resposta of [{ data: [], error: null }, { data: null, error: { code: "PGRST205", message: "x" } }]) {
      m.lista.mockResolvedValue(resposta);
      const { container, unmount } = montar();
      await waitFor(() => expect(m.lista).toHaveBeenCalled());
      expect(container.textContent).toBe("");
      unmount();
    }
  });

  it("falha de leitura aparece como falha", async () => {
    m.lista.mockResolvedValue({ data: null, error: { code: "42501", message: "sem permissão" } });
    montar();
    expect((await screen.findByRole("alert")).textContent).toMatch(/sem permissão/);
  });

  it("procura o fornecedor no servidor e só envia com tudo respondido", async () => {
    m.lista.mockResolvedValue({ data: [PEDIDO], error: null });
    montar();
    expect(await screen.findByText(/Orçamento ORC-7, revisão 2 · Gravada: laser, tampa, 1 cor/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Responder custo" }));
    fireEvent.change(screen.getByLabelText("Fornecedor que passou o preço"), { target: { value: "marc" } });
    fireEvent.click(await screen.findByRole("button", { name: "Marcenaria" }));
    expect(m.filtros).toHaveBeenCalledWith({ search: "marc", page: 1, pageSize: 8 });
    fireEvent.change(screen.getByLabelText("Custo por peça (R$)"), { target: { value: "22,50" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar resposta" }));
    expect(m.toast.error).toHaveBeenCalledWith(expect.stringMatching(/prazo de entrega/));
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("sem fornecedor exige motivo, e a recusa do banco aparece em português, com a janela aberta", async () => {
    m.lista.mockResolvedValue({ data: [PEDIDO], error: null });
    m.rpc.mockResolvedValueOnce({ data: null, error: { message: "pedido_fechado: o pedido foi cancelado no orçamento" } });
    montar();
    fireEvent.click(await screen.findByRole("button", { name: "Não há fornecedor" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar resposta" }));
    expect(m.rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "ninguém faz" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar resposta" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenLastCalledWith("o pedido foi cancelado no orçamento"));
    expect(screen.getByLabelText("Motivo")).toBeTruthy();

    m.rpc.mockResolvedValueOnce({ data: { status: "sem_fornecedor", cotacao_numero: null, enviado: false }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Salvar resposta" }));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith(expect.stringMatching(/quando a ligação com o Gifts for ativada/)));
    expect(m.rpc).toHaveBeenLastCalledWith("responder_pedido_de_cotacao", {
      p_pedido_id: "p1", p_resposta: { resultado: "sem_fornecedor", motivo: "ninguém faz" },
    });
  });

  it("a foto é pedida no clique, só com o código do pedido, e a recusa vira frase", async () => {
    m.lista.mockResolvedValue({ data: [PEDIDO], error: null });
    m.invoke.mockResolvedValueOnce({ data: { url: "https://x.supabase.co/foto.jpg" }, error: null });
    montar();
    fireEvent.click(await screen.findByRole("button", { name: "Ver foto" }));
    expect(await screen.findByAltText("Foto enviada pelo vendedor: Caixa de madeira")).toHaveAttribute("src", "https://x.supabase.co/foto.jpg");
    expect(m.invoke).toHaveBeenCalledWith("cotacao-foto", { body: { pedido_id: "p1" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    m.invoke.mockResolvedValueOnce({ data: null, error: { context: Response.json({ error: "A foto não está mais no orçamento." }) } });
    fireEvent.click(await screen.findByRole("button", { name: "Ver foto" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith("A foto não está mais no orçamento."));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pedido sem foto não oferece o botão", async () => {
    m.lista.mockResolvedValue({ data: [{ ...PEDIDO, foto_ref: null }], error: null });
    montar();
    await screen.findByText("Caixa de madeira");
    expect(screen.queryByRole("button", { name: "Ver foto" })).toBeNull();
  });
});
