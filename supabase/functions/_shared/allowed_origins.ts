/**
 * B-01: allowlist de origens derivada do env `ALLOWED_ORIGINS` (CSV).
 *
 * Extraido de `security.ts` para ser a fonte unica da allowlist: o CORS
 * (`buildCorsHeaders`) e a validacao de `return_url` do punchout usam a mesma
 * lista. O modulo nao importa nada de fora de proposito — assim da para
 * testar a regra sem rede.
 */

/**
 * Sem o env, so o dev local (`localhost`/`127.0.0.1`/`[::1]`) e aceito — nunca
 * `*`: perder o secret numa rotacao nao pode abrir as edges para qualquer site
 * (auditoria 05/12 item #5). Aceita curinga simples via prefixo `*.`
 * (ex.: `*.lovable.app`).
 */
export const parseAllowedOrigins = (): string[] => {
  const raw = Deno.env.get("ALLOWED_ORIGINS") ?? "";
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
};

export const originAllowed = (origin: string, allowlist: string[]): boolean => {
  return allowlist.some((entry) => {
    if (entry === "*") return true;
    if (entry === origin) return true;
    if (entry.startsWith("*.")) {
      const suffix = entry.slice(1); // ".lovable.app"
      try {
        // Só o subdomínio conta: ".lovable.app" casa "app.lovable.app", nunca
        // "evil-lovable.app" nem "notlovable.app" (o ramo antigo, host.endsWith(suffix.slice(1)),
        // aceitava qualquer host terminado em "lovable.app" sem o ponto).
        const host = new URL(origin).host;
        return host.endsWith(suffix) && host.length > suffix.length;
      } catch {
        return false;
      }
    }
    return false;
  });
};

/** Origens de desenvolvimento local, as únicas liberadas sem `ALLOWED_ORIGINS`. */
export const LOCAL_DEV_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * SEC-PUNCHOUT: `return_url` vira `Location` de um 303 no `punchout-receive`.
 * Sem conferir o host, qualquer um que chame o `punchout-setup` escolhe para
 * onde o navegador do comprador volta (open redirect / vazamento de sessao).
 * A regra e a mesma do CORS: so origem da allowlist, e so http(s).
 */
export const isAllowedReturnUrl = (value: unknown): boolean => {
  if (typeof value !== "string" || !value) return false;
  let origin: string;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    origin = url.origin;
  } catch {
    return false;
  }
  const allowlist = parseAllowedOrigins();
  if (allowlist.length === 0) return LOCAL_DEV_ORIGIN.test(origin);
  return originAllowed(origin, allowlist);
};
