/**
 * Uma compra por item do pedido, venha do vendedor (Champions) ou do Design, em qualquer
 * ordem. O banco e falso, mas guarda as linhas e recusa como o indice unico de verdade
 * (`uq_solicitacoes_item_papel` e o do `external_ref`).
 */
import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { entregar } from "./entrega.ts";
import { type OsPayload, OsPayloadError } from "./mapping.ts";

const PEDIDO = "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10";
const ITEM = "e21a7c34-0000-4000-8000-000000000077";
const OS = "8a1b0f43-2c1e-4d5a-9f77-1c2d3e4f5a6b";
const TENANT = "11111111-1111-4111-8111-111111111111";
const base = { os_number: "1234", produto: "Caneca", quantidade: 100, champions_pedido_id: PEDIDO, champions_item_id: ITEM };
const pedido = (over: Partial<OsPayload> = {}): OsPayload => ({ ...base, source: "promo_champions", os_id: ITEM, ...over });
const os = (over: Partial<OsPayload> = {}): OsPayload => ({ ...base, source: "promo_design", os_id: OS, ...over });

type Linha = Record<string, unknown>;

function banco(opcoes: { lidasAntesDeGravar?: number; leituraFalha?: boolean; avisoFalha?: boolean } = {}) {
  const linhas: Linha[] = [];
  const avisos: Linha[] = [];
  let cegas = opcoes.lidasAntesDeGravar ?? 0;
  const ok = { data: null, error: null };
  const solicitacoes = {
    insert: (l: Linha) => ({
      select: () => ({
        single: () => {
          const bate = (m: string) => Promise.resolve({ data: null, error: { code: "23505", message: `duplicate key value violates unique constraint "${m}"` } });
          if (l.champions_item_id && linhas.some((x) => x.champions_item_id === l.champions_item_id && x.papel_compra === l.papel_compra)) return bate("uq_solicitacoes_item_papel");
          if (linhas.some((x) => x.external_ref === l.external_ref)) return bate("idx_solicitacoes_external_ref");
          const nova: Linha = { ...l, id: `sol-${linhas.length + 1}`, numero: `SOL-${linhas.length + 1}` };
          linhas.push(nova);
          return Promise.resolve({ data: nova, error: null });
        },
      }),
    }),
    select: () => ({
      eq: (col: string, v: unknown) => ({ maybeSingle: () => Promise.resolve({ data: linhas.find((x) => x[col] === v) ?? null, error: null }) }),
      or: (filtro: string) => ({
        order: () => {
          if (opcoes.leituraFalha) return Promise.resolve({ data: null, error: { message: "banco fora" } });
          // Leitura feita antes de a outra origem gravar.
          if (cegas > 0) {
            cegas -= 1;
            return Promise.resolve({ data: [], error: null });
          }
          return Promise.resolve({ data: linhas.filter((x) => filtro.split(",").some((f) => f === `champions_item_id.eq.${x.champions_item_id}` || f === `external_ref.eq.${x.external_ref}`)), error: null });
        },
      }),
    }),
    update: (mudanca: Linha) => {
      const filtros: Array<[string, unknown]> = [];
      const q = {
        eq: (c: string, v: unknown) => {
          filtros.push([c, v]);
          return q;
        },
        then: (fim: (r: typeof ok) => unknown) => {
          for (const x of linhas) if (filtros.every(([c, v]) => x[c] === v)) Object.assign(x, mudanca);
          return Promise.resolve(ok).then(fim);
        },
      };
      return q;
    },
  };
  const outra = () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "in", "limit", "update", "upsert", "gte"]) q[m] = () => q;
    q.maybeSingle = () => Promise.resolve(ok);
    q.then = (fim: (r: typeof ok) => unknown) => Promise.resolve(ok).then(fim);
    return q;
  };
  const cliente = {
    rpc: () => Promise.resolve({ data: { repetido: false, criadas: ["t"] }, error: null }),
    from: (tabela: string) => {
      if (tabela === "solicitacoes") return solicitacoes;
      if (tabela === "user_tenants") {
        return { select: () => ({ eq: () => ({ in: () => Promise.resolve({ data: [{ user_id: "u1" }, { user_id: "u2" }], error: null }) }) }) };
      }
      if (tabela === "notifications") {
        return {
          insert: (l: Linha[]) => {
            if (opcoes.avisoFalha) return Promise.resolve({ data: null, error: { message: "sem aviso" } });
            avisos.push(...l);
            return Promise.resolve(ok);
          },
        };
      }
      return outra();
    },
  };
  return { cliente: cliente as unknown as SupabaseClient, linhas, avisos };
}
const enviar = (b: ReturnType<typeof banco>, p: OsPayload) => entregar(b.cliente, p, TENANT, { id: null, nome: null }, `receive-os-sync:os:${p.os_id}`);
const resumo = (b: ReturnType<typeof banco>) => b.linhas.map((l) => `${l.origem_sistema}/${l.papel_compra}`);

