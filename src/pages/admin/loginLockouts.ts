import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * account_lockouts nao tinha nenhuma tela: so existia o hook useAccountLockout,
 * que cada usuario usa para ver o PROPRIO bloqueio no login. O admin nao tinha
 * como ver quem esta sofrendo tentativa de forca bruta nem como destrancar uma
 * conta legitima antes do tempo (so dava para esperar o locked_until passar).
 *
 * RLS da tabela ja deixa: "Admins can manage lockouts" (ALL, has_role admin).
 * Aqui so' a leitura em lista e o update que zera o bloqueio.
 */
export interface LockoutRow {
  id: string;
  email: string;
  failedAttempts: number;
  lockoutCount: number;
  lockedUntil: string | null;
  lastFailedAttempt: string | null;
}

export const carregarLockouts = async (supabase: SupabaseClient): Promise<LockoutRow[]> => {
  const { data, error } = await supabase
    .from("account_lockouts")
    .select("id, email, failed_attempts, lockout_count, locked_until, last_failed_attempt")
    .order("last_failed_attempt", { ascending: false, nullsFirst: false });

  if (error) throw error;

  return (data ?? []).map((r) => ({
    id: r.id as string,
    email: r.email as string,
    failedAttempts: (r.failed_attempts as number) ?? 0,
    lockoutCount: (r.lockout_count as number) ?? 0,
    lockedUntil: r.locked_until as string | null,
    lastFailedAttempt: r.last_failed_attempt as string | null,
  }));
};

/** `agora` existe para o teste controlar o relogio; em producao e' sempre `new Date()`. */
export const estaBloqueadoAgora = (
  row: Pick<LockoutRow, "lockedUntil">,
  agora: Date = new Date(),
): boolean => !!row.lockedUntil && new Date(row.lockedUntil).getTime() > agora.getTime();

export const desbloquear = async (supabase: SupabaseClient, id: string): Promise<void> => {
  const { error } = await supabase
    .from("account_lockouts")
    .update({ locked_until: null, failed_attempts: 0 })
    .eq("id", id);

  if (error) throw error;
};
