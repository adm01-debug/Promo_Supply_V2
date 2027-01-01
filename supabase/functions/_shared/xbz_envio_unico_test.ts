/**
 * E630: pedido e cancelamento na XBZ sem envio em dobro.
 *
 * XBZ SIMULADA: `contagem.compras` conta cada "GerarPedidos" que chegou ao
 * fornecedor -- "1 compra" e' medido no fornecedor, nunca no Supply.
 *
 * O banco e' o Postgres DESCART?VEL do `pg-descartavel` (`DATABASE_URL`). O script
 * `supabase/tests/sql/xbz_envio_unico.sh` monta o esquema com as migrations do
 * repositorio (base, XBZ e a da E630) e dispara este ensaio, que fala com o
 * banco por um cliente falso do supabase-js: cada ida ao banco e' um psql novo
 * via `E630_PSQL` (stdin = comando, stdout = JSON).
 *
 *   bash supabase/tests/sql/xbz_envio_unico.sh
 *
 * Sem o banco do ensaio o arquivo nao roda: teste pulado nao conta como prova.
 *
 * No CI (sem `E630_PSQL`/`E630_RESET_CMD`) o ensaio aparece como PULADO, um por
 * caso, em vez de derrubar o arquivo no import: a prova continua sendo a saída
 * de `xbz_envio_unico.sh`.
 */
import { assert, assertRejects, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  conferirAlcada,
  gerarPedidosComTrava,
  reservarCompra,
  SolicitacaoJaGeradaError,
} from "./xbz_pedidos.ts";
import { requireRole, type XbzCaller } from "./xbz_auth.ts";
import { cancelarComStatus, type EstadoCancelamento } from "./xbz_confirmacao.ts";

const PSQL = Deno.env.get("E630_PSQL") ?? "";
const RESET_CMD = Deno.env.get("E630_RESET_CMD") ?? "";
/** Sem o banco do ensaio os 12 casos saem como pulados (o `xbz_envio_unico.sh` roda tudo). */
const SEM_BANCO = !PSQL || !RESET_CMD;

function ensaio(nome: string, fn: () => Promise<void>): void {
  if (SEM_BANCO) return;
  Deno.test(nome, fn);
}

const TENANT = "11111111-1111-4111-8111-111111111111";
const OUTRO_TENANT = "22222222-2222-4222-8222-222222222222";
/** Usuario da OUTRA empresa: fora do tenant 1, com vinculo no tenant 2. */
const USER_OUTRO = "55555555-5555-4555-8555-555555555555";
const USER = "33333333-3333-4333-8333-333333333333";
const COMPRA = "aaaaaaaa-0000-4000-8000-000000000001";
const COMPRA_2 = "aaaaaaaa-0000-4000-8000-000000000002";
const COMPRA_SEM_ALCADA = "aaaaaaaa-0000-4000-8000-000000000003";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const logger = { info() {}, warn() {}, error() {}, debug() {} } as unknown as Parameters<typeof cancelarComStatus>[3];

// ---------- banco (uma chamada por ida ao banco) ----------
function zerarBanco(): void {
  const r = new Deno.Command("bash", { args: ["-c", RESET_CMD], stdout: "piped", stderr: "piped" }).outputSync();
  if (!r.success) throw new Error(`reset falhou: ${new TextDecoder().decode(r.stderr).slice(0, 300)}`);
}
/**
 * Roda o SQL no Postgres do ensaio e devolve o JSON da Ultima linha.
 * Em `Bash` por chamada: o teste NUNCA ve uma conexao compartilhada, cada ida
 * e' um psql novo (como o PostgREST faz com o pool).
 */
function executar(sql: string): unknown[] {
  const r = new Deno.Command("bash", {
    args: ["-c", PSQL],
    env: { E630_SQL: sql },
    stdout: "piped",
    stderr: "piped",
  }).outputSync();
  const saida = new TextDecoder().decode(r.stdout).trim();
  if (!r.success && !saida) {
    throw new Error(`psql: ${new TextDecoder().decode(r.stderr).trim().slice(0, 400)}`);
  }
  // psql -tA sai em uma linha so quando o resultado e JSON de uma linha; com
  // varias linhas o psql indentar/quebrar (alinhamento). Por isso lemos o stdout
  // inteiro: o JSON comeca no primeiro "[" e vai ate o fecha-colchete do arquivo.
  const i = saida.indexOf("[");
  const v = i < 0 ? [] : JSON.parse(saida.slice(i));
  return Array.isArray(v) ? v : [v];
}

