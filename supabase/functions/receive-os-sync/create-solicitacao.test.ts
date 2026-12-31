import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { createSolicitacao } from "./create-solicitacao.ts";
import type { OsPayload } from "./mapping.ts";

const OS_ID = "8a1b0f43-2c1e-4d5a-9f77-1c2d3e4f5a6b";
const TENANT = "11111111-1111-4111-8111-111111111111";

function payload(over: Partial<OsPayload> = {}): OsPayload {
  return {
    os_id: OS_ID,
    os_number: "OS-2026-001",
    produto: "Caneca porcelana 325ml",
    quantidade: 10,
    unidade: "un",
    empresa: "Acme LTDA",
    source: "promo_champions",
    ...over,
  };
}

interface InsertResult {
  data?: Record<string, unknown> | null;
  error?: { code?: string; message: string } | null;
}

/**
 * Admin falso: entrega as respostas de INSERT na ordem em que foram programadas,
 * guarda as linhas enviadas e conta as chamadas, para o teste provar quantas
 * tentativas houve e o que foi mandado ao banco.
 */
function fakeAdmin(roteiro: {
  inserts: InsertResult[];
  existente?: Record<string, unknown> | null;
  existentePorItem?: Record<string, unknown> | null;
  numeroDoRpc?: string;
}) {
  const chamadas = { insert: 0, existente: 0, rpc: 0 };
  const linhas: Record<string, unknown>[] = [];

  const client = {
    rpc: (_nome: string, _args: unknown) => {
      chamadas.rpc += 1;
      return Promise.resolve({ data: roteiro.numeroDoRpc ?? null, error: null });
    },
    from: (_tabela: string) => ({
      insert: (row: Record<string, unknown>) => ({
        select: (_cols: string) => ({
          single: () => {
            linhas.push(row);
            const r = roteiro.inserts[chamadas.insert] ??
              roteiro.inserts[roteiro.inserts.length - 1];
            chamadas.insert += 1;
            return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
          },
        }),
      }),
      select: (_cols: string) => ({
        eq: (_col: string, _valor: unknown) => ({
          maybeSingle: () => {
            chamadas.existente += 1;
            return Promise.resolve({ data: roteiro.existente ?? null, error: null });
          },
        }),
        or: (_filtro: string) => ({
          order: () => {
            chamadas.existente += 1;
            return Promise.resolve({ data: roteiro.existentePorItem ? [roteiro.existentePorItem] : [], error: null });
          },
        }),
      }),
    }),
  };

  return { client: client as unknown as SupabaseClient, chamadas, linhas };
}

const COLISAO_DE_NUMERO: InsertResult = {
  error: {
    code: "23505",
    message: 'duplicate key value violates unique constraint "solicitacoes_numero_key"',
  },
};

Deno.test("a entrega nao manda numero: quem gera e o trigger do banco", async () => {
  const { client, chamadas, linhas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000124" } }],
  });

  const r = await createSolicitacao(client, payload(), TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-nova", numero: "SOL-000124" });
  assertEquals(chamadas.insert, 1);
  assertEquals(linhas[0].numero, null);
  assertEquals(linhas[0].external_ref, OS_ID);
});

Deno.test("numero em colisao e retentado: a entrega nao morre em 500", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [COLISAO_DE_NUMERO, { data: { id: "sol-nova", numero: "SOL-000125" } }],
    existente: null,
  });

  const r = await createSolicitacao(client, payload(), TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-nova", numero: "SOL-000125" });
  assertEquals(chamadas.insert, 2);
});

Deno.test("reenvio idempotente devolve a solicitacao existente sem inserir de novo", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [COLISAO_DE_NUMERO],
    existente: { id: "sol-existente", numero: "SOL-000123" },
  });

  const r = await createSolicitacao(client, payload(), TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-existente", numero: "SOL-000123" });
  assertEquals(chamadas.insert, 1);
  assertEquals(chamadas.existente, 1);
});

