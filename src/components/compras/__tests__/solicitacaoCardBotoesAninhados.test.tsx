import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SolicitacaoCard } from "@/components/compras/SolicitacaoCard";
import type { Solicitacao } from "@/types/legacyTypes";

// O cartao vive dentro de um Card que, nas versoes anteriores, era clicavel
// (onClick). O Radix monta Checkbox/PopoverTrigger como <button>; um <button>
// dentro de outro e HTML invalido -- o navegador desaninha o interno e o clique
// passa a acertar outro controle. B5-952.
vi.mock("@/components/compras/SolicitacaoAnexos", () => ({ SolicitacaoAnexos: () => null }));
vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

const base = {
  id: "SOL-1",
  empresa: "Empresa Alfa",
  tipo: "COMPRA",
  produto: "Caneca",
  quantidade: 10,
  quantidadeReal: 10,
  valorTotal: 100,
  vendedor: "Ana",
  prazoEntrega: new Date(Date.now() + 10 * 86400000).toISOString(),
} as unknown as Solicitacao;

const renderCard = (status: string) =>
  render(
    <MemoryRouter>
      <SolicitacaoCard
        solicitacao={{ ...base, status } as Solicitacao}
        selectable
        selected={false}
        onSelectChange={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />
    </MemoryRouter>,
  );

describe("SolicitacaoCard - botoes nao aninhados", () => {
  for (const status of ["AGUARDANDO_COTACAO", "EM_COTACAO", "ENTREGUE", "FORNECEDOR_SELECIONADO"]) {
    it(`nao põe <button> dentro de <button> em ${status}`, () => {
      const { container } = renderCard(status);

      const aninhados = container.querySelectorAll("button button");
      expect(aninhados).toHaveLength(0);
    });
  }
});