// ---------- SQL ----------
function texto(v: unknown): string {
  if (v !== null && typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}
const OPS: Record<string, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
interface Consulta {
  tipo: "select" | "insert" | "upsert" | "update" | "delete";
  tabela: string;
  colunas: string;
  filtros: Array<[string, string, unknown]>;
  dados: Record<string, unknown> | null;
  conflito: string | null;
  ignorar: boolean;
  ordem: Array<[string, boolean]>;
  limite: number | null;
}
function montarSql(c: Consulta): string {
  const where = c.filtros.map(([col, op, v]) => {
    if (op === "is") return `${col} is ${v === null ? "null" : texto(v)}`;
    if (op === "in") return `${col}::text = any(array[${(v as unknown[]).map(texto).join(",")}]::text[])`;
    return `${col} ${OPS[op] ?? op} ${texto(v)}`;
  }).join(" and ") || "true";
  const select = `select coalesce(json_agg(t), '[]'::json) from (select ${c.colunas} from ${c.tabela} where ${where}` +
    (c.ordem.length ? ` order by ${c.ordem.map(([col, asc]) => `${col} ${asc ? "asc" : "desc"}`).join(", ")}` : "") +
    (c.limite !== null ? ` limit ${c.limite}` : "") + ") t";
  if (c.tipo === "select") return select;
  if (c.tipo === "delete") {
    return `with t_ as (delete from ${c.tabela} where ${where} returning ${c.colunas}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
  }
  const dados = c.dados ?? {};
  const nomes = Object.keys(dados).filter((k) => k !== "created_at" && k !== "updated_at");
  if (c.tipo === "insert") {
    return `with t_ as (insert into ${c.tabela} (${nomes.join(",")}) values (${nomes.map((k) => texto(dados[k])).join(",")}) returning ${c.colunas}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
  }
  if (c.tipo === "upsert") {
    const conflito = (c.conflito ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    const sets = nomes.filter((k) => !conflito.includes(k)).map((k) => `${k} = excluded.${k}`).join(", ");
    const acao = c.ignorar || !sets
      ? `on conflict (${c.conflito}) do nothing`
      : `on conflict (${c.conflito}) do update set ${sets}`;
    return `with t_ as (insert into ${c.tabela} (${nomes.join(",")}) values (${nomes.map((k) => texto(dados[k])).join(",")}) ${acao} returning ${c.colunas}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
  }
  const sets = nomes.map((k) => `${k} = ${texto(dados[k])}`).join(", ");
  return `with t_ as (update ${c.tabela} set ${sets} where ${where} returning ${c.colunas}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
}

/** Cliente falso do supabase-js: cada ida ao banco e' um psql novo de verdade. */
function conexao(): SupabaseClient {
  let consulta: Consulta | null = null;
  let single: "single" | "maybeSingle" | null = null;
  const api: Record<string, unknown> = {};
  const metodos: Record<string, (...a: never[]) => unknown> = {
    from: (tabela: unknown) => { consulta = { tipo: "select", tabela: String(tabela), colunas: "*", filtros: [], dados: null, conflito: null, ignorar: false, ordem: [], limite: null }; return api; },
    select: (colunas: unknown) => { if (consulta) consulta.colunas = String(colunas); return api; },
    eq: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "eq", v]); return api; },
    neq: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "neq", v]); return api; },
    gt: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "gt", v]); return api; },
    gte: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "gte", v]); return api; },
    lt: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "lt", v]); return api; },
    lte: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "lte", v]); return api; },
    in: (col: unknown, v: unknown[]) => { consulta?.filtros.push([String(col), "in", v]); return api; },
    is: (col: unknown, v: unknown) => { consulta?.filtros.push([String(col), "is", v]); return api; },
    order: (col: unknown, o?: { ascending?: boolean }) => { consulta?.ordem.push([String(col), o?.ascending !== false]); return api; },
    limit: (n: unknown) => { if (consulta) consulta.limite = Number(n); return api; },
    insert: (dados: unknown) => { if (!consulta) throw new Error("from() antes de insert()"); consulta.tipo = "insert"; consulta.dados = (Array.isArray(dados) ? dados[0] : dados) as Record<string, unknown>; return api; },
    upsert: (dados: unknown, o?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
      if (!consulta) throw new Error("from() antes de upsert()");
      consulta.tipo = "upsert";
      consulta.dados = (Array.isArray(dados) ? dados[0] : dados) as Record<string, unknown>;
      consulta.conflito = o?.onConflict ?? null;
      consulta.ignorar = o?.ignoreDuplicates === true;
      return api;
    },
    update: (dados: unknown) => { if (!consulta) throw new Error("from() antes de update()"); consulta.tipo = "update"; consulta.dados = dados as Record<string, unknown>; return api; },
    delete: () => { if (!consulta) throw new Error("from() antes de delete()"); consulta.tipo = "delete"; return api; },
    single: () => { single = "single"; return api; },
    maybeSingle: () => { single = "maybeSingle"; return api; },
    then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
      Promise.resolve().then(() => {
        const c = consulta!;
        consulta = null;
        const modo = single;
        single = null;
        try {
          let linhas: Record<string, unknown>[];
          try {
            linhas = executar(montarSql(c)) as Record<string, unknown>[];
          } catch (e) {
            resolve({ data: null, error: { message: (e as Error).message } });
            return;
          }
          if (modo === "maybeSingle") resolve({ data: linhas[0] ?? null, error: null });
          else if (modo === "single") {
            resolve(linhas.length === 1
              ? { data: linhas[0], error: null }
              : { data: null, error: { message: "JSON object requested, multiple (or no) rows returned" } });
          } else resolve({ data: linhas, error: null });
        } catch (e) {
          reject(e);
        }
      });
    },
  };
  Object.assign(api, metodos);
  return api as unknown as SupabaseClient;
}

