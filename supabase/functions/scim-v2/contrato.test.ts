/**
 * Contrato do `scim-v2`: payload valido e invalido do IdP.
 *
 * Por que NAO usa a resposta 422 de `_shared/contrato_erro.ts`: o erro do SCIM tem
 * envelope normativo proprio (RFC 7644 ss3.12) e o IdP le `schemas`/`scimType`/
 * `status`. O que faltava era o `scimType` -- sem ele o Azure AD nao distingue
 * "campo invalido" (nao reenvia) de "ja existe" (para de tentar) e tratava tudo
 * como falha generica de provisionamento.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  ehEmailDuplicado,
  ScimPatchSchema,
  scimTypeDoCorpo,
  ScimUserPostSchema,
} from "./contrato.ts";

type Issue = { path: (string | number)[]; message: string };
type Parseavel = {
  safeParse: (v: unknown) => { success: true } | { success: false; error: { issues: Issue[] } };
};

/** Caminhos dos campos recusados, na ordem em que o Zod os devolve. */
function erros(schema: Parseavel, valor: unknown): string[] {
  const r = schema.safeParse(valor);
  if (r.success) throw new Error("esperava reprovar");
  return r.error.issues.map((i) => i.path.join("."));
}

// ------------------------------------------------------------- POST /Users

Deno.test("POST: o payload que o Azure AD manda atravessa", () => {
  const r = ScimUserPostSchema.safeParse({
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    userName: "joao@promobrindes.com",
    displayName: "Joao da Silva",
    emails: [{ value: "joao@promobrindes.com", primary: true }],
    active: true,
  });
  assertEquals(r.success, true);
});

Deno.test("POST: name.formatted substitui displayName, como o Okta manda", () => {
  const r = ScimUserPostSchema.safeParse({
    emails: [{ value: "maria@promobrindes.com" }],
    name: { formatted: "Maria Souza" },
  });
  assertEquals(r.success, true);
});

Deno.test("POST: sem emails reprova apontando o campo", () => {
  assertEquals(erros(ScimUserPostSchema, { displayName: "Sem e-mail" }), ["emails"]);
});

Deno.test("POST: emails vazio reprova (o handler le emails[0].value)", () => {
  // index.ts:181 faz `parsed.data.emails[0].value`: array vazio viraria TypeError.
  assertEquals(erros(ScimUserPostSchema, { displayName: "X", emails: [] }), ["emails"]);
});

Deno.test("POST: e-mail mal formado reprova no caminho aninhado", () => {
  assertEquals(
    erros(ScimUserPostSchema, { displayName: "X", emails: [{ value: "nao-e-email" }] }),
    ["emails.0.value"],
  );
});

Deno.test("POST: sem displayName e sem name.formatted reprova com o motivo", () => {
  const r = ScimUserPostSchema.safeParse({ emails: [{ value: "a@b.com" }] });
  if (r.success) throw new Error("esperava reprovar");
  assert(
    r.error.issues.some((i: { message: string }) =>
      i.message.includes("displayName or name.formatted")
    ),
  );
});

Deno.test("POST: displayName vazio reprova em vez de virar nome em branco", () => {
  // Reprova duas vezes: pelo `min(1)` do campo e pelo refine do par
  // displayName/name.formatted (que cai na raiz, path vazio).
  const campos = erros(ScimUserPostSchema, { displayName: "", emails: [{ value: "a@b.com" }] });
  assert(campos.includes("displayName"), `esperava displayName em ${JSON.stringify(campos)}`);
});

// ------------------------------------------------------ PATCH /Users/{id}

Deno.test("PATCH: desativacao do Azure AD (value na raiz, sem path) atravessa", () => {
  // RFC 7644 ss3.5.2: `path` pode vir ausente; e assim que o Azure AD desprovisiona.
  const r = ScimPatchSchema.safeParse({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
    Operations: [{ op: "Replace", value: { active: false } }],
  });
  assertEquals(r.success, true);
});

Deno.test("PATCH: op em minuscula tambem vale (Okta manda assim)", () => {
  const r = ScimPatchSchema.safeParse({
    Operations: [{ op: "replace", path: "active", value: false }],
  });
  assertEquals(r.success, true);
});

Deno.test("PATCH: Operations vazio reprova", () => {
  assertEquals(erros(ScimPatchSchema, { Operations: [] }), ["Operations"]);
});

Deno.test("PATCH: Operations ausente reprova apontando o campo", () => {
  assertEquals(erros(ScimPatchSchema, { schemas: ["x"] }), ["Operations"]);
});

Deno.test("PATCH: op fora da lista reprova no indice certo", () => {
  assertEquals(
    erros(ScimPatchSchema, { Operations: [{ op: "replace" }, { op: "destruir" }] }),
    ["Operations.1.op"],
  );
});

Deno.test("PATCH: path com tipo errado reprova", () => {
  assertEquals(
    erros(ScimPatchSchema, { Operations: [{ op: "add", path: 42 }] }),
    ["Operations.0.path"],
  );
});

// --------------------------------------------------- classificacao do erro

Deno.test("scimType: corpo que nem e JSON e invalidSyntax", () => {
  // index.ts le com `req.json().catch(() => null)`: null = nao era JSON.
  assertEquals(scimTypeDoCorpo(null), "invalidSyntax");
});

Deno.test("scimType: JSON valido com campo errado e invalidValue", () => {
  assertEquals(scimTypeDoCorpo({ Operations: [] }), "invalidValue");
});

Deno.test("409: e-mail repetido do GoTrue vira uniqueness, nao 400 generico", () => {
  assertEquals(ehEmailDuplicado({ code: "email_exists" }), true);
  assertEquals(ehEmailDuplicado({ message: "User already registered" }), true);
  assertEquals(ehEmailDuplicado({ message: "A user with this email address has already been registered" }), true);
  assertEquals(ehEmailDuplicado({ message: "Email already exists" }), true);
});

Deno.test("409: falha de banco NAO e tratada como duplicidade", () => {
  // Importa muito: um 409 falso faria o IdP desistir de provisionar o usuario.
  assertEquals(ehEmailDuplicado({ message: "database connection timeout" }), false);
  assertEquals(ehEmailDuplicado(new Error("permission denied for table users")), false);
  assertEquals(ehEmailDuplicado(null), false);
  assertEquals(ehEmailDuplicado(undefined), false);
  assertEquals(ehEmailDuplicado("already registered"), false);
});
