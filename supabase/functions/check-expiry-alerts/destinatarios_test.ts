// J7-34: destinatarios do alerta de vencimento (papel 'finance' e isolamento por tenant).
// Run: deno test --allow-net --allow-env --allow-read supabase/functions/check-expiry-alerts
import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  carregarDestinatarios,
  destinatariosDoTenant,
  montarDestinatarios,
  PAPEIS_ALERTA,
} from "./destinatarios.ts";

const TENANT_A = "39838251-a1d7-4437-b47a-7329efe8f68f"; // tenant unico de producao
const TENANT_B = "11111111-2222-3333-4444-555555555555";

Deno.test("J7-34: 'finance' recebe alerta de vencimento", () => {
  assertEquals(PAPEIS_ALERTA.includes("finance"), true);
  const mapa = montarDestinatarios(
    [{ user_id: "u-finance", role: "finance" }],
    [{ user_id: "u-finance", tenant_id: TENANT_A }],
  );
  assertEquals(destinatariosDoTenant(mapa, TENANT_A), ["u-finance"]);
});

Deno.test("J7-34: destinatario de um tenant nao recebe vencimento de outro", () => {
  const mapa = montarDestinatarios(
    [
      { user_id: "admin-a", role: "admin" },
      { user_id: "finance-b", role: "finance" },
    ],
    [
      { user_id: "admin-a", tenant_id: TENANT_A },
      { user_id: "finance-b", tenant_id: TENANT_B },
    ],
  );
  assertEquals(destinatariosDoTenant(mapa, TENANT_A), ["admin-a"]);
  assertEquals(destinatariosDoTenant(mapa, TENANT_B), ["finance-b"]);
});

Deno.test("J7-34: papel sem alerta e perfil sem tenant ficam de fora", () => {
  const mapa = montarDestinatarios(
    [
      { user_id: "u-viewer", role: "viewer" },
      { user_id: "u-sem-tenant", role: "admin" },
    ],
    [
      { user_id: "u-viewer", tenant_id: TENANT_A },
      { user_id: "u-sem-tenant", tenant_id: null },
    ],
  );
  assertEquals(mapa.size, 0);
});

Deno.test("J7-34: tenant desconhecido nao cai em 'todos'", () => {
  const mapa = montarDestinatarios(
    [{ user_id: "admin-a", role: "admin" }],
    [{ user_id: "admin-a", tenant_id: TENANT_A }],
  );
  assertEquals(destinatariosDoTenant(mapa, TENANT_B), []);
  assertEquals(destinatariosDoTenant(mapa, null), []);
});

Deno.test("carregarDestinatarios: consulta os 4 papeis e agrupa pelo profile", async () => {
  const papeisPedidos: string[][] = [];
  const fake = {
    from(tabela: string) {
      if (tabela === "user_roles") {
        return {
          select: () => ({
            in: (_coluna: string, valores: string[]) => {
              papeisPedidos.push(valores);
              return Promise.resolve({
                data: [
                  { user_id: "admin-a", role: "admin" },
                  { user_id: "finance-a", role: "finance" },
                  { user_id: "buyer-b", role: "buyer" },
                ],
              });
            },
          }),
        };
      }
      return {
        select: () => ({
          in: () =>
            Promise.resolve({
              data: [
                { user_id: "admin-a", tenant_id: TENANT_A },
                { user_id: "finance-a", tenant_id: TENANT_A },
                { user_id: "buyer-b", tenant_id: TENANT_B },
              ],
            }),
        }),
      };
    },
  };

  const mapa = await carregarDestinatarios(fake);
  assertEquals(papeisPedidos, [["admin", "coordinator", "buyer", "finance"]]);
  assertEquals(destinatariosDoTenant(mapa, TENANT_A), ["admin-a", "finance-a"]);
  assertEquals(destinatariosDoTenant(mapa, TENANT_B), ["buyer-b"]);
});

// Ignorando o erro das duas leituras, um `profiles` ou `user_roles` indisponivel
// devolvia mapa VAZIO em silencio: os CINCO tipos de alerta desapareciam de uma vez
// e o retorno do cron nao dizia nada. Agora falha alto, como todas as outras
// consultas do index.ts.
Deno.test("carregarDestinatarios lanca quando user_roles falha", async () => {
  const fake = {
    from: () => ({
      select: () => ({
        in: () => Promise.resolve({ data: null, error: { message: "permission denied" } }),
      }),
    }),
  };

  await assertRejects(
    () => carregarDestinatarios(fake),
    Error,
    "Falha ao ler user_roles",
  );
});

Deno.test("carregarDestinatarios lanca quando profiles falha", async () => {
  const fake = {
    from: (tabela: string) => {
      if (tabela === "user_roles") {
        return {
          select: () => ({
            in: () => Promise.resolve({ data: [{ user_id: "admin-a", role: "admin" }], error: null }),
          }),
        };
      }
      return {
        select: () => ({
          in: () => Promise.resolve({ data: null, error: { message: "timeout" } }),
        }),
      };
    },
  };

  await assertRejects(
    () => carregarDestinatarios(fake),
    Error,
    "Falha ao ler profiles",
  );
});
