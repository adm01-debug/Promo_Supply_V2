import { describe, expect, it, vi } from "vitest";
import { carregarLockouts, desbloquear, estaBloqueadoAgora } from "../loginLockouts";

function supabaseMock(resposta: { data?: unknown; error?: unknown }) {
  const eq = vi.fn().mockResolvedValue(resposta);
  const update = vi.fn(() => ({ eq }));
  const order = vi.fn().mockResolvedValue(resposta);
  const select = vi.fn(() => ({ order }));
  const from = vi.fn(() => ({ select, update }));
  return { from, select, order, update, eq };
}

describe("estaBloqueadoAgora", () => {
  it("locked_until no futuro conta como bloqueado", () => {
    const agora = new Date("2026-12-13T12:00:00Z");
    expect(estaBloqueadoAgora({ lockedUntil: "2026-12-13T12:05:00Z" }, agora)).toBe(true);
  });

  it("locked_until no passado nao conta como bloqueado", () => {
    const agora = new Date("2026-12-13T12:00:00Z");
    expect(estaBloqueadoAgora({ lockedUntil: "2026-12-13T11:00:00Z" }, agora)).toBe(false);
  });

  it("locked_until nulo nao conta como bloqueado", () => {
    expect(estaBloqueadoAgora({ lockedUntil: null })).toBe(false);
  });
});

describe("carregarLockouts", () => {
  it("mapeia as colunas do banco para o shape da tela", async () => {
    const linha = {
      id: "lock-1",
      email: "ti@promobrindes.com.br",
      failed_attempts: 0,
      lockout_count: 2,
      locked_until: null,
      last_failed_attempt: "2026-12-12T14:17:09.632Z",
    };
    const db = supabaseMock({ data: [linha], error: null });

    const linhas = await carregarLockouts(db as never);

    expect(db.from).toHaveBeenCalledWith("account_lockouts");
    expect(linhas).toEqual([
      {
        id: "lock-1",
        email: "ti@promobrindes.com.br",
        failedAttempts: 0,
        lockoutCount: 2,
        lockedUntil: null,
        lastFailedAttempt: "2026-12-12T14:17:09.632Z",
      },
    ]);
  });

  it("erro do banco sobe para o chamador", async () => {
    const db = supabaseMock({ data: null, error: new Error("RLS negou") });
    await expect(carregarLockouts(db as never)).rejects.toThrow("RLS negou");
  });
});

describe("desbloquear", () => {
  it("zera failed_attempts e locked_until pelo id", async () => {
    const db = supabaseMock({ error: null });
    await desbloquear(db as never, "lock-1");

    expect(db.update).toHaveBeenCalledWith({ locked_until: null, failed_attempts: 0 });
    expect(db.eq).toHaveBeenCalledWith("id", "lock-1");
  });

  it("erro do banco sobe para o chamador", async () => {
    const db = supabaseMock({ error: new Error("sem permissao") });
    await expect(desbloquear(db as never, "lock-1")).rejects.toThrow("sem permissao");
  });
});