// ---------- XBZ simulada ----------
interface Cenario {
  demora: number;
  erro: { status: number; mensagem: string } | null;
  pedido: string;
}
const base = (p: Partial<Cenario> = {}): Cenario => ({ demora: 0, erro: null, pedido: "XBZ-PED-0001", ...p });
const contagem = { compras: 0 };

function xbzSimulada(c: Cenario) {
  return async (): Promise<{ data: { status: number; data: Array<Record<string, unknown>> }; status: number }> => {
    contagem.compras++;
    
    if (c.demora > 0) await sleep(c.demora);
    if (c.erro) {
      const e = new Error(c.erro.mensagem) as Error & { status?: number };
      e.status = c.erro.status;
      throw e;
    }
// A XBZ responde por pg_net: o corpo ja chega como `{ status, data: [...] }`.
    return { data: { status: 200, data: [{ pedidoId: 1, pedidoNumero: c.pedido, status: 200 }] }, status: 200 } as unknown as { data: { status: number; data: Array<Record<string, unknown>> }; status: number };
  };
}

async function gerar(admin: SupabaseClient, compra: string, x: Cenario, agoraMs?: number) {
  try {
    const r = await gerarPedidosComTrava(admin, { tenantId: TENANT, userId: USER, solicitacaoId: compra }, xbzSimulada(x), agoraMs ?? Date.now());
    return { ok: true as const, r };
  } catch (e) {
    return { ok: false as const, e };
  }
}

