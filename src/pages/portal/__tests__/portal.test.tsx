import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const cenario = vi.hoisted(() => ({
  user: null as null | { id: string; email: string; role: string },
  rpc: vi.fn(),
  invoke: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  sucesso: vi.fn(),
  falha: vi.fn(),
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: { success: cenario.sucesso, error: cenario.falha } }));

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

// O Checkbox do Radix mede o controle com ResizeObserver; o jsdom do repo nao traz a API.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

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
  cenario.sucesso.mockReset();
  cenario.falha.mockReset();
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

const ABERTO = {
  id: "c1",
  status: "viewed",
  convidado_em: "2027-01-05T10:00:00Z",
  empresa: "Promo Brindes",
  fornecedor: "ACME",
  evento: {
    numero: "SRC-000001",
    titulo: "Canetas",
    descricao: null,
    tipo: "rfq",
    status: "published",
    moeda: "BRL",
    inicia_em: null,
    encerra_em: "2999-02-01T10:00:00Z",
  },
  lotes: [
    { id: "l1", ordem: 1, codigo: null, nome: "Caneta azul", descricao: null, quantidade: 100, unidade: "UN", especificacoes: null },
    { id: "l2", ordem: 2, codigo: null, nome: "Estojo", descricao: null, quantidade: 3, unidade: "UN", especificacoes: null },
  ],
  perguntas: [
    { id: "q1", ordem: 1, tipo: "text", pergunta: "Como embala?", ajuda: null, obrigatoria: true, opcoes: null },
    { id: "q2", ordem: 2, tipo: "number", pergunta: "Capacidade mensal?", ajuda: null, obrigatoria: false, opcoes: null },
    { id: "q3", ordem: 3, tipo: "single_choice", pergunta: "Tem estoque?", ajuda: null, obrigatoria: true, opcoes: ["sim", "nao"] },
    { id: "q4", ordem: 4, tipo: "multi_choice", pergunta: "Cores?", ajuda: null, obrigatoria: false, opcoes: ["azul", "preto"] },
    { id: "q5", ordem: 5, tipo: "file", pergunta: "Catálogo", ajuda: null, obrigatoria: true, opcoes: null },
  ],
  proposta: null,
};

/** `portal_convite` devolve o convite; depois de gravar, devolve `depois`. */
function simularPortal(antes: unknown, depois: unknown, resposta: { data: unknown; error: unknown }) {
  let atual = antes;
  cenario.rpc.mockImplementation(async (fn: string) => {
    if (fn === "portal_convite") return { data: atual, error: null };
    if (!resposta.error) atual = depois;
    return resposta;
  });
}

const chamadas = (fn: string) => cenario.rpc.mock.calls.filter((c) => c[0] === fn);
const digitar = (alvo: HTMLElement, value: string) => fireEvent.change(alvo, { target: { value } });
const revisar = () => fireEvent.click(screen.getByRole("button", { name: /revisar e enviar/i }));

function preencherProposta() {
  const caneta = within(screen.getByRole("group", { name: /Caneta azul/ }));
  digitar(caneta.getByLabelText("Preço unitário"), "2,50");
  digitar(caneta.getByLabelText(/Prazo de entrega/), "10");
  digitar(caneta.getByLabelText(/Validade/), "30");
  const estojo = within(screen.getByRole("group", { name: /Estojo/ }));
  digitar(estojo.getByLabelText("Preço unitário"), "1.200,00");
  digitar(estojo.getByLabelText(/Prazo de entrega/), "15");
}

