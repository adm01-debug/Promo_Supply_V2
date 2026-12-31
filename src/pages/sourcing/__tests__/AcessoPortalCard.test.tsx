import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const cenario = vi.hoisted(() => ({
  compras: true,
  vinculos: [] as Record<string, unknown>[],
  erro: null as null | { message: string },
  colunas: "",
  invoke: vi.fn(),
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ hasRole: () => cenario.compras }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: (colunas: string) => {
        cenario.colunas = colunas;
        return { in: () => Promise.resolve({ data: cenario.erro ? null : cenario.vinculos, error: cenario.erro }) };
      },
    }),
    functions: { invoke: cenario.invoke },
  },
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "@/lib/feedbackToast";
import { AcessoPortalCard, situacaoDoAcesso } from "../AcessoPortalCard";

const convites = [
  { id: "c1", fornecedor_id: "f1", email_contato: "Vendas@Forn.com", fornecedor: { razao_social: "ACME" } },
];

const vinculo = (over: Record<string, unknown> = {}) => ({
  id: "v1",
  fornecedor_id: "f1",
  email: "vendas@forn.com",
  user_id: null,
  ativo: true,
  convite_expira_em: "2999-01-01T00:00:00Z",
  aceito_em: null,
  ...over,
});

function abrir(status = "published", tipo = "rfq") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AcessoPortalCard convites={convites} status={status} tipo={tipo} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cenario.compras = true;
  cenario.vinculos = [];
  cenario.erro = null;
  cenario.invoke.mockReset();
});
afterEach(cleanup);

describe("AcessoPortalCard", () => {
  it("situação de cada vínculo", () => {
    const agora = new Date("2027-01-10T00:00:00Z");
    expect(situacaoDoAcesso(undefined, agora)).toBe("Sem acesso");
    expect(situacaoDoAcesso(vinculo({ ativo: false }) as never, agora)).toBe("Acesso revogado");
    expect(situacaoDoAcesso(vinculo({ aceito_em: "2027-01-01T00:00:00Z" }) as never, agora)).toBe("Acesso ativo");
    expect(situacaoDoAcesso(vinculo() as never, agora)).toMatch(/^Link pendente até/);
    expect(situacaoDoAcesso(vinculo({ convite_expira_em: "2027-01-01T00:00:00Z" }) as never, agora)).toBe("Link vencido");
    expect(situacaoDoAcesso(vinculo({ convite_expira_em: null, user_id: "u" }) as never, agora)).toBe(
      "Acesso pela conta existente",
    );
  });

  it("não lê convite_hash e gera o link com o token no fragmento", async () => {
    cenario.invoke.mockResolvedValue({
      data: { status: "link", email: "vendas@forn.com", token: "abc123", expira_em: "2999-01-01T00:00:00Z" },
      error: null,
    });
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar link de acesso" }));

    const campo = await screen.findByLabelText<HTMLInputElement>("Link de acesso");
    expect(campo.value).toBe(`${window.location.origin}/portal/entrar#convite=abc123`);
    expect(cenario.invoke).toHaveBeenCalledWith("portal-fornecedor-convite", {
      body: { acao: "criar", invitation_id: "c1" },
    });
    expect(cenario.colunas).not.toContain("convite_hash");
    expect(cenario.colunas).not.toContain("*");

    const escrever = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText: escrever } });
    fireEvent.click(screen.getByRole("button", { name: /copiar/i }));
    expect(escrever).toHaveBeenCalledWith(campo.value);
  });

  it("mostra o erro da edge", async () => {
    cenario.invoke.mockResolvedValue({ data: null, error: { message: "e-mail interno" } });
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar link de acesso" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("e-mail interno"));
  });

  it("revoga só depois de confirmar", async () => {
    cenario.vinculos = [vinculo()];
    cenario.invoke.mockResolvedValue({ data: { status: "revogado" }, error: null });
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Revogar" }));
    expect(cenario.invoke).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Revogar acesso" }));
    await vi.waitFor(() =>
      expect(cenario.invoke).toHaveBeenCalledWith("portal-fornecedor-convite", {
        body: { acao: "revogar", vinculo_id: "v1" },
      }),
    );
  });

  it("mostra outro e-mail do mesmo fornecedor que ainda tem acesso", async () => {
    cenario.vinculos = [vinculo({ id: "v2", email: "antigo@forn.com", aceito_em: "2027-01-01T00:00:00Z" })];
    abrir();
    expect(await screen.findByText(/Outro e-mail deste fornecedor: antigo@forn.com \(Acesso ativo\)/)).toBeTruthy();
  });

  it("processo cancelado só revoga; erro de leitura permite tentar de novo", async () => {
    cenario.vinculos = [vinculo()];
    abrir("cancelled");
    expect(await screen.findByRole("button", { name: "Revogar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /gerar/i })).toBeNull();
    cleanup();
    cenario.erro = { message: "sem rede" };
    abrir();
    expect(await screen.findByText("Não foi possível ler os acessos.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /tentar de novo/i })).toBeTruthy();
  });

  it("não aparece em rascunho, leilão ou para quem não é de compras", () => {
    abrir("draft");
    abrir("published", "auction");
    cenario.compras = false;
    abrir();
    expect(screen.queryByText("Acesso ao portal do fornecedor")).toBeNull();
  });
});
