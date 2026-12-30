import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SituacaoDaCompra } from "../SituacaoDaCompra";

const { rpc, toast } = vi.hoisted(() => ({
  rpc: vi.fn(),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/lib/feedbackToast", () => ({ toast }));

const BASE = {
  quantidade_total: 100, quantidade_aprovada: 90, triagens: 1, saldo_retido_por: "peca_reprovada", encerrada_em: null,
  encerramento_motivo: null, quantidade_final: null, valor_devido: null, pode_encerrar: true, ha_pecas_nao_aprovadas: true,
};

function montar(situacao: unknown, pedido: Record<string, unknown> = {}) {
  rpc.mockImplementation((fn: string) =>
    Promise.resolve(fn === "situacao_da_compra" ? { data: situacao, error: null } : { data: null, error: { message: "nao simulado" } }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SituacaoDaCompra pedido={{ id: "p1", ...pedido }} />
    </QueryClientProvider>,
  );
}

describe("SituacaoDaCompra", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mostra a contagem e por que o saldo está retido", async () => {
    montar(BASE);
    expect(await screen.findByText("90 de 100")).toBeInTheDocument();
    expect(screen.getByText(/Saldo do fabricante retido: há peça reprovada/)).toBeInTheDocument();
  });

  it("o cartão da triagem segue a conta do banco, e não só o último aviso", async () => {
    // Reposição de 10 peças, toda aprovada: o último aviso é "total", mas ainda faltam peças.
    montar({ ...BASE, saldo_retido_por: "quantidade_menor" }, {
      triagem_ok_em: "2027-01-10T12:00:00Z", triagem_resumo: { liberacao: "total", quantidade_aprovada: 10, quantidade_recebida: 10 },
    });
    expect(await screen.findByText("SALDO RETIDO")).toBeInTheDocument();
    expect(screen.queryByText("LIBERADO")).not.toBeInTheDocument();
  });

  it("encerra só com o motivo; quantidade e valor não saem da tela", async () => {
    montar(BASE);
    fireEvent.click(await screen.findByTestId("compra-encerrar"));
    expect(screen.getByText("Encerrar a ordem com 90 de 100 peças?")).toBeInTheDocument();
    expect(screen.getByTestId("compra-encerrar-confirmar")).toBeDisabled();
    fireEvent.change(screen.getByTestId("compra-encerrar-motivo"), { target: { value: "  Sem estoque para repor " } });
    rpc.mockResolvedValueOnce({ data: { quantidade_total: 100, quantidade_final: 90, valor_a_recuperar: 100 }, error: null });
    fireEvent.click(screen.getByTestId("compra-encerrar-confirmar"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Ordem encerrada com 90 de 100 peças."));
    expect(rpc).toHaveBeenCalledWith("encerrar_compra", { p_pedido_id: "p1", p_motivo: "Sem estoque para repor" });
    expect(toast.warning).toHaveBeenCalled();
  });

  it("recusa do banco aparece como frase e a janela continua aberta", async () => {
    montar(BASE);
    fireEvent.click(await screen.findByTestId("compra-encerrar"));
    fireEvent.change(screen.getByTestId("compra-encerrar-motivo"), { target: { value: "Sem estoque" } });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "ocorrencia_aberta: encerre antes as ocorrências abertas da ordem OC-1." } });
    fireEvent.click(screen.getByTestId("compra-encerrar-confirmar"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Não foi possível encerrar a ordem: encerre antes as ocorrências abertas da ordem OC-1."));
    expect(screen.getByTestId("compra-encerrar-motivo")).toHaveValue("Sem estoque");
  });

  it("ordem encerrada mostra com quanto fechou e não oferece encerrar", async () => {
    montar({ ...BASE, saldo_retido_por: null, pode_encerrar: false, encerrada_em: "2027-01-12T12:00:00Z", quantidade_final: 90, valor_devido: 900, encerramento_motivo: "Sem estoque" });
    expect(await screen.findByText(/com 90 peças.*900,00.*Motivo: Sem estoque/)).toBeInTheDocument();
    expect(screen.queryByTestId("compra-encerrar")).not.toBeInTheDocument();
  });

  it("quem não é de Compras nem do Financeiro não vê a conta", async () => {
    montar(null);
    expect(await screen.findByText("Disponível para Compras e Financeiro.")).toBeInTheDocument();
  });

  it('mostra as peças aceitas que o Estoque ainda não aprovou', async () => {
    montar({ ...BASE, saldo_retido_por: "aguarda_estoque_aprovar", aguarda_aprovacao_de: 10 });
    expect(await screen.findByText(/Falta o Estoque aprovar as 10 peças que Compras aceitou/)).toBeInTheDocument();
  });
});
