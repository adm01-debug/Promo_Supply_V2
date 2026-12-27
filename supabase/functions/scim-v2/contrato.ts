/**
 * Contrato SCIM do `scim-v2`: os schemas dos payloads que o IdP manda e a
 * classificacao do erro.
 *
 * Mora fora do `index.ts` porque la o modulo chama `serve()` no import -- um
 * teste que importasse o index subiria um servidor. Sao as mesmas definicoes que
 * estavam em index.ts:12-28; nada mudou de regra, so de arquivo.
 *
 * ATENCAO: o SCIM NAO usa a resposta 422 de `_shared/contrato_erro.ts`. O erro do
 * SCIM tem envelope normativo proprio (RFC 7644 ss3.12) e o IdP le
 * `schemas`/`scimType`/`status`; trocar isso quebraria o provisionamento.
 */
// @ts-ignore - Deno remote import
import { z } from "https://esm.sh/zod@3.22.4";

/** RFC 7643 ss4.1 — SCIM User resource. */
export const ScimUserPostSchema = z.object({
  emails: z.array(z.object({ value: z.string().email(), primary: z.boolean().optional() })).min(1),
  displayName: z.string().min(1).optional(),
  name: z.object({ formatted: z.string().min(1).optional() }).optional(),
}).refine((v: { displayName?: string; name?: { formatted?: string } }) =>
  !!(v.displayName || v.name?.formatted), {
  message: "displayName or name.formatted is required",
});

/** RFC 7644 ss3.5.1 — PATCH Operations. */
export const ScimPatchSchema = z.object({
  schemas: z.array(z.string()).optional(),
  Operations: z.array(z.object({
    op: z.enum(["Add", "Remove", "Replace", "add", "remove", "replace"]),
    path: z.string().optional(),
    value: z.unknown().optional(),
  })).min(1),
});

export type ScimType =
  | "invalidValue"
  | "invalidSyntax"
  | "uniqueness"
  | "mutability"
  | "noTarget"
  | "invalidFilter";

/**
 * Corpo que nem chegou a ser JSON e `invalidSyntax`; JSON valido com campo errado
 * e `invalidValue` (RFC 7644 ss3.12). O IdP trata os dois de forma diferente.
 */
export function scimTypeDoCorpo(rawBody: unknown): ScimType {
  return rawBody === null ? "invalidSyntax" : "invalidValue";
}

/**
 * O GoTrue recusa e-mail repetido com mensagem propria e status 422. Para o SCIM
 * isso e 409 `uniqueness` (RFC 7644 ss3.3): o IdP entende que o usuario ja existe
 * e para de reenviar. Antes caia no catch generico e saia 400 -- erro permanente
 * sem causa, que fazia o IdP marcar o usuario como falha de provisionamento.
 */
export function ehEmailDuplicado(erro: unknown): boolean {
  const e = erro as { code?: unknown; message?: unknown };
  if (typeof e?.code === "string" && e.code === "email_exists") return true;
  const m = typeof e?.message === "string" ? e.message.toLowerCase() : "";
  return m.includes("already registered") || m.includes("already been registered") ||
    m.includes("already exists");
}

/**
 * RFC 7644 ss3.4.2.2: so `userName` e `emails.value` com `eq`, o que o IdP usa para
 * achar um usuario (aqui os dois sao o e-mail da conta). Devolve o e-mail procurado
 * em minusculas (os dois atributos nao diferenciam caixa), ou null quando o filtro
 * nao e suportado: ignora-lo devolveria a lista toda e o IdP pegaria o usuario errado.
 */
export function emailDoFiltro(filtro: string): string | null {
  const achado = filtro.match(/^\s*(?:userName|emails\.value)\s+eq\s+("(?:[^"\\]|\\.)*")\s*$/i);
  if (!achado) return null;
  try {
    return (JSON.parse(achado[1]) as string).toLowerCase();
  } catch {
    return null;
  }
}

/** `startIndex`/`count` (RFC 7644 ss3.4.2.4): undefined = ausente; null = nao e inteiro. */
export function inteiroDoParametro(valor: string | null): number | undefined | null {
  if (valor === null) return undefined;
  return /^-?\d+$/.test(valor) ? Number(valor) : null;
}