describe("/portal/convites/:id — resposta do fornecedor", () => {
  beforeEach(() => {
    cenario.user = FORNECEDOR;
  });

  // `Input` tem borda branca fixa (`border-white/10`), invisivel no tema claro: o portal troca pelo token.
  it("os campos do portal têm borda visível no tema claro", async () => {
    simularPortal(ABERTO, ABERTO, { data: null, error: null });
    abrir("/portal/convites/c1");
    const grupo = await screen.findByRole("group", { name: /Caneta azul/ });
    expect(grupo.closest("main")?.className).toContain("[&_input]:border-input");
    cleanup();
    cenario.user = null;
    abrir(`/portal/entrar#convite=${TOKEN}`);
    expect(screen.getByLabelText(/^Senha/).closest(".max-w-md")?.className).toContain("[&_input]:border-input");
  });

  it("aponta o que falta e não envia", async () => {
    simularPortal(ABERTO, ABERTO, { data: null, error: null });
    abrir("/portal/convites/c1");
    await screen.findByRole("group", { name: /Caneta azul/ });
    revisar();
    expect(screen.getByRole("alert").textContent).toContain('preço unitário de "Caneta azul"');
    preencherProposta();
    revisar();
    expect(screen.getByRole("alert").textContent).toContain("Como embala?");
    digitar(screen.getByLabelText(/Como embala/), "Em caixa");
    fireEvent.click(screen.getByLabelText("sim"));
    digitar(screen.getByLabelText(/Capacidade mensal/), "muitas");
    revisar();
    expect(screen.getByRole("alert").textContent).toContain("Informe um número");
    digitar(screen.getByLabelText(/Capacidade mensal/), "");
    revisar();
    expect(screen.getByRole("alert").textContent).toContain("Marque a confirmação");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(chamadas("portal_enviar_proposta")).toHaveLength(0);
  });

  it("confirma, envia preço, prazo, validade e respostas, e mostra a proposta gravada", async () => {
    const enviado = {
      ...ABERTO,
      status: "submitted",
      proposta: {
        enviada_em: "2027-01-06T10:00:00Z",
        total: 3850,
        itens: [
          { lot_id: "l1", preco_unitario: 2.5, preco_total: 250, prazo_dias: 10, validade_dias: 30, marca: null, modelo: null },
        ],
      },
    };
    simularPortal(ABERTO, enviado, { data: { total: 3850 }, error: null });
    abrir("/portal/convites/c1");
    await screen.findByRole("group", { name: /Caneta azul/ });
    preencherProposta();
    expect(screen.getByText(/não recebe arquivos/)).toBeTruthy();
    digitar(screen.getByLabelText(/Como embala/), "Em caixa");
    digitar(screen.getByLabelText(/Capacidade mensal/), "5.000");
    fireEvent.click(screen.getByLabelText("sim"));
    fireEvent.click(screen.getByLabelText("preto"));
    digitar(screen.getByLabelText(/Observações/), "Frete incluso");
    fireEvent.click(screen.getByLabelText(/Confirmo que os valores/));
    revisar();

    const dialogo = within(screen.getByRole("dialog"));
    expect(dialogo.getByText(/Total de R\$\s3\.850,00/)).toBeTruthy();
    expect(chamadas("portal_enviar_proposta")).toHaveLength(0);
    fireEvent.click(dialogo.getByRole("button", { name: /confirmar envio/i }));

    expect(await screen.findByText(/Registrada em/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /revisar e enviar/i })).toBeNull();
    expect(chamadas("portal_enviar_proposta")).toEqual([
      [
        "portal_enviar_proposta",
        {
          p_invitation_id: "c1",
          p_itens: [
            { lot_id: "l1", preco_unitario: 2.5, prazo_dias: 10, validade_dias: 30 },
            { lot_id: "l2", preco_unitario: 1200, prazo_dias: 15, validade_dias: null },
          ],
          p_respostas: { q1: "Em caixa", q2: 5000, q3: "sim", q4: ["preto"] },
          p_observacoes: "Frete incluso",
          p_termos: true,
        },
      ],
    ]);
    expect(cenario.sucesso).toHaveBeenCalledWith("Proposta enviada ao comprador.");
  });

  it("processo sem lotes: valor total único; recusa da função aparece e o digitado fica", async () => {
    const semLotes = { ...ABERTO, lotes: [], perguntas: [] };
    simularPortal(semLotes, semLotes, {
      data: null,
      error: { code: "P0001", message: "O prazo para enviar proposta neste processo encerrou." },
    });
    abrir("/portal/convites/c1");
    digitar(await screen.findByLabelText("Valor total da proposta"), "1234,56");
    fireEvent.click(screen.getByLabelText(/Confirmo que os valores/));
    revisar();
    fireEvent.click(screen.getByRole("button", { name: /confirmar envio/i }));

    await waitFor(() =>
      expect(cenario.falha).toHaveBeenCalledWith("O prazo para enviar proposta neste processo encerrou."),
    );
    expect(chamadas("portal_enviar_proposta")[0][1]).toMatchObject({ p_itens: [{ preco_unitario: 1234.56 }] });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((screen.getByLabelText("Valor total da proposta") as HTMLInputElement).value).toBe("1234,56");
    expect(cenario.sucesso).not.toHaveBeenCalled();
  });

  it("total com quantidade fracionada arredonda meio centavo para cima, como no banco", async () => {
    const fracionado = { ...ABERTO, lotes: [{ ...ABERTO.lotes[0], quantidade: 0.3 }], perguntas: [] };
    simularPortal(fracionado, fracionado, { data: null, error: null });
    abrir("/portal/convites/c1");
    const caneta = within(await screen.findByRole("group", { name: /Caneta azul/ }));
    digitar(caneta.getByLabelText("Preço unitário"), "0,35");
    expect(screen.getByText(/^Total: R\$\s0,11$/)).toBeTruthy();
  });

  it("aceita preço grande com duas casas decimais", async () => {
    const semLotes = { ...ABERTO, lotes: [], perguntas: [] };
    simularPortal(semLotes, semLotes, { data: null, error: null });
    abrir("/portal/convites/c1");
    digitar(await screen.findByLabelText("Valor total da proposta"), "142450930,14");
    fireEvent.click(screen.getByLabelText(/Confirmo que os valores/));
    revisar();
    expect(within(screen.getByRole("dialog")).getByText(/R\$\s142\.450\.930,14/)).toBeTruthy();
  });

  it("erro que não é recusa da função não é mostrado cru", async () => {
    const semLotes = { ...ABERTO, lotes: [], perguntas: [] };
    simularPortal(semLotes, semLotes, { data: null, error: { code: "42501", message: "permission denied for x" } });
    abrir("/portal/convites/c1");
    digitar(await screen.findByLabelText("Valor total da proposta"), "10");
    fireEvent.click(screen.getByLabelText(/Confirmo que os valores/));
    revisar();
    fireEvent.click(screen.getByRole("button", { name: /confirmar envio/i }));
    await waitFor(() => expect(cenario.falha).toHaveBeenCalled());
    expect(cenario.falha.mock.calls[0][0]).not.toContain("permission");
  });

  it("recusa o convite com motivo, depois de confirmar", async () => {
    simularPortal(ABERTO, { ...ABERTO, status: "declined" }, { data: { status: "declined" }, error: null });
    abrir("/portal/convites/c1");
    fireEvent.click(await screen.findByRole("button", { name: /recusar convite/i }));
    expect(chamadas("portal_recusar")).toHaveLength(0);
    digitar(screen.getByLabelText(/Motivo/), "Sem estoque");
    fireEvent.click(screen.getByRole("button", { name: /confirmar recusa/i }));
    expect(await screen.findByText(/Você recusou este convite/)).toBeTruthy();
    expect(chamadas("portal_recusar")).toEqual([["portal_recusar", { p_invitation_id: "c1", p_motivo: "Sem estoque" }]]);
    expect(screen.queryByRole("button", { name: /revisar e enviar/i })).toBeNull();
  });

  it("prazo vencido: sem formulário", async () => {
    cenario.rpc.mockResolvedValue({
      data: { ...ABERTO, evento: { ...ABERTO.evento, encerra_em: "2000-01-01T10:00:00Z" } },
      error: null,
    });
    abrir("/portal/convites/c1");
    expect(await screen.findByText(/não está mais recebendo propostas/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /revisar e enviar/i })).toBeNull();
  });
});
