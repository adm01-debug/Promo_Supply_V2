import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// QA J13-24: `sso_configurations` tem UNIQUE (tenant_id, protocol). O upsert da
// tela nao passava `onConflict`, entao mirava a PK (`id`), que nao vai no
// payload: virava INSERT e, da segunda gravacao em diante (switch, blur do IdP,
// dominio), a tela mostraria "Erro ao salvar" para sempre.

const { estado, upserts } = vi.hoisted(() => ({
  estado: { configs: [] as Array<Record<string, unknown>> },
  upserts: [] as Array<{ payload: Record<string, unknown>; opcoes: unknown }>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order"]) q[m] = () => q;
      q.upsert = (payload: Record<string, unknown>, opcoes: unknown) => {
        upserts.push({ payload, opcoes });
        return Promise.resolve({ data: payload, error: null });
      };
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: estado.configs, error: null }).then(resolve);
      return q;
    },
  },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ tenantId: "t-1", isAdmin: true }),
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import SSOConfig from "@/pages/admin/SSOConfig";

const renderizar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SSOConfig />
    </QueryClientProvider>,
  );
};

const linhaSaml = (over: Record<string, unknown> = {}) => ({
  id: "sso-1",
  tenant_id: "t-1",
  protocol: "saml",
  is_active: false,
  email_domains: ["empresa.com"],
  idp_metadata_url: null,
  scim_token_hash: null,
  ...over,
});

describe("SSOConfig / gravacao da configuracao (QA J13-24)", () => {
  beforeEach(() => {
    upserts.length = 0;
    estado.configs = [linhaSaml({ idp_metadata_url: "https://antigo.empresa.com/metadata.xml" })];
  });

  it("grava com onConflict na chave unica (tenant_id, protocol)", async () => {
    renderizar();
    await screen.findByText("SAML 2.0");

    const campo = (await screen.findByLabelText("IdP Metadata URL")) as HTMLInputElement;
    // A tela hidrata o campo com o que veio do banco; mexer antes disso perderia a digitacao.
    await waitFor(() => expect(campo.value).toBe("https://antigo.empresa.com/metadata.xml"));
    fireEvent.change(campo, { target: { value: "https://idp.empresa.com/metadata.xml" } });
    fireEvent.blur(campo);

    await waitFor(() => expect(upserts).toHaveLength(1));
    expect(upserts[0].opcoes).toEqual({ onConflict: "tenant_id,protocol" });
    expect(upserts[0].payload).toMatchObject({
      tenant_id: "t-1",
      protocol: "saml",
      idp_metadata_url: "https://idp.empresa.com/metadata.xml",
    });
  });

  it("nao reenvia email_domains ao atualizar: reenviar apagaria os dominios cadastrados", async () => {
    renderizar();
    await screen.findByText("SAML 2.0");

    const campo = (await screen.findByLabelText("IdP Metadata URL")) as HTMLInputElement;
    // A tela hidrata o campo com o que veio do banco; mexer antes disso perderia a digitacao.
    await waitFor(() => expect(campo.value).toBe("https://antigo.empresa.com/metadata.xml"));
    fireEvent.change(campo, { target: { value: "https://idp.empresa.com/metadata.xml" } });
    fireEvent.blur(campo);

    await waitFor(() => expect(upserts).toHaveLength(1));
    expect(upserts[0].payload).not.toHaveProperty("email_domains");
  });

  it("no primeiro cadastro (sem linha) manda email_domains vazio, que e NOT NULL", async () => {
    estado.configs = [];
    renderizar();
    await screen.findByText("SAML 2.0");

    const campo = (await screen.findByLabelText("IdP Metadata URL")) as HTMLInputElement;
    // Sem linha ainda: espera a consulta assentar para nao competir com o hydrate.
    await new Promise((r) => setTimeout(r, 50));
    fireEvent.change(campo, { target: { value: "https://idp.empresa.com/metadata.xml" } });
    fireEvent.blur(campo);

    await waitFor(() => expect(upserts).toHaveLength(1));
    expect(upserts[0].payload).toMatchObject({ email_domains: [] });
    expect(upserts[0].opcoes).toEqual({ onConflict: "tenant_id,protocol" });
  });
});
