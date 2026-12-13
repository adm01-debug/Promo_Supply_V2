import { describe, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { LoginLockoutsPanel } from "../LoginLockoutsPanel";

/**
 * account_lockouts so tinha o hook useAccountLockout, que cada pessoa usa para
 * ver o PROPRIO bloqueio no login. O admin nao tinha tela nenhuma: nao via
 * quem estava sofrendo forca bruta nem destrancava uma conta legitima antes do
 * locked_until passar sozinho.
 */

const { updateSpy, eqSpy, linhas } = vi.hoisted(() => ({
  updateSpy: vi.fn(),
  eqSpy: vi.fn(),
  linhas: { atual: [] as unknown[] },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => Promise.resolve({ data: linhas.atual, error: null }) }),
      update: (valores: unknown) => {
        updateSpy(valores);
        return { eq: (coluna: string, valor: string) => { eqSpy(coluna, valor); return Promise.resolve({ error: null }); } };
      },
    }),
  },
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: ({ queryFn }: { queryFn: () => Promise<unknown[]> }) => {
    let data: unknown[] = [];
    void queryFn().then((r) => { data = r; });
    return { data: linhas.atual.length ? linhas.atual.map((r: unknown) => mapeado(r)) : data, isLoading: false, isError: false };
  },
  useMutation: ({ mutationFn, onSuccess }: { mutationFn: (v: unknown) => Promise<unknown>; onSuccess?: (d: unknown, v: unknown) => void }) => ({
    mutate: (v: unknown) => { void mutationFn(v).then((d) => onSuccess?.(d, v)); },
    isPending: false,
  }),
}));

function mapeado(row: Record<string, unknown>) {
  return {
    id: row.id,
    email: row.email,
    failedAttempts: row.failed_attempts ?? 0,
    lockoutCount: row.lockout_count ?? 0,
    lockedUntil: row.locked_until ?? null,
    lastFailedAttempt: row.last_failed_attempt ?? null,
  };
}

afterEach(() => {
  cleanup();
  linhas.atual = [];
  updateSpy.mockClear();
  eqSpy.mockClear();
});

describe("LoginLockoutsPanel", () => {
  it("sem registro mostra a mensagem de vazio", () => {
    render(<LoginLockoutsPanel />);
    expect(screen.getByText("Nenhum registro de tentativa de login malsucedida.")).toBeTruthy();
  });

  it("conta ainda bloqueada mostra o selo e o botao de destrancar", () => {
    linhas.atual = [{
      id: "lock-1",
      email: "ti@promobrindes.com.br",
      failed_attempts: 5,
      lockout_count: 2,
      locked_until: new Date(Date.now() + 5 * 60_000).toISOString(),
      last_failed_attempt: new Date().toISOString(),
    }];
    render(<LoginLockoutsPanel />);

    expect(screen.getByText("ti@promobrindes.com.br")).toBeTruthy();
    expect(screen.getByText(/Bloqueado até/)).toBeTruthy();
    expect(screen.getByText("Desbloquear agora")).toBeTruthy();
  });

  it("conta livre nao mostra botao de destrancar", () => {
    linhas.atual = [{
      id: "lock-2",
      email: "admin@promosupply.com",
      failed_attempts: 1,
      lockout_count: 0,
      locked_until: null,
      last_failed_attempt: "2026-08-07T19:11:22.233Z",
    }];
    render(<LoginLockoutsPanel />);

    expect(screen.getByText("Livre")).toBeTruthy();
    expect(screen.queryByText("Desbloquear agora")).toBeNull();
  });

  it("destrancar grava locked_until nulo e failed_attempts zero pelo id certo", () => {
    linhas.atual = [{
      id: "lock-3",
      email: "qa-admin@promobrindes.test",
      failed_attempts: 5,
      lockout_count: 1,
      locked_until: new Date(Date.now() + 10 * 60_000).toISOString(),
      last_failed_attempt: new Date().toISOString(),
    }];
    render(<LoginLockoutsPanel />);

    screen.getByText("Desbloquear agora").click();

    expect(updateSpy).toHaveBeenCalledWith({ locked_until: null, failed_attempts: 0 });
    expect(eqSpy).toHaveBeenCalledWith("id", "lock-3");
  });
});
