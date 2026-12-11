/**
 * Regras puras do registro de eventos de segurança.
 *
 * Separado de `index.ts` para poder ser testado sem subir servidor: importar
 * o módulo que chama `Deno.serve` mantém o listener aberto e o `deno test`
 * nunca termina.
 */

/** Tipos que o endpoint aceita. Fora da lista = 400. */
export const EVENTOS_PERMITIDOS = ["login", "logout"] as const;

export type EventoPermitido = (typeof EVENTOS_PERMITIDOS)[number];

/** Descrição gravada no banco — fixa no servidor, não vem do cliente. */
export const DESCRICAO: Record<EventoPermitido, string> = {
  login: "Login realizado",
  logout: "Logout realizado",
};

export interface EventoValido {
  tipo: EventoPermitido;
  origem: string | null;
}

export interface EventoInvalido {
  error: string;
}

/**
 * Valida o corpo da requisição.
 *
 * `origem` é rótulo curto e opcional (ex.: `"idle-timeout"`, `"botao-sair"`),
 * limitado a 64 caracteres de `[a-z0-9-]`: é metadata útil para distinguir
 * logout manual de expiração de sessão, e o formato fechado evita texto livre
 * dentro do log de auditoria.
 */
export function validarEvento(body: unknown): EventoValido | EventoInvalido {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { error: "corpo deve ser um objeto JSON" };
  }
  const { event_type, origem } = body as { event_type?: unknown; origem?: unknown };
  if (typeof event_type !== "string" || event_type.length === 0) {
    return { error: "event_type obrigatório" };
  }
  if (!(EVENTOS_PERMITIDOS as readonly string[]).includes(event_type)) {
    return { error: `event_type fora da lista permitida (${EVENTOS_PERMITIDOS.join(", ")})` };
  }
  if (origem === undefined || origem === null) {
    return { tipo: event_type as EventoPermitido, origem: null };
  }
  if (typeof origem !== "string" || !/^[a-z0-9-]{1,64}$/.test(origem)) {
    return { error: "origem deve casar [a-z0-9-]{1,64}" };
  }
  return { tipo: event_type as EventoPermitido, origem };
}

/** Primeiro IP do `x-forwarded-for` (o proxy do Supabase prepende o real). */
export function ipDoHeader(headers: Headers): string | null {
  const encadeado = headers.get("x-forwarded-for") ?? headers.get("x-real-ip");
  if (!encadeado) return null;
  const primeiro = encadeado.split(",")[0].trim();
  return primeiro.length > 0 ? primeiro.slice(0, 64) : null;
}