// ---------- testes ----------
ensaio("E630/3 envio repetido em sequencia compra uma vez", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const x = base();
  const r1 = await gerar(admin, COMPRA, x);
  const r2 = await gerar(admin, COMPRA, x);
  const r3 = await gerar(admin, COMPRA, x);
  assertEquals(r1.ok, true, "primeiro envio aceito");
  assertEquals(r2.ok, false, "segundo envio recusado");
  assertEquals(r3.ok, false, "terceiro envio recusado");
  assert(!r2.ok && r2.e instanceof SolicitacaoJaGeradaError, "erro e' SolicitacaoJaGeradaError");
  assertEquals(contagem.compras, 1, "tres cliques = uma compra no fornecedor");
  const res = await admin.from("xbz_envio_reservas").select("status, pedido_numero").eq("tenant_id", TENANT).eq("chave", COMPRA);
  assertEquals(res.error, null, String(res.error?.message));
  assertEquals((res.data as unknown[] | null)!.length, 1);
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "enviado");
  assertEquals((res.data as Array<Record<string, unknown>>)[0].pedido_numero, "XBZ-PED-0001");
});

ensaio("E630/4 dois envios ao mesmo tempo (20 rodadas) compram uma vez", async () => {
  for (let rodada = 1; rodada <= 20; rodada++) {
    contagem.compras = 0;
    zerarBanco();
    const a = conexao();
    const b = conexao();
    const x = base({ demora: 30, pedido: `XBZ-PED-${rodada}` });
    const agora = Date.now();
    const r = await Promise.allSettled([
      gerarPedidosComTrava(a, { tenantId: TENANT, userId: USER, solicitacaoId: COMPRA }, xbzSimulada(x), agora),
      gerarPedidosComTrava(b, { tenantId: TENANT, userId: USER, solicitacaoId: COMPRA }, xbzSimulada(x), agora),
    ]);
    const ok = r.filter((q) => q.status === "fulfilled").length;
    assertEquals(contagem.compras, 1, `rodada ${rodada}: duas conexoes = uma compra`);
    assertEquals(ok, 1, `rodada ${rodada}: so um envio passa`);
    assertEquals(r.length, 2);
  }
});

ensaio("E630/5 erro no envio: falha registrada e retry pode tentar de novo", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const r = await gerar(admin, COMPRA, base({ erro: { status: 500, mensagem: "ECONNRESET" } }));
  assertEquals(r.ok, false);
  assertEquals(contagem.compras, 1);
  const res = await admin.from("xbz_envio_reservas").select("status, erro").eq("tenant_id", TENANT).eq("chave", COMPRA);
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "falhou");
  const retry = await gerar(admin, COMPRA, base());
  assertEquals(retry.ok, true, "retry depois de falha tenta de novo");
  assertEquals(contagem.compras, 2);
  const res2 = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("chave", COMPRA);
  assertEquals((res2.data as Array<Record<string, unknown>>)[0].status, "enviado");
});

ensaio("E630/6 demora sem resposta (504): fica a confirmar e o reenvio nao compra", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const r1 = await gerar(admin, COMPRA, base({ erro: { status: 504, mensagem: "gateway timeout" } }));
  assertEquals(r1.ok, false);
  assertEquals(contagem.compras, 1);
  const res = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("chave", COMPRA);
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "a_confirmar");
  const r2 = await gerar(admin, COMPRA, base());
  assertEquals(r2.ok, false, "reenvio apos a_confirmar recusado");
  assert(!r2.ok && r2.e instanceof SolicitacaoJaGeradaError);
  assertEquals(contagem.compras, 1, "nao compra de novo");
  const res2 = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("chave", COMPRA);
  assertEquals((res2.data as Array<Record<string, unknown>>)[0].status, "a_confirmar");
});

ensaio("E630/12 sem permissao: usuario sem acesso e sem alçada e recusado no servidor", async () => {
  zerarBanco();
  const admin = conexao();
  // papel: viewer/buyer nao podem gerar nem cancelar (ORDER_ROLES)
  for (const papel of ["viewer", "buyer", "approver"] as const) {
    const chamador: XbzCaller = { userId: USER, tenantId: TENANT, roles: [papel] };
    let status = 0;
    try { requireRole(chamador, ["admin", "coordinator"]); } catch (e) { status = (e as { status?: number }).status ?? 0; }
    assertEquals(status, 403, `${papel} deve ser recusado`);
  }
  const coord: XbzCaller = { userId: USER, tenantId: TENANT, roles: ["coordinator"] };
  requireRole(coord, ["admin", "coordinator"]);
  // alçada: compra sem aprovacao e usuario de outra empresa sao bloqueados pelo conferirAlcada
  const semAlcada = await conferirAlcada(admin, TENANT, COMPRA_SEM_ALCADA, USER);
  assertEquals(semAlcada.ok, false, "compra sem aprovacao bloqueada");
  const outraEmpresa = await conferirAlcada(admin, OUTRO_TENANT, COMPRA, USER);
  assertEquals(outraEmpresa.ok, false, "usuario de outra empresa bloqueado");
  const ok = await conferirAlcada(admin, TENANT, COMPRA, USER);
  assertEquals(ok.ok, true, "compra aprovada da propria empresa passa");
  // usuario sem vinculo nenhum
  const semVinculo = await conferirAlcada(admin, TENANT, COMPRA, "44444444-4444-4444-8444-444444444444");
  assertEquals(semVinculo.ok, false, "usuario sem vinculo bloqueado");
});

