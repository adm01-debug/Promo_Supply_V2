import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({
  pedido: { data: null as unknown, error: null as { message: string } | null },
  insert: { data: null as unknown, error: null as { message: string } | null },
  lista: { data: [] as unknown[], error: null as { message: string } | null },
  inserido: null as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === "pedidos") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => estado.pedido }) }),
        };
      }
      return {
        insert: (linha: Record<string, unknown>) => {
          estado.inserido = linha;
          return { select: () => ({ single: async () => estado.insert }) };
        },
        select: () => ({
          eq: () => ({ order: () => ({ limit: async () => estado.lista }) }),
        }),
      };
    },
  },
}));

import {
  CHECKLIST_VAZIO,
  listarChecklists,
  registrarChecklist,
  validarChecklist,
} from "../recebimentoChecklist";
import { ReceivingChecklistCard } from "../ReceivingChecklistCard";

beforeEach(() => {
  estado.pedido = { data: { fornecedor_id: "f-1", tenant_id: "t-1" }, error: null };
  estado.insert = { data: { overall_score: "4.25" }, error: null };
  estado.lista = { data: [], error: null };
  estado.inserido = null;
});

describe("validarChecklist", () => {
  it("ignora o rascunho desligado", () => {
    expect(validarChecklist({ ...CHECKLIST_VAZIO, rejected: true })).toBeNull();
  });

  it("exige motivo quando rejeitado", () => {
    const draft = { ...CHECKLIST_VAZIO, enabled: true, rejected: true, rejection_reason: "  " };
    expect(validarChecklist(draft)).toMatch(/motivo/i);
    expect(validarChecklist({ ...draft, rejection_reason: "caixas molhadas" })).toBeNull();
  });

  it("recusa nota fora de 1 a 5", () => {
    expect(validarChecklist({ ...CHECKLIST_VAZIO, enabled: true, packaging_score: 0 })).toMatch(/Embalagem/);
    expect(validarChecklist({ ...CHECKLIST_VAZIO, enabled: true, quantity_score: 6 })).toMatch(/Quantidade/);
  });
});

describe("registrarChecklist", () => {
  it("grava com tenant/fornecedor do pedido e devolve a nota calculada pelo banco", async () => {
    const draft = {
      ...CHECKLIST_VAZIO,
      enabled: true,
      packaging_score: 3,
      defects_found: " arranhoes ",
    };
    const r = await registrarChecklist("p-1", draft, "u-1");

    expect(r).toEqual({ ok: true, overall: 4.25, rejected: false });
    expect(estado.inserido).toMatchObject({
      pedido_id: "p-1",
      fornecedor_id: "f-1",
      tenant_id: "t-1",
      inspector_id: "u-1",
      packaging_score: 3,
      defects_found: "arranhoes",
      status: "approved",
      rejection_reason: null,
    });
    expect(estado.inserido).not.toHaveProperty("overall_score");
  });

  it("grava status rejected com o motivo", async () => {
    const draft = { ...CHECKLIST_VAZIO, enabled: true, rejected: true, rejection_reason: " lote errado " };
    const r = await registrarChecklist("p-1", draft, null);

    expect(r).toMatchObject({ ok: true, rejected: true });
    expect(estado.inserido).toMatchObject({ status: "rejected", rejection_reason: "lote errado", inspector_id: null });
  });

  it("nao grava quando o pedido nao tem tenant", async () => {
    estado.pedido = { data: { fornecedor_id: "f-1", tenant_id: null }, error: null };
    const r = await registrarChecklist("p-1", { ...CHECKLIST_VAZIO, enabled: true }, "u-1");

    expect(r.ok).toBe(false);
    expect(estado.inserido).toBeNull();
  });

  it("devolve o erro do insert (RLS) sem lancar", async () => {
    estado.insert = { data: null, error: { message: "new row violates row-level security policy" } };
    const r = await registrarChecklist("p-1", { ...CHECKLIST_VAZIO, enabled: true }, "u-1");

    expect(r).toEqual({ ok: false, error: "new row violates row-level security policy" });
  });
});

describe("listarChecklists", () => {
  it("converte overall_score numerico", async () => {
    estado.lista = {
      data: [{ id: "c-1", inspection_date: "2026-12-01T10:00:00Z", overall_score: "3.5", status: "approved", defects_found: null, rejection_reason: null }],
      error: null,
    };
    const r = await listarChecklists("p-1");

    expect(r.error).toBeNull();
    expect(r.data[0].overall_score).toBe(3.5);
  });
});

describe("ReceivingChecklistCard", () => {
  const renderizar = (draft = CHECKLIST_VAZIO, isOnline = true, onChange = vi.fn()) => {
    render(<ReceivingChecklistCard pedidoId="p-1" draft={draft} onChange={onChange} isOnline={isOnline} />);
    return onChange;
  };

  it("mostra o estado vazio do historico", async () => {
    renderizar();
    expect(await screen.findByText("Nenhuma conferência de qualidade registrada.")).toBeInTheDocument();
  });

  it("mostra a nota geral gravada pelo gatilho e o motivo da rejeicao", async () => {
    estado.lista = {
      data: [
        { id: "c-1", inspection_date: "2026-12-01T10:00:00Z", overall_score: 3.5, status: "rejected", defects_found: "amassado", rejection_reason: "embalagem aberta" },
      ],
      error: null,
    };
    renderizar();

    expect(await screen.findByText(/Nota 3,5\/5/)).toBeInTheDocument();
    expect(screen.getByText("Rejeitado")).toBeInTheDocument();
    expect(screen.getByText(/embalagem aberta/)).toBeInTheDocument();
  });

  it("mostra o erro de leitura do historico", async () => {
    estado.lista = { data: [], error: { message: "permission denied" } };
    renderizar();
    expect(await screen.findByText(/permission denied/)).toBeInTheDocument();
  });

  it("marcar a conferencia e escolher nota dispara onChange", async () => {
    const onChange = renderizar();
    fireEvent.click(screen.getByLabelText(/Registrar conferência de qualidade/));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
    await waitFor(() => expect(screen.getByText("Nenhuma conferência de qualidade registrada.")).toBeInTheDocument());
  });

  it("com o rascunho ligado, a nota clicada vai para o criterio certo", async () => {
    const onChange = renderizar({ ...CHECKLIST_VAZIO, enabled: true });
    fireEvent.click(screen.getByRole("button", { name: "Embalagem: nota 2" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ packaging_score: 2, quantity_score: 5 }));
    await waitFor(() => expect(screen.getByText("Nenhuma conferência de qualidade registrada.")).toBeInTheDocument());
  });

  it("offline avisa que precisa de conexao e nao oferece o formulario", () => {
    renderizar(CHECKLIST_VAZIO, false);
    expect(screen.getByText(/só pode ser registrada com conexão/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Registrar conferência de qualidade/)).toBeNull();
  });
});