Deno.test("erro que nao e colisao sobe na primeira tentativa", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [{ error: { code: "23514", message: "new row violates check constraint" } }],
  });

  await assertRejects(
    () => createSolicitacao(client, payload(), TENANT),
    Error,
    "insert solicitacoes: new row violates check constraint",
  );
  assertEquals(chamadas.insert, 1);
});

Deno.test("colisao que nao cede desiste depois de 5 tentativas", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [COLISAO_DE_NUMERO],
    existente: null,
  });

  await assertRejects(
    () => createSolicitacao(client, payload(), TENANT),
    Error,
    "apos 5 tentativas",
  );
  assertEquals(chamadas.insert, 5);
});
Deno.test("banco sem o trigger: cai no RPC e entrega mesmo com a migration pendente", async () => {
  const { client, chamadas, linhas } = fakeAdmin({
    inserts: [
      {
        error: {
          code: "23502",
          message: 'null value in column "numero" of relation "solicitacoes" violates not-null constraint',
        },
      },
      { data: { id: "sol-fallback", numero: "SOL-000777" } },
    ],
    numeroDoRpc: "SOL-000777",
  });

  const r = await createSolicitacao(client, payload(), TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-fallback", numero: "SOL-000777" });
  assertEquals(chamadas.rpc, 1);
  assertEquals(chamadas.insert, 2);
  assertEquals(linhas[0].numero, null);
  assertEquals(linhas[1].numero, "SOL-000777");
});
Deno.test("colisao de numero fica no log como evento auditavel", async () => {
  const visto: string[] = [];
  const warnOriginal = console.warn;
  console.warn = (...args: unknown[]) => {
    visto.push(String(args[0]));
  };
  try {
    const { client } = fakeAdmin({
      inserts: [COLISAO_DE_NUMERO, { data: { id: "sol-nova", numero: "SOL-000125" } }],
      existente: null,
    });
    await createSolicitacao(client, payload(), TENANT);
  } finally {
    console.warn = warnOriginal;
  }

  assertEquals(visto.length, 1);
  const evento = JSON.parse(visto[0]);
  assertEquals(evento.evento, "solicitacao.numero_colidiu");
  assertEquals(evento.external_ref, OS_ID);
  assertEquals(evento.tentativa, 1);
});
Deno.test("solicitante resolvido vai na linha: a solicitacao nasce com dono", async () => {
  const { client, linhas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000200" } }],
  });

  await createSolicitacao(client, payload(), TENANT, "7c9e6679-7425-40de-944b-e07fc1f90ae7");

  assertEquals(linhas[0].solicitante_id, "7c9e6679-7425-40de-944b-e07fc1f90ae7");
});

Deno.test("sem solicitante resolvido grava null, e nao omite a coluna", async () => {
  const { client, linhas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000201" } }],
  });

  await createSolicitacao(client, payload(), TENANT);

  // `null` explicito, nao `undefined`: a coluna precisa aparecer no INSERT para
  // que uma leitura do payload gravado mostre que nao havia dono, em vez de
  // parecer que o campo nunca existiu.
  assertEquals(linhas[0].solicitante_id, null);
  assertEquals(Object.hasOwn(linhas[0], "solicitante_id"), true);
});

// --- RB-071: colunas de vendedor/personalizacao ainda nao no banco ----------

const PGRST204_VENDEDOR: InsertResult = {
  error: {
    code: "PGRST204",
    message: "Could not find the 'vendedor_nome' column of 'solicitacoes' in the schema cache",
  },
};