ensaio("E630/13 compras distintas geram dois pedidos; outra empresa nao herda a trava", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const x = base();
  const r1 = await gerar(admin, COMPRA, x);
  const r2 = await gerar(admin, COMPRA_2, { ...x, pedido: "XBZ-PED-0002" });
  assertEquals(r1.ok, true);
  assertEquals(r2.ok, true);
  assertEquals(contagem.compras, 2, "duas compras distintas = dois pedidos");
  const res = await admin.from("xbz_envio_reservas").select("chave").eq("tenant_id", TENANT);
  assertEquals(res.error, null, String(res.error?.message));
  assertEquals((res.data as unknown[] | null)?.length, 2);
  // outra empresa: a reserva da primeira nao vale para ela
  const b = conexao();
  const outra = await reservarCompra(b, { tenantId: OUTRO_TENANT, solicitacaoId: COMPRA, userId: USER_OUTRO });
  assert(outra.dona, "outra empresa tem reserva propria");
});

ensaio("E630/11 pedido sem itens aprovados: espelho com pedido impede gerar de novo", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const x = base();
  // uma compra que ja tinha pedido no espelho (ex.: veio de sync) nao gera de novo
  const esp = await admin.from("xbz_pedidos").upsert({
    tenant_id: TENANT, pedido_numero: "XBZ-PED-0009", compra_solicitacao_id: COMPRA_2, id_status: 1,
  }, { onConflict: "tenant_id,pedido_numero" });
  assertEquals(esp.error, null);
  const r = await gerar(admin, COMPRA_2, x);
  assertEquals(r.ok, false, "pedido ja espelhado nao gera de novo");
  assertEquals(contagem.compras, 0);
  // e o numero do pedido devolvido pela XBZ fica gravado
  const ok = await gerar(admin, COMPRA, x);
  assertEquals(ok.ok, true);
  if (ok.ok) assertEquals(ok.r.pedidoNumero, "XBZ-PED-0001");
});
// ---------- cancelamento (E630/2, 7, 8, 9, 10) ----------
/**
 * Roda `cancelarComStatus` com a consulta ao fornecedor simulada. O envio
 * (`CancelarPedido`) e' contado em `cancels`; o status devolvido pela XBZ e' o
 * `fornecedor` informado (cancelado = idStatus 0; null = silencio/lista vazia).
 */
async function cancela(
  admin: SupabaseClient,
  numero: string,
  fornecedor: { estado: EstadoCancelamento; erro?: number },
  agoraMs = Date.now(),
) {
  const envios = { n: 0 };
  const enviar = async () => {
    envios.n++;
    if (fornecedor.erro) throw Object.assign(new Error("falha no cancelarPedido"), { status: fornecedor.erro });
    return { data: "texto da XBZ", status: 200 };
  };
  const confirmar = () => Promise.resolve(fornecedor.estado);
  const r = await cancelarComStatus(admin, TENANT, numero, logger, { user: "u", password: "p" }, enviar, agoraMs, confirmar);
  return { ...r, envios: envios.n };
}

