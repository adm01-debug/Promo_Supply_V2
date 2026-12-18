/**
 * Registro de eventos de segurança (login/logout) em `public.security_logs`.
 *
 * Por que existe (secao-03:3.11): ate 11/12/2026 a tabela `security_logs` tinha
 * 0 linhas e nenhum ponto do app registrava login ou logout. A RPC
 * `log_security_event` e SECURITY DEFINER e a migration 20260619 revogou EXECUTE
 * de `authenticated`/`anon` — a escrita passa pela edge `security-event`, que
 * deriva o `user_id` do JWT e so aceita os tipos da lista dela.
 *
 * Nunca lanca: auditoria nao pode derrubar login ou logout do usuario.
 */
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

/** Tipos aceitos pela edge `security-event` (supabase/functions/security-event/eventos.ts). */
export type EventoSeguranca = "login" | "logout";

/**
 * `origem` distingue a causa quando o tipo se repete: `botao-sair`, `idle-timeout`,
 * `auth`, `troca-senha`. Formato `[a-z0-9-]{1,64}`, igual ao contrato da edge.
 */
export async function registrarEventoSeguranca(
  event_type: EventoSeguranca,
  origem?: string,
): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return;

    // Quem chama `logout` precisa aguardar esta funcao antes de `auth.signOut()`:
    // depois dele nao ha mais token e a edge responderia 401.
    const { error } = await supabase.functions.invoke("security-event", {
      body: { event_type, origem },
    });
    if (error) logger.warn("Falha ao registrar evento de seguranca", { event_type, origem, error });
  } catch (erro) {
    logger.warn("Falha ao registrar evento de seguranca", { event_type, origem, erro });
  }
}
