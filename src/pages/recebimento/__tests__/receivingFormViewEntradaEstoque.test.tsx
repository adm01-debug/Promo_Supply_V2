import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ReceivingFormView } from "../ReceivingFormView";
import type { PendingOrder } from "../recebimentoHelpers";
import { CHECKLIST_VAZIO } from "../recebimentoChecklist";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({}) }) } }));

vi.mock("../ReceivingChecklistCard", () => ({
  ReceivingChecklistCard: () => <div data-testid="checklist" />,
}));

const pedido: PendingOrder = {
  id: "ped-1",
  numero: "OC-100",
  fornecedor_nome: "Fornecedor",
  data_previsao: null,
  valor_total: 100,
  status: "enviado",
  itens: [
    { id: "i1", descricao: "Caneca", quantidade: 5, quantidade_recebida: null, unidade: "un", valor_unitario: 10, produto_id: null },
  ],
};

function renderizar(overrides: Partial<React.ComponentProps<typeof ReceivingFormView>> = {}) {
  return render(
    <ReceivingFormView
      order={pedido}
      receivedQty={{ i1: 5 }}
      itemNotes={{}}
      generalNote=""
      saving={false}
      isOnline
      onBack={vi.fn()}
      onSetReceivedQty={vi.fn()}
      onSetItemNotes={vi.fn()}
      onSetGeneralNote={vi.fn()}
      onSave={vi.fn()}
      totalOrdered={5}
      totalReceived={5}
      progress={100}
      isComplete
      generateComplementary={false}
      onSetGenerateComplementary={vi.fn()}
      checklist={CHECKLIST_VAZIO}
      onSetChecklist={vi.fn()}
      locaisEstoque={["CD-Avare", "CD-Principal"]}
      produtos={[{ id: "p1", codigo: "C-1", nome: "Caneca branca" }]}
      lancarEstoque={false}
      onSetLancarEstoque={vi.fn()}
      localizacaoEstoque=""
      onSetLocalizacaoEstoque={vi.fn()}
      produtoPorItem={{}}
      onSetProdutoDoItem={vi.fn()}
      {...overrides}
    />,
  );
}

describe("ReceivingFormView — entrada no estoque", () => {
  it("mostra o painel desligado por padrao, com a explicacao do efeito", () => {
    renderizar();
    expect(screen.getByLabelText(/Somar as quantidades recebidas no estoque/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Centro de distribuição/i)).not.toBeInTheDocument();
  });

  it("ao ligar, pede o CD e o produto do item que ainda nao tem vinculo", () => {
    renderizar({ lancarEstoque: true });
    expect(screen.getByLabelText(/Centro de distribuição/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Produto do estoque para/i)).toBeInTheDocument();
  });

  it("avisa que nada sera lancado quando nao existe CD com estoque", () => {
    renderizar({ lancarEstoque: true, locaisEstoque: [] });
    expect(screen.getByText(/Nenhum CD com estoque cadastrado/i)).toBeInTheDocument();
  });

  it("nao pede produto para item que ja tem vinculo no pedido", () => {
    renderizar({
      lancarEstoque: true,
      order: { ...pedido, itens: [{ ...pedido.itens[0], produto_id: "p1" }] },
    });
    expect(screen.queryByLabelText(/Produto do estoque para/i)).not.toBeInTheDocument();
  });

  it("entrega a escolha do CD para quem controla o salvar", () => {
    const onSetLocalizacaoEstoque = vi.fn();
    renderizar({ lancarEstoque: true, onSetLocalizacaoEstoque });
    fireEvent.change(screen.getByLabelText(/Centro de distribuição/i), { target: { value: "CD-Principal" } });
    expect(onSetLocalizacaoEstoque).toHaveBeenCalledWith("CD-Principal");
  });
});