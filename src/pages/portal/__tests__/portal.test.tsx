import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const cenario = vi.hoisted(() => ({
  user: null as null | { id: string; email: string; role: string },
  rpc: vi.fn(),
  invoke: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    user: cenario.user,
    loading: false,
    mfaPendente: false,
    signIn: cenario.signIn,
    signOut: cenario.signOut,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: cenario.rpc, functions: { invoke: cenario.invoke } },
}));

import PortalEntrar from "../PortalEntrar";
import PortalShell from "../PortalShell";
import PortalConvites from "../PortalConvites";
import PortalConvite from "../PortalConvite";

const FORNECEDOR = { id: "f1", email: "vendas@forn.com", role: "supplier" };

const Onde = () => {
  const l = useLocation();
  return <div data-testid="onde">{l.pathname + l.hash}</div>;
};

function abrir(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/portal/entrar" element={<><PortalEntrar /><Onde /></>} />
          <Route element={<PortalShell />}>
            <Route path="/portal" element={<PortalConvites />} />
            <Route path="/portal/convites/:id" element={<PortalConvite />} />
          </Route>
          <Route path="/auth" element={<div>tela de login</div>} />
          <Route path="/compras" element={<div>painel da empresa</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const TOKEN = "t".repeat(43);

function preencherSenha(senha: string, confirmacao = senha) {
  fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: senha } });
  fireEvent.change(screen.getByLabelText(/Repita a senha/), { target: { value: confirmacao } });
  fireEvent.click(screen.getByRole("button", { name: /criar senha e entrar/i }));
}

beforeEach(() => {
  cenario.user = null;
  cenario.rpc.mockReset();
  cenario.invoke.mockReset();
  cenario.signIn.mockReset();
  cenario.signOut.mockReset();
});
afterEach(cleanup);

describe("/portal/entrar", () => {
  it("tira o token do endereço, cria a senha e entra no portal", async () => {
    cenario.invoke.mockResolvedValue({ data: { status: "ok", email: "vendas@forn.com" }, error: null });
    cenario.signIn.mockImplementation(async () => {
      cenario.user = FORNECEDOR;
      return { error: null };
    });
    cenario.rpc.mockResolvedValue({ data: [], error: null });
    abrir(`/portal/entrar#convite=${TOKEN}`);
    expect(screen.getByTestId("onde").textContent).toBe("/portal/entrar");

    preencherSenha("senha-segura-1");

    expect(await screen.findByText("Nenhum convite disponível no momento.")).toBeTruthy();
    expect(cenario.invoke).toHaveBeenCalledWith("portal-fornecedor-convite", {
      body: { acao: "aceitar", token: TOKEN, senha: "senha-segura-1" },
    });
    expect(cenario.signIn).toHaveBeenCalledWith("vendas@forn.com", "senha-segura-1");
  });

  it("não envia senha curta nem confirmação diferente", () => {
    abrir(`/portal/entrar#convite=${TOKEN}`);
    preencherSenha("curta");
    expect(screen.getByText("A senha deve ter de 8 a 72 caracteres.")).toBeTruthy();
    preencherSenha("senha-segura-1", "senha-segura-2");
    expect(screen.getByText("As senhas não coincidem.")).toBeTruthy();
    expect(cenario.invoke).not.toHaveBeenCalled();
  });

  it("mostra a recusa da edge (link vencido ou usado)", async () => {
    cenario.invoke.mockResolvedValue({
      data: null,
      error: {
        name: "FunctionsHttpError",
        context: { json: async () => ({ error: "Link inválido ou expirado. Peça um novo link ao comprador." }) },
      },
    });
    abrir(`/portal/entrar#convite=${TOKEN}`);
    preencherSenha("senha-segura-1");
    expect(await screen.findByText(/Link inválido ou expirado/)).toBeTruthy();
    expect(cenario.signIn).not.toHaveBeenCalled();
  });

  it("conta que já tem senha é mandada para o login, sem trocar a senha", async () => {
    cenario.invoke.mockResolvedValue({ data: { status: "ja_tem_senha", email: "vendas@forn.com" }, error: null });
    abrir(`/portal/entrar#convite=${TOKEN}`);
    preencherSenha("senha-segura-1");
    fireEvent.click(await screen.findByRole("button", { name: "Continuar" }));
    expect(screen.getByText("tela de login")).toBeTruthy();
    expect(cenario.signIn).not.toHaveBeenCalled();
  });

  it("sem token e sem sessão vai para o login", () => {
    abrir("/portal/entrar");
    expect(screen.getByText("tela de login")).toBeTruthy();
  });

  it("usuário interno é avisado e o token não é gasto", () => {
    cenario.user = { id: "u1", email: "compras@empresa.com", role: "authenticated" };
    abrir(`/portal/entrar#convite=${TOKEN}`);
    fireEvent.click(screen.getByRole("button", { name: /sair e continuar/i }));
    expect(cenario.signOut).toHaveBeenCalled();
    expect(cenario.invoke).not.toHaveBeenCalled();
  });
});

