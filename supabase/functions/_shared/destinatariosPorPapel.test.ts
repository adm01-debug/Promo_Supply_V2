// Destinatarios por papel agrupados pelo tenant do proprio perfil.
// Run: deno test --allow-net --allow-env --allow-read supabase/functions/_shared
import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  carregarDestinatariosPorPapel,
  destinatariosDoTenant,
  montarDestinatariosPorTenant,
} from "./destinatariosPorPapel.ts";

const TENANT_A = "39838251-a1d7-4437-b47a-7329efe8f68f";
const TENANT_B = "11111111-2222-3333-4444-555555555555";
const PAPEIS = ["admin", "finance"];

Deno.test("financeiro de uma empresa nao recebe vencimento de outra", () => {
  const mapa = montarDestinatariosPorTenant(
    [
      { user_id: "fin-a", role: "finance" },
      { user_id: "fin-b", role: "finance" },
      { user_id: "admin-a", role: "admin" },
    ],
    [
      { user_id: "fin-a", tenant_id: TENANT_A },
      { user_id: "admin-a", tenant_id: TENANT_A },
      { user_id: "fin-b", tenant_id: TENANT_B },
    ],
    PAPEIS,
  );

  assertEquals(destinatariosDoTenant(mapa, TENANT_A), ["fin-a", "admin-a"]);
  assertEquals(destinatariosDoTenant(mapa, TENANT_B), ["fin-b"]);
});

Deno.test("papel fora da lista e perfil sem tenant ficam de fora", () => {
  const mapa = montarDestinatariosPorTenant(
    [
      { user_id: "viewer-a", role: "viewer" },
      { user_id: "fin-sem-perfil", role: "finance" },
      { user_id: "fin-sem-tenant", role: "finance" },
    ],
    [
      { user_id: "viewer-a", tenant_id: TENANT_A },
      { user_id: "fin-sem-tenant", tenant_id: null },
    ],
    PAPEIS,
  );

  assertEquals(mapa.size, 0);
});

Deno.test("pagamento com tenant desconhecido nao cai em 'todos'", () => {
  const mapa = montarDestinatariosPorTenant(
    [{ user_id: "fin-a", role: "finance" }],
    [{ user_id: "fin-a", tenant_id: TENANT_A }],
    PAPEIS,
  );

  assertEquals(destinatariosDoTenant(mapa, null), []);
  assertEquals(destinatariosDoTenant(mapa, undefined), []);
  assertEquals(destinatariosDoTenant(mapa, "tenant-que-nao-existe"), []);
});

Deno.test("carregarDestinatariosPorPapel consulta so os papeis pedidos", async () => {
  const papeisPedidos: string[][] = [];
  const fake = {
    from: (tabela: string) => {
      if (tabela === "user_roles") {
        return {
          select: () => ({
            in: (_coluna: string, valores: string[]) => {
              papeisPedidos.push(valores);
              return Promise.resolve({
                data: [{ user_id: "fin-a", role: "finance" }],
                error: null,
              });
            },
          }),
        };
      }
      return {
        select: () => ({
          in: () =>
            Promise.resolve({ data: [{ user_id: "fin-a", tenant_id: TENANT_A }], error: null }),
        }),
      };
    },
  };

  const mapa = await carregarDestinatariosPorPapel(fake, PAPEIS);

  assertEquals(papeisPedidos, [PAPEIS]);
  assertEquals(destinatariosDoTenant(mapa, TENANT_A), ["fin-a"]);
});

Deno.test("falha de leitura lanca em vez de apagar os alertas em silencio", async () => {
  const fake = {
    from: () => ({
      select: () => ({
        in: () => Promise.resolve({ data: null, error: { message: "permission denied" } }),
      }),
    }),
  };

  await assertRejects(() => carregarDestinatariosPorPapel(fake, PAPEIS), Error, "Falha ao ler user_roles");
});
