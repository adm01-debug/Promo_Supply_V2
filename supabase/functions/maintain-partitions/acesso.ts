import { requireAdmin, verifyCronSecret } from "../_shared/security.ts";

type Deps = {
  verifyCron: (req: Request) => Response | null;
  guardAdmin: (req: Request) => Promise<{ response?: Response }>;
};

const padrao: Deps = { verifyCron: verifyCronSecret, guardAdmin: requireAdmin };

/**
 * Quem pode invocar a manutencao: o cron (CRON_SECRET / service role) ou um admin
 * logado (JWT + role admin), que a dispara pelo painel de rotinas. Devolve `null`
 * quando autorizado, ou a Response de recusa pronta.
 */
export async function autorizarInvocacao(req: Request, deps: Deps = padrao): Promise<Response | null> {
  if (deps.verifyCron(req) === null) return null;
  const guard = await deps.guardAdmin(req);
  return guard.response ?? null;
}