Deno.test("fabricado que ja vem gravado: a O.S. externa e a MESMA compra do pedido", async () => {
  for (const grupo_producao of ["fabricado_personalizado", "fabricado_liso"]) {
    const b = banco();
    const primeira = await enviar(b, pedido({ grupo_producao }));
    const segunda = await enviar(b, os({ execucao: "externa", tecnica: "Silk" }));
    assertEquals([segunda.id, segunda.ja_existia], [primeira.id, true], grupo_producao);
    assertEquals(resumo(b), ["promo_champions/principal"]);
    assertEquals(b.avisos.length, 2);
  }
});

Deno.test("pedido sem o grupo de producao: na duvida nao compra de novo, e avisa quem compra", async () => {
  const b = banco();
  await enviar(b, pedido());
  const r = await enviar(b, os({ execucao: "externa" }));
  assertEquals(r.ja_existia, true);
  assertEquals(resumo(b), ["promo_champions/principal"]);
  assertEquals(b.avisos.map((a) => a.user_id), ["u1", "u2"]);
  assertEquals(String(b.avisos[0].message).includes("abra a solicitação da gravação"), true);
  assertEquals(String(b.linhas[0].observacoes).includes(OS), true);
});

Deno.test("reenvio da mesma O.S. nao avisa de novo", async () => {
  const b = banco();
  await enviar(b, pedido());
  await enviar(b, os({ execucao: "externa" }));
  await enviar(b, os({ execucao: "externa" }));
  assertEquals(b.avisos.length, 2);
  assertEquals(String(b.linhas[0].observacoes).split(OS).length - 1, 1);
});

Deno.test("liso com gravacao fora: sao duas compras, uma de cada", async () => {
  const b = banco();
  await enviar(b, pedido({ grupo_producao: "gravacao_externa" }));
  const r = await enviar(b, os({ execucao: "externa" }));
  assertEquals(r.ja_existia, false);
  assertEquals(resumo(b), ["promo_champions/principal", "promo_design/gravacao"]);
  assertEquals(String(b.linhas[1].titulo).startsWith("Gravação externa p/ OS 1234"), true);
  const outraOs = await enviar(b, os({ execucao: "externa", os_id: "8a1b0f43-2c1e-4d5a-9f77-000000000002" }));
  assertEquals([outraOs.id, outraOs.ja_existia], [r.id, true]);
  assertEquals(b.linhas.length, 2);
});

Deno.test("gravacao feita no Fast nao abre compra, mesmo com o pedido marcado como externa", async () => {
  const b = banco();
  await enviar(b, pedido({ grupo_producao: "gravacao_externa" }));
  assertEquals((await enviar(b, os({ execucao: "interna" }))).ja_existia, true);
  assertEquals((await enviar(b, os({ os_id: "8a1b0f43-2c1e-4d5a-9f77-000000000003" }))).ja_existia, true);
  assertEquals(b.linhas.length, 1);
});

