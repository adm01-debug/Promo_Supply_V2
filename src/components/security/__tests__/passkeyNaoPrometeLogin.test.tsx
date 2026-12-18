import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// O login por passkey funciona: a PR #1063 implementou a verificacao de
// assinatura COSE em webauthn-authenticate/index.ts e reativou o botao de
// login. Este guard (criado quando o servidor ainda recusava e o cartao
// avisava "pendente") agora prova o oposto: a tela nao deve mais anunciar
// que o login esta pendente nem travar o cadastro de passkey.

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

describe("PasskeyManager - login por passkey esta ativo (PR #1063)", () => {
  it("nao diz mais que a verificacao no servidor esta pendente", () => {
    render(<PasskeyManager />);

    const descricao = screen.getByText(/Gerenciamento de credenciais/i);
    expect(descricao.textContent).not.toMatch(/pendente/i);
  });

  it("libera o registro de passkey, ja que o login funciona", () => {
    render(<PasskeyManager />);

    expect(screen.getByRole("button", { name: /Adicionar Passkey/i })).not.toBeDisabled();
  });

  it("nao afirma em nenhum lugar visivel que o usuario podera entrar sem senha", () => {
    render(<PasskeyManager />);

    expect(screen.queryByText(/poder[aá] fazer login sem senha/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/login sem senha usando esta passkey/i)).not.toBeInTheDocument();
  });
});