describe("/portal", () => {
  it("exige sessão e conta de fornecedor", () => {
    abrir("/portal");
    expect(screen.getByText("tela de login")).toBeTruthy();
    cleanup();
    cenario.user = { id: "u1", email: "compras@empresa.com", role: "authenticated" };
    abrir("/portal");
    expect(screen.getByText("painel da empresa")).toBeTruthy();
    expect(cenario.rpc).not.toHaveBeenCalled();
  });

  it("mostra erro com nova tentativa e depois a lista", async () => {
    cenario.user = FORNECEDOR;
    cenario.rpc.mockResolvedValueOnce({ data: null, error: { message: "falhou" } }).mockResolvedValue({
      data: [
        {
          id: "c1",
          status: "viewed",
          convidado_em: "2027-01-05T10:00:00Z",
          empresa: "Promo Brindes",
          fornecedor: "ACME",
          numero: "SRC-000001",
          titulo: "Canetas",
          tipo: "rfq",
          evento_status: "published",
          encerra_em: "2000-01-01T10:00:00Z",
        },
      ],
      error: null,
    });
    abrir("/portal");
    fireEvent.click(await screen.findByRole("button", { name: /tentar de novo/i }));
    expect(await screen.findByText("Canetas")).toBeTruthy();
    expect(screen.getByText("Prazo encerrado")).toBeTruthy();
    expect(screen.getByRole("link", { name: /ver convite/i }).getAttribute("href")).toBe("/portal/convites/c1");
    expect(cenario.rpc).toHaveBeenCalledWith("portal_convites", undefined);
  });

  it("detalhe: itens, perguntas e a própria proposta", async () => {
    cenario.user = FORNECEDOR;
    cenario.rpc.mockResolvedValue({
      data: {
        id: "c1",
        status: "submitted",
        convidado_em: "2027-01-05T10:00:00Z",
        empresa: "Promo Brindes",
        fornecedor: "ACME",
        evento: {
          numero: "SRC-000001",
          titulo: "Canetas",
          descricao: null,
          tipo: "rfq",
          status: "evaluation",
          moeda: "BRL",
          inicia_em: null,
          encerra_em: "2027-02-01T10:00:00Z",
        },
        lotes: [
          {
            id: "l1",
            ordem: 1,
            codigo: "A1",
            nome: "Caneta azul",
            descricao: null,
            quantidade: 100,
            unidade: "UN",
            especificacoes: "ponta fina",
          },
        ],
        perguntas: [
          { id: "q1", ordem: 1, tipo: "single_choice", pergunta: "Tem estoque?", ajuda: null, obrigatoria: true, opcoes: ["sim", "nao"] },
        ],
        proposta: {
          enviada_em: "2027-01-06T10:00:00Z",
          total: 150,
          itens: [
            { lot_id: "l1", preco_unitario: 1.5, preco_total: 150, prazo_dias: 10, validade_dias: null, marca: null, modelo: null },
          ],
        },
      },
      error: null,
    });
    abrir("/portal/convites/c1");
    expect(await screen.findByText("A1 · Caneta azul")).toBeTruthy();
    expect(screen.getByText("ponta fina")).toBeTruthy();
    expect(screen.getByText("Opções: sim, nao")).toBeTruthy();
    expect(screen.getByText(/R\$\s1,50 por unidade/)).toBeTruthy();
    expect(cenario.rpc).toHaveBeenCalledWith("portal_convite", { p_invitation_id: "c1" });
  });

  it("detalhe: convite de outra conta aparece como não encontrado", async () => {
    cenario.user = FORNECEDOR;
    cenario.rpc.mockResolvedValue({ data: null, error: null });
    abrir("/portal/convites/x");
    await waitFor(() => expect(screen.getByText(/Convite não encontrado/)).toBeTruthy());
  });
});
