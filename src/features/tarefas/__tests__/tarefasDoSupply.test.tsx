import { cleanup, render, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  authUserId: "auth-1" as string | null,
  resposta: { data: null as { colaborador_id?: string | null; valido_ate?: string | null } | null, error: null as unknown },
  resolveu: false,
  montou: false,
  chamadas: [] as { tabela: string; select?: string; eq: [string, unknown][] }[],
  registrar: vi.fn(),
  criarFonteTarefas: vi.fn(() => ({ fonte: true })),
  criarFonteDeRegras: vi.fn(() => ({ regras: true })),
  criarFonteDeRobos: vi.fn(() => ({ robos: true })),
  criarFonteDeAvisos: vi.fn(() => ({ avisos: true })),
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: h.authUserId ? { id: h.authUserId } : null }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const chamada: { tabela: string; select?: string; eq: [string, unknown][] } = { tabela, eq: [] };
      h.chamadas.push(chamada);
      const b: Record<string, unknown> = {};
      b.select = vi.fn((colunas: string) => {
        chamada.select = colunas;
        return b;
      });
      b.eq = vi.fn((coluna: string, valor: unknown) => {
        chamada.eq.push([coluna, valor]);
        return b;
      });
      b.maybeSingle = vi.fn(async () => {
        h.resolveu = true;
        return h.resposta;
      });
      return b;
    },
  },
}));

vi.mock("@/vendor/promo-tarefas", () => ({
  registrarAdaptadorTarefas: h.registrar,
  criarFonteTarefas: h.criarFonteTarefas,
  criarFonteDeRegras: h.criarFonteDeRegras,
  TasksModule: () => {
    h.montou = true;
    return null;
  },
}));
vi.mock("@/vendor/promo-tarefas/adapters/supabaseRobosTarefa", () => ({
  criarFonteDeRobos: h.criarFonteDeRobos,
}));
vi.mock("@/vendor/promo-tarefas/adapters/supabaseModelosAviso", () => ({
  criarFonteDeAvisos: h.criarFonteDeAvisos,
}));

import { useUsuarioTarefasId } from "@/features/tarefas/useUsuarioTarefasId";

function comQueryClient(): { wrapper: ({ children }: { children: ReactNode }) => ReactNode } {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  };
}

describe("useUsuarioTarefasId", () => {
  beforeEach(() => {
    h.authUserId = "auth-1";
    h.resposta = { data: null, error: null };
    h.resolveu = false;
    h.chamadas.length = 0;
  });

  afterEach(() => cleanup());

  it("devolve o colaborador_id do vinculo ativo em acesso_usuario", async () => {
    h.resposta = { data: { colaborador_id: "colab-7", valido_ate: null }, error: null };
    const { result } = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(result.current).toBe("colab-7"));

    expect(h.chamadas).toHaveLength(1);
    expect(h.chamadas[0].tabela).toBe("acesso_usuario");
    expect(h.chamadas[0].select).toBe("colaborador_id, valido_ate");
    expect(h.chamadas[0].eq).toEqual([
      ["auth_user_id", "auth-1"],
      ["ativo", true],
    ]);
  });

  it("devolve vazio sem vinculo ou com valido_ate vencido", async () => {
    const primeiro = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(h.resolveu).toBe(true));
    expect(primeiro.result.current).toBe("");

    h.resolveu = false;
    h.resposta = { data: { colaborador_id: "colab-7", valido_ate: new Date(Date.now() - 86_400_000).toISOString() }, error: null };
    const segundo = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(h.resolveu).toBe(true));
    expect(segundo.result.current).toBe("");
  });

  it("nao consulta quando nao ha usuario logado", async () => {
    h.authUserId = null;
    const { result } = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await Promise.resolve();
    expect(h.chamadas).toHaveLength(0);
    expect(result.current).toBe("");
  });
});

describe("registrarTarefasDoSupply", () => {
  beforeEach(() => {
    vi.resetModules();
    h.montou = false;
    h.registrar.mockClear();
    h.criarFonteTarefas.mockClear();
    h.criarFonteDeRegras.mockClear();
    h.criarFonteDeRobos.mockClear();
    h.criarFonteDeAvisos.mockClear();
  });

  afterEach(() => cleanup());

  it("registra o adaptador uma unica vez com o vocabulario do Supply", async () => {
    const mod = await import("@/features/tarefas/registrarTarefas");
    const hook = await import("@/features/tarefas/useUsuarioTarefasId");
    mod.registrarTarefasDoSupply();
    mod.registrarTarefasDoSupply();

    expect(mod.SISTEMA_TAREFAS).toBe("supply");
    expect(h.registrar).toHaveBeenCalledTimes(1);
    expect(h.criarFonteTarefas).toHaveBeenCalledWith(expect.anything(), { sistema: "supply" });
    const adaptador = h.registrar.mock.calls[0][0] as Record<string, unknown>;
    expect(adaptador.fonte).toEqual({ fonte: true });
    expect(adaptador.useUsuarioId).toBe(hook.useUsuarioTarefasId);
    expect(adaptador.regras).toEqual({ regras: true });
    expect(adaptador.robos).toEqual({ robos: true });
    expect(adaptador.avisos).toEqual({ avisos: true });
    expect(typeof (adaptador.log as { error: unknown }).error).toBe("function");
  });

  it("a pagina /tarefas registra o adaptador e renderiza o TasksModule", async () => {
    const { default: Tarefas } = await import("@/pages/tarefas/Tarefas");
    expect(h.registrar).toHaveBeenCalledTimes(1);
    render(<Tarefas />);
    expect(h.montou).toBe(true);
  });
});
