import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EnhancedPedidoTimeline, type TimelineStep } from "@/components/compras/EnhancedPedidoTimeline";

/**
 * Os dois blocos de "Documentos" da timeline eram botoes sem acao (`<Button>` sem handler nem
 * `asChild`). Agora cada documento e um link de verdade para o arquivo no Storage.
 */

const etapas: TimelineStep[] = [
  { id: "pendente", nome: "Pedido emitido", status: "concluido", data: "10/12/2026" },
  {
    id: "enviado",
    nome: "Comprovante enviado",
    status: "atual",
    data: "18/12/2026",
    documentos: [{ nome: "Comprovante parcela 1/2", url: "https://assinada/parcela-1.pdf" }],
  },
];

describe("EnhancedPedidoTimeline — documentos", () => {
  it("abre o arquivo real do documento no bloco expandido", () => {
    render(<EnhancedPedidoTimeline etapas={etapas} pedidoNumero="OC-1" orientacao="vertical" />);
    fireEvent.click(screen.getByRole("button", { name: /Comprovante enviado/i }));
    const link = screen.getByRole("link", { name: /Comprovante parcela 1\/2/i });
    expect(link).toHaveAttribute("href", "https://assinada/parcela-1.pdf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});