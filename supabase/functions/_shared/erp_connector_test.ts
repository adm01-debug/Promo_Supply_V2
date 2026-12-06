import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildAuthHeaders,
  extractRows,
  mapRow,
  fetchEntity,
  ErpConfigError,
  type ErpConnection,
} from "./erp_connector.ts";

Deno.test("buildAuthHeaders monta cada tipo de autenticacao", () => {
  assertEquals(buildAuthHeaders("api_key", { apiKey: "k" })["X-Api-Key"], "k");
  assertEquals(buildAuthHeaders("bearer", { token: "t" })["Authorization"], "Bearer t");
  assertEquals(buildAuthHeaders("basic", { username: "u", password: "p" })["Authorization"], `Basic ${btoa("u:p")}`);
  assertEquals(buildAuthHeaders("oauth2", { accessToken: "a" })["Authorization"], "Bearer a");
  assertEquals(buildAuthHeaders("none", {})["Authorization"], undefined);
});

Deno.test("extractRows aceita array direto e envelopes comuns", () => {
  assertEquals(extractRows([{ a: 1 }]).length, 1);
  assertEquals(extractRows({ data: [{ a: 1 }, { a: 2 }] }).length, 2);
  assertEquals(extractRows({ items: [{ a: 1 }] }).length, 1);
  assertEquals(extractRows({ nada: 1 }).length, 0);
  assertEquals(extractRows(null).length, 0);
});

Deno.test("mapRow aplica o mapeamento configurado e preserva o original sem mapa", () => {
  assertEquals(mapRow({ nome: "X", id: 1 }, { nome: "name", id: "external_id" }), {
    name: "X",
    external_id: 1,
  });
  assertEquals(mapRow({ nome: "X" }, {}), { nome: "X" });
});

Deno.test("fetchEntity falha explicitamente quando a conexao nao tem endpoint", async () => {
  const conn: ErpConnection = {
    id: "c1",
    tenant_id: "t1",
    erp_type: "bling",
    base_url: "https://api.example.com",
    auth_type: "bearer",
    credentials_encrypted: "irrelevante",
    settings: {},
  };
  await assertRejects(
    () => fetchEntity(conn, "product", "pull", new AbortController().signal),
    ErpConfigError,
  );
});

Deno.test("fetchEntity recusa push em vez de fingir sucesso", async () => {
  const conn: ErpConnection = {
    id: "c1",
    tenant_id: "t1",
    erp_type: "bling",
    base_url: "https://api.example.com",
    auth_type: "bearer",
    credentials_encrypted: "irrelevante",
    settings: { endpoints: { product: "/produtos" } },
  };
  await assertRejects(
    () => fetchEntity(conn, "product", "push", new AbortController().signal),
    ErpConfigError,
  );
});