Deno.test("a O.S. chega antes do pedido: o pedido recebe a compra que ja existe", async () => {
  for (const execucao of ["interna", "externa"]) {
    const b = banco();
    const primeira = await enviar(b, os({ execucao }));
    const segunda = await enviar(b, pedido({ grupo_producao: "fabricado_personalizado" }));
    assertEquals([segunda.id, segunda.ja_existia], [primeira.id, true], execucao);
    assertEquals(resumo(b), ["promo_design/principal"]);
  }
});

Deno.test("liso com gravacao fora, na ordem trocada: termina igual a ordem certa", async () => {
  const b = banco();
  await enviar(b, os({ execucao: "externa" }));
  const r = await enviar(b, pedido({ grupo_producao: "gravacao_externa" }));
  assertEquals(r.ja_existia, false);
  assertEquals(resumo(b).sort(), ["promo_champions/principal", "promo_design/gravacao"]);
  assertEquals((await enviar(b, pedido({ grupo_producao: "gravacao_externa" }))).id, r.id);
  assertEquals(b.linhas.length, 2);
});

Deno.test("O.S. interna antes do pedido nunca vira gravacao externa", async () => {
  const b = banco();
  await enviar(b, os({ execucao: "interna" }));
  assertEquals((await enviar(b, pedido({ grupo_producao: "gravacao_externa" }))).ja_existia, true);
  assertEquals(resumo(b), ["promo_design/principal"]);
});

Deno.test("as duas origens ao mesmo tempo: o indice recusa e a segunda recebe a primeira", async () => {
  // A segunda leu antes de a primeira gravar.
  for (const [a, z] of [[pedido(), os({ execucao: "externa" })], [os({ execucao: "externa" }), pedido()]]) {
    const b = banco({ lidasAntesDeGravar: 2 });
    const primeira = await enviar(b, a);
    const segunda = await enviar(b, z);
    assertEquals([segunda.id, segunda.ja_existia], [primeira.id, true]);
    assertEquals(b.linhas.length, 1);
  }
  const b = banco({ lidasAntesDeGravar: 2 });
  await enviar(b, pedido({ grupo_producao: "gravacao_externa" }));
  await enviar(b, os({ execucao: "externa" }));
  assertEquals(resumo(b), ["promo_champions/principal", "promo_design/gravacao"]);
});

Deno.test("solicitacao antiga, so com a referencia do item, tambem conta", async () => {
  const b = banco();
  b.linhas.push({ id: "sol-velha", numero: "SOL-0", external_ref: ITEM, champions_item_id: null, papel_compra: "principal", origem_sistema: null, observacoes: null });
  assertEquals((await enviar(b, os({ execucao: "externa" }))).id, "sol-velha");
  assertEquals(b.linhas.length, 1);
});

Deno.test("sem conseguir ler o que ja existe, nao compra: a origem tenta de novo", async () => {
  const b = banco({ leituraFalha: true });
  await assertRejects(() => enviar(b, pedido()), Error, "compras do item: banco fora");
  assertEquals(b.linhas.length, 0);
});

Deno.test("aviso que falha nao derruba a entrega, e o reenvio tenta avisar de novo", async () => {
  const b = banco({ avisoFalha: true });
  await enviar(b, pedido());
  assertEquals((await enviar(b, os({ execucao: "externa" }))).ja_existia, true);
  assertEquals(String(b.linhas[0].observacoes).includes(OS), false);
});

Deno.test("O.S. do Design sem o item do pedido e recusada", async () => {
  for (const campo of ["champions_pedido_id", "champions_item_id"]) {
    for (const valor of [undefined, "PED-7"]) {
      const b = banco();
      const e = await assertRejects(() => enviar(b, os({ [campo]: valor })), OsPayloadError);
      assertEquals(e.field, campo);
      assertEquals(b.linhas.length, 0);
    }
  }
});

Deno.test("itens diferentes do mesmo pedido seguem separados", async () => {
  const b = banco();
  const outro = "e21a7c34-0000-4000-8000-000000000078";
  await enviar(b, pedido());
  assertEquals((await enviar(b, pedido({ os_id: outro, champions_item_id: outro }))).ja_existia, false);
  assertEquals(b.linhas.length, 2);
});