Deno.test("PGRST204 de cache atrasado: espera e reenvia com os campos do RB-071", async () => {
  const { client, chamadas, linhas } = fakeAdmin({
    inserts: [PGRST204_VENDEDOR, { data: { id: "sol-com-rb071", numero: "SOL-000300" } }],
  });

  const p = payload();
  p.vendedor_nome = "Ana Souza";
  p.vendedor_email = "ana.souza@promo.com";
  p.tecnica = "Laser";
  const r = await createSolicitacao(client, p, TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-com-rb071", numero: "SOL-000300" });
  assertEquals(chamadas.insert, 2);
  assertEquals(linhas[0].vendedor_nome, "Ana Souza");
  assertEquals(linhas[1].vendedor_nome, "Ana Souza");
  assertEquals(linhas[1].vendedor_email, "ana.souza@promo.com");
  assertEquals((linhas[1].personalizacao as Record<string, unknown>).tecnica, "Laser");
});

Deno.test("PGRST204 persistente: depois das esperas grava sem os campos para a entrega nao parar", async () => {
  const { client, chamadas, linhas } = fakeAdmin({
    inserts: [
      PGRST204_VENDEDOR,
      PGRST204_VENDEDOR,
      PGRST204_VENDEDOR,
      PGRST204_VENDEDOR,
      { data: { id: "sol-sem-rb071", numero: "SOL-000303" } },
    ],
  });

  const p = payload();
  p.vendedor_nome = "Ana Souza";
  p.vendedor_email = "ana.souza@promo.com";
  p.tecnica = "Laser";
  const r = await createSolicitacao(client, p, TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-sem-rb071", numero: "SOL-000303" });
  assertEquals(chamadas.insert, 5);
  assertEquals(linhas[0].vendedor_nome, "Ana Souza");
  for (const coluna of ["vendedor_nome", "vendedor_email", "personalizacao"]) {
    assertEquals(Object.hasOwn(linhas[4], coluna), false, `${coluna} deveria sair do retry`);
  }
  assertEquals(linhas[4].external_ref, OS_ID);
});

Deno.test("42703 nas colunas do RB-071 cai no retry na hora, sem esperar", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [
      {
        error: {
          code: "42703",
          message: 'column "personalizacao" of relation "solicitacoes" does not exist',
        },
      },
      { data: { id: "sol-sem-rb071", numero: "SOL-000301" } },
    ],
  });

  const r = await createSolicitacao(client, payload(), TENANT);

  assertEquals(r.id, "sol-sem-rb071");
  assertEquals(chamadas.insert, 2);
});

// --- RB-071: reenvio do contrato antigo do Champions nao duplica -------------

const PEDIDO_CHAMPIONS = "22222222-2222-4222-8222-222222222222";
const ITEM_CHAMPIONS = "33333333-3333-4333-8333-333333333333";

Deno.test("reenvio do contrato antigo do Champions reaproveita a solicitacao do item", async () => {
  const { client, chamadas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000400" } }],
    existentePorItem: { id: "sol-antiga", numero: "SOL-000100" },
  });
  const p = payload({
    source: "promo_champions",
    os_id: PEDIDO_CHAMPIONS,
    champions_pedido_id: PEDIDO_CHAMPIONS,
    champions_item_id: ITEM_CHAMPIONS,
  });

  const r = await createSolicitacao(client, p, TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-antiga", numero: "SOL-000100" });
  assertEquals(chamadas.insert, 0);
  assertEquals(chamadas.existente, 1);
});

Deno.test("item novo do pedido antigo do Champions desmembra e cria a solicitacao do item", async () => {
  const { client, chamadas, linhas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000401" } }],
    existentePorItem: null,
  });
  const p = payload({
    source: "promo_champions",
    os_id: PEDIDO_CHAMPIONS,
    champions_pedido_id: PEDIDO_CHAMPIONS,
    champions_item_id: ITEM_CHAMPIONS,
  });

  const r = await createSolicitacao(client, p, TENANT);

  assertEquals({ id: r.id, numero: r.numero }, { id: "sol-nova", numero: "SOL-000401" });
  assertEquals(chamadas.insert, 1);
  assertEquals(linhas[0].external_ref, `${PEDIDO_CHAMPIONS}:${ITEM_CHAMPIONS}`);
});

Deno.test("nome do solicitante vira vendedor da linha no Champions", async () => {
  const { client, linhas } = fakeAdmin({
    inserts: [{ data: { id: "sol-nova", numero: "SOL-000302" } }],
  });

  const p = payload();
  p.solicitante_email = "vendas@promo.com";
  await createSolicitacao(client, p, TENANT, null, "Equipe Vendas");

  assertEquals(linhas[0].vendedor_email, "vendas@promo.com");
  assertEquals(linhas[0].vendedor_nome, "Equipe Vendas");
});