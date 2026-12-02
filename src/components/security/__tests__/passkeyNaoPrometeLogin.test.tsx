import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// O login por passkey NAO funciona: a verificacao de assinatura no servidor nao
// existe. O que protege o usuario hoje e visivel na tela: a descricao do cartao
// manda usar e-mail/senha e o botao de registrar esta desabilitado. Se alguem
// habilitar o botao antes de a verificacao entrar, o usuario cadastra uma chave
// que nunca vai deixa-lo entrar.
//
// HONESTIDADE SOBRE ESTE GUARD: ele NAO reprova contra o codigo anterior a PR
// #662 -- a descricao e o `disabled` ja estavam la (base d391dd76). Medido ao
// escrever: a PR #662 mudou apenas um <li> DENTRO do dialogo de registro, e esse
// dialogo e inalcancavel justamente porque o gatilho esta desabilitado. Ou seja,
// aquela parte da #662 nao mudou nada que o usuario veja. Este guard existe para
// a regressao futura, nao como prova de um fix passado.

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq", "in", "delete", "insert", "is"]) q[m] = () => q;
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
      return q;
    },
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
    auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: null })) },
  },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "u1", email: "a@b.c" }, profile: null, organizationId: "org-1", tenantId: "org-1", loading: false }),
}));

// Em jsdom o WebAuthn nao existe e o componente cai no cartao "nao suportado":
// sem este mock nenhuma assercao olharia a tela de verdade.
vi.mock("@/hooks/useWebAuthn", () => ({
  useWebAuthn: () => ({
    isLoading: false,
    isSupported: true,
    isPlatformAuthenticatorAvailable: async () => false,
    credentials: [],
    fetchCredentials: vi.fn(),
    registerPasskey: vi.fn(),
    deleteCredential: vi.fn(),
  }),
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { PasskeyManager } from "@/components/security/PasskeyManager";

describe("PasskeyManager - o que o usuario ve nao promete login sem senha", () => {
  it("manda usar e-mail/senha e diz que a verificacao no servidor esta pendente", () => {
    render(<PasskeyManager />);

    const descricao = screen.getByText(/Gerenciamento de credenciais/i);
    expect(descricao.textContent).toMatch(/pendente/i);
    expect(descricao.textContent).toMatch(/e-mail\/senha/i);
  });

  it("mantem o registro de passkey desabilitado enquanto o login nao funciona", () => {
    render(<PasskeyManager />);

    expect(screen.getByRole("button", { name: /Adicionar Passkey/i })).toBeDisabled();
  });

  it("nao afirma em nenhum lugar visivel que o usuario podera entrar sem senha", () => {
    render(<PasskeyManager />);

    expect(screen.queryByText(/poder[aá] fazer login sem senha/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/login sem senha usando esta passkey/i)).not.toBeInTheDocument();
  });
});
