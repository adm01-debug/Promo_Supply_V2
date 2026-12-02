/**
 * QA-051: pedido vindo do portal SPOT ficava com `tenant_id` nulo e invisivel
 * para todos na tela, ate o cron do `spot-api` passar.
 *   deno test --allow-net --allow-env --allow-read supabase/functions/spot-proxy/tenantPedido_test.ts
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { chaveEmpresaPedido, resolveTenantDoProjeto } from "./tenantPedido.ts";

/** Cliente falso: devolve o que `tenants` teria. */
function db(data: unknown, error: unknown = null, estoura = false) {
  return {
    from() {
      return {
        select() {
          return {
            limit() {
              if (estoura) throw new Error("conexao caiu");
              return Promise.resolve({ data, error });
            },
          };
        },
      };
    },
  };
}

Deno.test("051: empresa unica do projeto e resolvida (caso de producao: 1 tenant)", async () => {
  assertEquals(await resolveTenantDoProjeto(db([{ id: "t-1" }])), "t-1");
});

Deno.test("051: com duas empresas NAO adivinha o dono do pedido", async () => {
  assertEquals(await resolveTenantDoProjeto(db([{ id: "t-1" }, { id: "t-2" }])), null);
});

Deno.test("051: sem nenhuma empresa devolve null", async () => {
  assertEquals(await resolveTenantDoProjeto(db([])), null);
  assertEquals(await resolveTenantDoProjeto(db(null)), null);
});

Deno.test("051: erro ou excecao na consulta nao derruba a sincronizacao", async () => {
  assertEquals(await resolveTenantDoProjeto(db(null, { message: "boom" })), null);
  assertEquals(await resolveTenantDoProjeto(db(null, null, true)), null);
});

Deno.test("051: com empresa, a chave entra no upsert", () => {
  assertEquals(chaveEmpresaPedido("t-1"), { tenant_id: "t-1" });
});

Deno.test("051: sem empresa a chave e OMITIDA, para nao apagar dono ja atribuido", () => {
  // `tenant_id: null` no upsert apagaria o dono que o cron do spot-api gravou.
  for (const vazio of [null, undefined, ""]) {
    assertEquals(chaveEmpresaPedido(vazio), {}, String(vazio));
    assertEquals("tenant_id" in chaveEmpresaPedido(vazio), false, String(vazio));
  }
});