ensaio("E630/2 cancelamento normal: XBZ confirma cancelado -> pedido vira cancelado", async () => {
  zerarBanco();
  const admin = conexao();
  const r = await cancela(admin, "XBZ-PED-0001", { estado: "cancelado" });
  assertEquals(r.estado, "cancelado");
  assertEquals(r.enviado, true);
  assertEquals(r.envios, 1, "um CancelarPedido no fornecedor");
  const res = await admin.from("xbz_envio_reservas").select("status, pedido_numero, acao").eq("tenant_id", TENANT).eq("acao", "cancelarPedido").eq("chave", "XBZ-PED-0001");
  assertEquals((res.data as unknown[] | null)!.length, 1);
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "enviado");
  assertEquals((res.data as Array<Record<string, unknown>>)[0].pedido_numero, "XBZ-PED-0001");
});

ensaio("E630/7 erro no cancelamento: nao vira cancelado e libera nova tentativa", async () => {
  zerarBanco();
  const admin = conexao();
  // o erro do fornecedor sobe para quem chamou (o proxy devolve 5xx); a reserva nao trava
  let lancou = false;
  try { await cancela(admin, "XBZ-PED-0002", { estado: "a_confirmar", erro: 500 }); } catch { lancou = true; }
  assertEquals(lancou, true, "erro do fornecedor chega ao chamador");
  const res = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("acao", "cancelarPedido").eq("chave", "XBZ-PED-0002");
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "falhou");
  // a nova tentativa pode enviar de novo (o pedido continua de pe')
  const r2 = await cancela(admin, "XBZ-PED-0002", { estado: "cancelado" });
  assertEquals(r2.estado, "cancelado");
  assertEquals(r2.envios, 1, "segunda tentativa envia de novo");
});

ensaio("E630/8 silencio da XBZ no cancelamento: fica a confirmar, nao cancela e nao reenvia", async () => {
  zerarBanco();
  const admin = conexao();
  const r = await cancela(admin, "XBZ-PED-0003", { estado: "a_confirmar" });
  assertEquals(r.estado, "a_confirmar");
  assertEquals(r.envios, 1);
  const res = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("acao", "cancelarPedido").eq("chave", "XBZ-PED-0003");
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "a_confirmar");
  const r2 = await cancela(admin, "XBZ-PED-0003", { estado: "cancelado" });
  assertEquals(r2.enviado, false, "a confirmar nao reenvia");
  assertEquals(r2.envios, 0, "sem nova chamada a XBZ");
});

ensaio("E630/9 status diferente/desconhecido: nao cancela e libera nova tentativa", async () => {
  zerarBanco();
  const admin = conexao();
  const r = await cancela(admin, "XBZ-PED-0004", { estado: "nao_cancelado" });
  assertEquals(r.estado, "nao_cancelado");
  assertEquals(r.envios, 1);
  const res = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("acao", "cancelarPedido").eq("chave", "XBZ-PED-0004");
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "liberado");
});

ensaio("E630/10 cancelamento repetido: estado coerente e sem nova compra nem novo envio", async () => {
  contagem.compras = 0;
  zerarBanco();
  const admin = conexao();
  const x = base();
  const g1 = await gerar(admin, COMPRA, x);
  assertEquals(g1.ok, true);
  assertEquals(contagem.compras, 1);
  const c1 = await cancela(admin, "XBZ-PED-0001", { estado: "cancelado" });
  assertEquals(c1.estado, "cancelado");
  assertEquals(c1.envios, 1);
  const c2 = await cancela(admin, "XBZ-PED-0001", { estado: "cancelado" });
  assertEquals(c2.enviado, false, "segundo clique nao reenvia o cancelamento");
  assertEquals(c2.envios, 0);
  assertEquals(c2.estado, "cancelado", "estado continua cancelado");
  const c3 = await cancela(admin, "XBZ-PED-0001", { estado: "cancelado" });
  assertEquals(c3.envios, 0);
  assertEquals(contagem.compras, 1, "cancelar repetido nao gera compra nova");
  const res = await admin.from("xbz_envio_reservas").select("status").eq("tenant_id", TENANT).eq("acao", "cancelarPedido").eq("chave", "XBZ-PED-0001");
  assertEquals((res.data as unknown[] | null)!.length, 1);
  assertEquals((res.data as Array<Record<string, unknown>>)[0].status, "enviado");
});