/**
 * `solicitacoes.origem_sistema`, `produto_sku`, `champions_pedido_id`,
 * `champions_item_id` e `external_ref` sao gravadas pela edge receive-os-sync e
 * nao tinham nenhuma referencia em `src/`. Aqui provamos que o cartao diz de onde
 * a demanda veio e com que referencia.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SolicitacaoCard } from "@/components/compras/SolicitacaoCard";
vi.mock("@/components/compras/SolicitacaoAnexos", () => ({ SolicitacaoAnexos: () => null }));
import type { Solicitacao } from "@/types/legacyTypes";
import { referenciasDaOrigem } from "@/pages/solicitacoes/origemDaSolicitacao";

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

const ID = "11111111-1111-4111-8111-111111111111";

const card = (extra: Partial<Solicitacao>) =>
  ({
    id: ID,
    itemNumber: "SOL-000001",
    empresa: "Acme",
    produto: "Caneca",
    quantidade: 10,
    quantidadeReal: 10,
    tipo: "PE_LISO",
    status: "AGUARDANDO_COTACAO",
    vendedor: "Compras",
    prazoEntrega: new Date(Date.now() + 10 * 86400000).toISOString(),
    createdAt: new Date().toISOString(),
    ...extra,
  }) as unknown as Solicitacao;

const montar = (extra: Partial<Solicitacao>) =>
  render(
    <MemoryRouter>
      <SolicitacaoCard solicitacao={card(extra)} />
    </MemoryRouter>,
  );

describe("SolicitacaoCard - origem da demanda", () => {
  it("solicitacao digitada aqui aparece como Manual", () => {
    montar({ origemSistema: null });
    expect(screen.getByTestId(`solicitacao-origem-${ID}`)).toHaveTextContent("Manual");
    expect(screen.queryByTestId(`solicitacao-referencias-${ID}`)).toBeNull();
  });

  it("pedido vindo do Champions mostra a origem, o SKU e os ids de rastreio", () => {
    const linha = {
      origem_sistema: "promo_champions",
      produto_sku: "GIFT-123",
      champions_pedido_id: "ped-9",
      champions_item_id: "item-7",
      external_ref: "item-7",
    };
    montar({
      origemSistema: linha.origem_sistema,
      produtoSku: linha.produto_sku,
      referenciasExternas: referenciasDaOrigem(linha),
    });

    expect(screen.getByTestId(`solicitacao-origem-${ID}`)).toHaveTextContent("Promo Champions");
    const refs = screen.getByTestId(`solicitacao-referencias-${ID}`);
    expect(refs).toHaveTextContent("SKU no Promo Gifts: GIFT-123");
    expect(refs).toHaveTextContent("Pedido no Champions: ped-9");
    expect(refs).toHaveTextContent("Item no Champions: item-7");
    // external_ref repete o item do Champions: nao aparece duas vezes.
    expect(refs).not.toHaveTextContent("Referência na origem");
  });

  it("O.S. do Promo Design mostra a origem e a referencia da O.S.", () => {
    montar({
      origemSistema: "promo_design",
      referenciasExternas: referenciasDaOrigem({ origem_sistema: "promo_design", external_ref: "os-55" }),
    });
    expect(screen.getByTestId(`solicitacao-origem-${ID}`)).toHaveTextContent("Promo Design");
    expect(screen.getByTestId(`solicitacao-referencias-${ID}`)).toHaveTextContent("Referência na origem: os-55");
  });

  it("origem nova sem rotulo aparece crua em vez de sumir", () => {
    montar({ origemSistema: "promo_zapp" });
    expect(screen.getByTestId(`solicitacao-origem-${ID}`)).toHaveTextContent("promo_zapp");
  });
});
