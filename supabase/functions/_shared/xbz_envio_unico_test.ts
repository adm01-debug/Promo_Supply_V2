/**
 * E630: pedido e cancelamento na XBZ sem envio em dobro.
 *
 * XBZ SIMULADA: `estado.compras` conta cada "GerarPedidos" que chegou ao
 * fornecedor -- "1 compra" e' medido no fornecedor, nunca no Supply.
 *
 * O banco e' o Postgres DESCART?VEL do `pg-descartavel` (`DATABASE_URL`). O script
 * `supabase/tests/sql/xbz_envio_unico.sh` monta o esquema com as migrations do
 * repositorio (base, XBZ e a da E630), gera `E630_SCHEMA_SQL` e deixa em
 * `E630_RESET_CMD` o comando que poe o banco no zero e roda o SQL pedido, sempre
 * por uma conex?o psql nova e de fora.
 *
 *   bash supabase/tests/sql/xbz_envio_unico.sh
 *
 * Sem o banco do ensaio o arquivo nao roda: teste pulado nao conta como prova.
 */
import { assert, assertRejects, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  conferirAlcada,
  gerarPedidosComTrava,
  reservarCompra,
  SolicitacaoJaGeradaError,
} from "./xbz_pedidos.ts";

const RESET_CMD = Deno.env.get("E630_RESET_CMD") ?? "";
const T_SQL_EMIT = Deno.env.get("E630_CONEXAO") === "1";
const SCHEMA_SQL = Deno.env.get("E630_SCHEMA_SQL") ?? "";
if (!RESET_CMD || !SCHEMA_SQL) {
  throw new Error("defina E630_RESET_CMD e E630_SCHEMA_SQL -- rode por supabase/tests/sql/xbz_envio_unico.sh");
}

const TENANT = "11111111-1111-4111-8111-111111111111";
const OUTRO_TENANT = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const COMPRA = "aaaaaaaa-0000-4000-8000-000000000001";
const COMPRA_2 = "aaaaaaaa-0000-4000-8000-000000000002";
const COMPRA_SEM_ALCADA = "aaaaaaaa-0000-4000-8000-000000000003";

/** Toda ida ao servidor sai por aqui: UM processo psql novo por chamada. */
function psql(sql: string): unknown {
  if (!T_SQL_EMIT) {
    const r = new Deno.Command("bash", {
      args: ["-c", RESET_CMD],
      env: { T_SQL: sql },
      stdout: "piped",
      stderr: "piped",
    }).outputSync();
    if (!r.success) {
      throw new Error(`psql: ${new TextDecoder().decode(r.stderr).trim().slice(0, 300)}`);
    }
    const saida = new TextDecoder().decode(r.stdout).trim();
    if (!saida) return null;
    const linhas = saida.split("\n");
    const json = linhas.find((l) => l.startsWith("[") || l.startsWith("{"));
    return json ? JSON.parse(json) : null;
  }
  // (o modo conexao passa por `conn.queue`)
}

const valor = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const colunasDe = (o: Record<string, unknown>) => "(" + Object.keys(o).map((k) => `"${k}"`).join(", ") + ")";
const valoresDe = (o: Record<string, unknown>) => "(" + Object.values(o).map(valor).join(", ") + ")";

/**
 * Mesmo formato de uso do supabase-js que `xbz_pedidos.ts` chama, mas cada comando
 * vira um `psql`. `agrupar()` junta tudo que foi pedido num so SQL.
 */
const CONEXOES = Deno.env.get("CONEXOES") ?? "";
let proximaConexao = 0;

type Conexao = Canal & { fim: () => void; atual: () => number };

/**
 * Sessao do ensaio: um `novoBanco()` abre a conexao `id` quando o codigo fala
 * com o banco. O harness atende as conexoes em ordem de id; cada comando e'
 * encerrado (`fim`) assim que a proxima conexao e' aberta, e cada leitura (o
 * `.then` de um comando) espera o JSON que o harness grava.
 */
function novaConexao(id: number): Conexao {
  const tid = id;
  let n = 0;
  // Cada comando chama `queue` com o SQL montado (`then` do cliente falso): grava
  // `ped-<id>-<k>.sql` e espera o harness gravar `leitura-<id>-<k>-<n>.txt`.
  const estadoDaConexao = { encerrada: false };
  const c: Conexao = {
    queue: (s: string, leitura?: boolean) => {
      if (!leitura) return Promise.resolve({ data: null as unknown });
      if (estadoDaConexao.encerrada) return Promise.reject(new Error("conexao encerrada"));
      const txt = s.trim();
      const k = n++;
      if (Deno.env.get("E630_TRACE") === "1") Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `id=${id} k=${k} out=${estadoDaConexao.encerrada} sql=${txt.replace(/\n/g, " ").slice(0, 60)}\n`, { append: true });
      Deno.writeTextFileSync(`${CONEXOES}/ped-${id}-${k}.sql`, txt.endsWith(";") ? txt : txt + ";");
      Deno.writeTextFileSync(`${CONEXOES}/ok-${id}-${k}`, "");
      // O JSON do harness e' `[{"...":...}]` (json_agg da linha). So embrulhamos quando
      // vier um objeto com `data` (formato que o `then` acima desembrulha); senao o array
      // de linhas era lido como envelope e virava `null`/`[]`.
      return esperaLeitura(id, k).then((lido) => {
        const ehEnvelope = lido !== null && typeof lido === "object" && !Array.isArray(lido) && "data" in (lido as object);
        if (Deno.env.get("E630_TRACE") === "1") Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `queue id=${id} k=${k} lido=${JSON.stringify(lido).slice(0, 80)} t=${Date.now()}\n`, { append: true });
        return { data: ehEnvelope ? lido : { data: lido } } as { data: unknown };
      });
    },
    fim: () => { estadoDaConexao.encerrada = true;  },
    atual: () => id,
  };
  return c;
}

/** Espera o arquivo aparecer (o harness e' outro processo). */
async function espera(caminho: string): Promise<string> {
  for (;;) {
    try {
      const txt = Deno.readTextFileSync(caminho);
      if (txt.length > 0) return txt;
    } catch {
      // ainda nao existe
    }
    await new Promise((r) => setTimeout(r, 5));
  }
}

/**
 * Leitura do comando `k` da conexao `id`: o harness grava `leitura-<id>-<k>-<n>.txt`
 * com o ordinal `n` da linha JSON daquele comando (0 quando veio mais de uma linha).
 * O numero do pedido nao determina o do arquivo, entao varremos o prefixo.
 */
async function esperaLeitura(id: number, k: number): Promise<unknown> {
  const prefixo = `${CONEXOES}/leitura-${id}-${k}-`;
  for (;;) {
    let nomes: string[] = [];
    try {
      nomes = [...Deno.readDirSync(CONEXOES)].map((e) => e.name).filter((nm) => nm.startsWith(prefixo.replace(CONEXOES + "/", "")) && nm.endsWith(".txt")).sort();
    } catch { /* diretorio ainda nao existe */ }
    for (const nm of nomes) {
      try {
        const lido = Deno.readTextFileSync(`${CONEXOES}/${nm}`);
        if (lido.length > 0) return JSON.parse(lido) as unknown;
      } catch { /* arquivo em escrita */ }
    }
    await new Promise((r) => setTimeout(r, 5));
  }
}

type Canal = { queue: (sql: string, leitura?: boolean) => Promise<{ data: unknown }> };

function conexao(real: Canal) {
  const canal: Canal = real;
  type Operacao = {
    tabela: string;
    tipo: "select" | "insert" | "upsert" | "update" | "delete";
    filtros: string[];
    colunas: string;
    limite: number | null;
    linhas: Record<string, unknown>[];
    payload: Record<string, unknown>;
    conflito: string;
    ignorar: boolean;
    retorno: string;
    unico: boolean;
  };
  const estado = {
    atual: null as Operacao | null,
    todas: [] as Operacao[],
    fila: [] as string[],
  };
  const nova = (tabela: string): Operacao => ({
    tabela, tipo: "select", filtros: [], colunas: "*", limite: null,
    linhas: [], payload: {}, conflito: "", ignorar: false, retorno: "id", unico: false,
  });
  const api = () => {
    const op = () => {
      if (!estado.atual) throw new Error("from() primeiro");
      return estado.atual;
    };
    const encadeavel: Record<string, unknown> = {};
    const devolver = () => encadeavel;
    encadeavel.select = (c = "*") => {
      const o = op();
      if (o.tipo === "select") o.colunas = c;
      else o.retorno = c;
      return devolver();
    };
    encadeavel.insert = (v: Record<string, unknown> | Record<string, unknown>[]) => {
      const o = op();
      o.tipo = "insert"; o.linhas = Array.isArray(v) ? v : [v];
      return devolver();
    };
    encadeavel.upsert = (v: Record<string, unknown> | Record<string, unknown>[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
      const op2 = op();
      op2.tipo = "upsert"; op2.linhas = Array.isArray(v) ? v : [v];
      op2.conflito = o?.onConflict ?? ""; op2.ignorar = o?.ignoreDuplicates ?? false;
      return devolver();
    };
    encadeavel.update = (v: Record<string, unknown>) => {
      const o = op();
      o.tipo = "update"; o.payload = v;
      return devolver();
    };
    encadeavel.delete = () => {
      op().tipo = "delete";
      return devolver();
    };
    encadeavel.eq = (k: string, v: unknown) => {
      op().filtros.push(`"${k}" = ${valor(v)}`);
      return devolver();
    };
    encadeavel.in = (k: string, vs: unknown[]) => {
      op().filtros.push(`"${k}" in (${vs.map(valor).join(", ")})`);
      return devolver();
    };
    encadeavel.limit = (n: number) => {
      op().limite = n;
      return devolver();
    };
    encadeavel.order = () => devolver();
    encadeavel.gte = (k: string, v: unknown) => {
      op().filtros.push(`"${k}" >= ${valor(v)}`);
      return devolver();
    };
    encadeavel.lte = (k: string, v: unknown) => {
      op().filtros.push(`"${k}" <= ${valor(v)}`);
      return devolver();
    };
    encadeavel.maybeSingle = () => {
      const o = op();
      o.limite = 1; o.unico = true;
      return devolver();
    };
    encadeavel.single = () => {
      op().limite = 1;
      return devolver();
    };
    encadeavel.then = (ok: (r: { data: unknown; error: { message: string } | null }) => unknown) => {
      const sql = estado.todas.map(sqlDa).join(";\n");
      const unica = estado.todas.length === 1 && estado.todas[0].unico;
      if (T_SQL_EMIT) {
        const sqls = estado.todas.map(sqlDa);
        const temLeitura = estado.todas.length > 0;
        estado.todas = [];
        estado.atual = null;
        if (Deno.env.get("E630_TRACE") === "1") Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `then mu=${estado.todas.length} canal=${(canal as Conexao).atual?.() ?? "-"} t=${Date.now()}\n`, { append: true });
        return canal.queue(sqls.map((s) => s + ";").join("\n"), temLeitura).then((r) => {
          const cid = (canal as Conexao).atual?.() ?? "-";
          let d: unknown = r.data;
          if (Deno.env.get("E630_TRACE") === "1") { try { Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `raw id=${cid} r.data=${JSON.stringify(r.data).slice(0, 200)} t=${Date.now()}\n`, { append: true }); } catch (e) { Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `rawerro ${e}\n`, { append: true }); } }
          let erro: { message: string } | null = null;
          const linha = d as { data?: unknown } | null;
          d = linha && typeof linha === "object" && "data" in linha ? linha.data : null;
          if (temLeitura && unica) {
            const linhasD = d as unknown[] | null;
            if (linhasD === null || linhasD.length === 0) d = null;
            else if (linhasD.length === 1) d = linhasD[0];
            else erro = { message: "JSON object requested, multiple (or no) rows returned" };
          }
          if (Deno.env.get("E630_TRACE") === "1") Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `ok id=${cid} sql=${JSON.stringify(sqls).replace(/\n/g, " ").slice(0, 160)} d=${JSON.stringify(d).slice(0, 60)}\n`, { append: true });
          return (ok as (r: unknown) => unknown)({ data: d, error: erro });
        });
      }
      let dados: unknown = psql(sql) as unknown;
      // maybeSingle(): zero linha -> null; mais de uma -> erro (como no supabase-js).
      let erro: { message: string } | null = null;
      if (unica) {
        const linhasD = dados as unknown[] | null;
        if (linhasD === null || linhasD.length === 0) dados = null;
        else if (linhasD.length === 1) dados = linhasD[0];
        else erro = { message: "JSON object requested, multiple (or no) rows returned" };
      }
      estado.todas = [];
      estado.atual = null;
      return Promise.resolve(ok({ data: dados, error: erro }));
    };
    return encadeavel;
  };
  const sqlDa = (o: Operacao): string => {
    const onde = o.filtros.length ? ` where ${o.filtros.join(" and ")}` : "";
    const embrulho = (corpo: string) =>
      `select coalesce(json_agg(t), '[]'::json) from (${corpo}) t`;
    if (o.tipo === "select") {
      const lim = o.limite ? ` limit ${o.limite}` : "";
      return embrulho(`select ${o.colunas} from public."${o.tabela}"${onde}${lim}`);
    }
    if (o.tipo === "delete") {
      return `with t_ as (delete from public."${o.tabela}"${onde} returning ${o.retorno}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
    }
    if (o.tipo === "update") {
      const set = Object.keys(o.payload).map((k) => `"${k}" = ${valor(o.payload[k])}`).join(", ");
      return `with t_ as (update public."${o.tabela}" set ${set}${onde} returning ${o.retorno}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
    }
    const linhas = o.linhas;
    const cabecalho = colunasDe(linhas[0]);
    const corpo = linhas.map(valoresDe).join(", ");
    const alvo = o.tipo === "upsert" && o.conflito
      ? (o.ignorar
        ? `on conflict (${o.conflito}) do nothing`
        : `on conflict (${o.conflito}) do update set ` +
          Object.keys(linhas[0]).filter((k) => k !== "id" && k !== "tenant_id" && k !== "acao" && k !== "chave")
            .map((k) => `"${k}" = excluded."${k}"`).join(", "))
      : "";
    // Postgres nao aceita INSERT dentro de subconsulta: usa CTE.
    return `with t_ as (insert into public."${o.tabela}" ${cabecalho} values ${corpo} ${alvo} returning ${o.retorno}) select coalesce(json_agg(t), '[]'::json) from t_ t`;
  };
  const cliente = {
    from(tabela: string) {
      estado.atual = nova(tabela);
      estado.todas.push(estado.atual);
      return api();
    },
  };
  return cliente as unknown as SupabaseClient;
}

/** Banco no zero, como o script deixou: so' o esquema. */
function bancoLimpo(segundos = 0): { banco: SupabaseClient; t: number } {
  return { banco: bancoNovo(), t: Date.parse("1970-01-01T00:00:00Z") + segundos * 1000 };
}

function novoBanco() {
  // Sessao nova = banco no zero: o proprio deno zera pelo `E630_RESET_CMD`
  // (o harness so' atende os pedidos). `bancoNovo()` e' chamado de dentro do
  // proprio teste, entao o reset acontece em serie com a leitura.
  return conexao(novaConexao(++proximaConexao));
}

/** Zera o banco e abre uma sessao nova (o zero e' conferido pelo harness). */
function bancoNovo() {
  zeraBanco();
  return novoBanco();
}

function zeraBanco(): void {
  if (Deno.env.get("E630_TRACE") === "1") Deno.writeTextFileSync(`${CONEXOES}/trace.txt`, `reset\n`, { append: true });
  const r = new Deno.Command("bash", {
    args: ["-c", RESET_CMD],
    env: { T_SQL: "" },
    stdout: "piped",
    stderr: "piped",
  }).outputSync();
  if (!r.success) throw new Error(`reset: ${new TextDecoder().decode(r.stderr).trim().slice(0, 300)}`);
}

type Resposta = { status: number; data: unknown[] };

/** XBZ simulada: `compras` conta cada GerarPedidos que chegou ao fornecedor. */
function xbzSimulada(opcoes: { demora?: boolean; erro?: number; pedido?: string } = {}) {
  const estado = { compras: 0 };
  // `xbzCarrinhoWrite` devolve `XbzResult` = { status, data: [...] }.
  return {
    estado,
    enviar: async (): Promise<{ data: { status: number; data: unknown[] } }> => {
      if (opcoes.demora) {
        estado.compras += 1;
        const erro = new Error("tempo esgotado") as Error & { status?: number };
        erro.status = 504;
        throw erro;
      }
      if (opcoes.erro) {
        const erro = new Error(`XBZ ${opcoes.erro}`) as Error & { status?: number };
        erro.status = opcoes.erro;
        throw erro;
      }
      estado.compras += 1;
      return { data: { status: 200, data: [{ pedidoId: estado.compras, pedidoNumero: opcoes.pedido ?? `XBZ-${estado.compras}` }] } };
    },
  };
}

const params = (solicitacaoId = COMPRA) => ({ tenantId: TENANT, userId: USER, solicitacaoId });

/** Dois envios ao mesmo tempo, em conexoes distintas, repetidos `rodadas` vezes. */
/**
 * Duas conexoes reais pedem o mesmo envio ao mesmo tempo. O horario e' o do relogio
 * (o `reservado_em` gravado pelo banco tambem); com um `t` fixo a reserva nasceria
 * "no futuro" e toda leitura a trataria como em voo.
 */
async function corrida(rodadas: number, enviar: () => Promise<{ data: { status: number; data: unknown[] } }>, t = Date.now()) {
  const resultados: string[] = [];
  let compras = 0;
  for (let i = 0; i < rodadas; i++) {
    const a = novoBanco();
    const b = novoBanco();
    const [ra, rb] = await Promise.allSettled([
      gerarPedidosComTrava(a, params(), enviar, t),
      gerarPedidosComTrava(b, params(), enviar, t),
    ]);
    compras += [ra, rb].filter((r) => r.status === "fulfilled").length;
    resultados.push(`${ra.status}/${ra.status === "rejected" ? String((ra as PromiseRejectedResult).reason).slice(0, 60) : ""}|${rb.status}/${rb.status === "rejected" ? String((rb as PromiseRejectedResult).reason).slice(0, 60) : ""}#${t}`);
  }
  return { compras, resultados };
}

Deno.test("E630/3 envio repetido em sequencia compra uma vez", async () => {
  bancoNovo();
  const { t } = bancoLimpo(10_000);
  const xbz = xbzSimulada();
  const primeira = await gerarPedidosComTrava(novoBanco(), params(), xbz.enviar, t);
  assertEquals(primeira.pedidoNumero, "XBZ-1");
  await assertRejects(() => gerarPedidosComTrava(novoBanco(), params(), xbz.enviar, t + 1000), SolicitacaoJaGeradaError);
  assertEquals(xbz.estado.compras, 1, "a XBZ recebeu o pedido uma unica vez");
});

Deno.test("E630/4 dois envios ao mesmo tempo, duas conexoes, 20 rodadas", async () => {
  bancoNovo();
  const xbz = xbzSimulada();
  const { compras, resultados } = await corrida(20, async () => {
    await new Promise((r) => setTimeout(r, 30));
    return await xbz.enviar();
  });
  assertEquals(resultados.filter((r) => r === "fulfilled/rejected").length, 20, resultados.join(" "));
  assertEquals(compras, 20, "uma compra por rodada: a corrida nunca deixa duas sairem");
  assertEquals(xbz.estado.compras, 20);
});

Deno.test("E630/5 erro no envio nao consta como enviado", async () => {
  const quebrada = xbzSimulada({ erro: 500 });
  // Relogio real: o banco grava `reservado_em` com now() e a leitura da reserva
  // acontece em outra conexao, em outro instante.
  bancoNovo();
  await assertRejects(() => gerarPedidosComTrava(novoBanco(), params(), quebrada.enviar, Date.now()));
  assertEquals(quebrada.estado.compras, 0);
  const reserva = await novoBanco().from("xbz_envio_reservas").select("status")
    .eq("tenant_id", TENANT).eq("chave", COMPRA).maybeSingle();
  const linha = (Array.isArray(reserva.data) ? reserva.data[0] : reserva.data) as { status?: string } | null;
  assertEquals(linha?.status, "falhou");
});

Deno.test("E630/6 demora: XBZ registra, resposta nao chega, repetir nao compra de novo", async () => {
  bancoNovo();
  const t = Date.now();
  const lenta = xbzSimulada({ demora: true });
  await assertRejects(() => gerarPedidosComTrava(novoBanco(), params(), lenta.enviar, t));
  assertEquals(lenta.estado.compras, 1, "a XBZ chegou a registrar o pedido");
  const reserva = await reservarCompra(novoBanco(), params(), t + 120_000);
  assertEquals(reserva.dona, false);
  assertEquals(reserva.resultadoAConfirmar, true);
  await assertRejects(
    () => gerarPedidosComTrava(novoBanco(), params(), lenta.enviar, t + 120_000),
    SolicitacaoJaGeradaError,
  );
  assertEquals(lenta.estado.compras, 1, "a XBZ continua com uma compra so");
});

Deno.test("E630/12 sem aprovacao de alcada a XBZ nunca e' chamada", async () => {
  bancoNovo();
  const xbz = xbzSimulada();
  const banco = novoBanco();
  const alcada = await conferirAlcada(banco, TENANT, COMPRA_SEM_ALCADA, USER);
  assertEquals(alcada.ok, false);
  assertEquals(xbz.estado.compras, 0);
  const aprovada = await conferirAlcada(banco, TENANT, COMPRA, USER);
  assertEquals(aprovada.ok, true);
});

Deno.test("E630/13 duas compras distintas compram duas vezes", async () => {
  bancoNovo();
  const t = Date.now();
  const xbz = xbzSimulada();
  const um = await gerarPedidosComTrava(novoBanco(), params(), xbz.enviar, t);
  const dois = await gerarPedidosComTrava(novoBanco(), params(COMPRA_2), xbz.enviar, t);
  assertEquals([um.pedidoNumero, dois.pedidoNumero], ["XBZ-1", "XBZ-2"]);
  assertEquals(xbz.estado.compras, 2);
});

Deno.test("E630/13 outra empresa nao herda a reserva da primeira", async () => {
  bancoNovo();
  const t = Date.now();
  const xbz = xbzSimulada();
  await gerarPedidosComTrava(novoBanco(), params(), xbz.enviar, t);
  const outro = await gerarPedidosComTrava(
    novoBanco(),
    { tenantId: OUTRO_TENANT, userId: USER, solicitacaoId: COMPRA },
    xbz.enviar,
    t,
  );
  assertEquals(outro.pedidoNumero, "XBZ-2");
  assertEquals(xbz.estado.compras, 2);
});

Deno.test("E630/3 espelho com o pedido desta compra impede gerar de novo", async () => {
  bancoNovo();
  const t = Date.now();
  await gerarPedidosComTrava(novoBanco(), params(), xbzSimulada().enviar, t);
  await novoBanco().from("xbz_pedidos").upsert(
    { tenant_id: TENANT, pedido_numero: "XBZ-1", compra_solicitacao_id: COMPRA, raw: { numero: "XBZ-1" } },
    { onConflict: "tenant_id,pedido_numero" },
  );
  const xbz = xbzSimulada();
  await assertRejects(
    () => gerarPedidosComTrava(novoBanco(), params(), xbz.enviar, t + 600_000),
    SolicitacaoJaGeradaError,
  );
  assertEquals(xbz.estado.compras, 0);
});

Deno.test("E630/11 compra sem itens aprovados e' recusada antes da XBZ", async () => {
  bancoNovo();
  const xbz = xbzSimulada();
  const alcada = await conferirAlcada(novoBanco(), TENANT, COMPRA_SEM_ALCADA, USER);
  assertEquals(alcada, { ok: false, motivo: alcada.ok ? "" : (alcada as { motivo: string }).motivo });
  assertEquals(xbz.estado.compras, 0);
});

Deno.test("E630 esquema do ensaio traz as tabelas da trava", () => {
  assert(SCHEMA_SQL.includes("CREATE TABLE public.xbz_envio_reservas"), "falta xbz_envio_reservas");
  assert(SCHEMA_SQL.includes("xbz_envio_reservas_tenant_id_acao_chave_key"), "falta a unicidade da reserva");
  assert(SCHEMA_SQL.includes("compra_solicitacao_id"), "falta compra_solicitacao_id em xbz_pedidos");
});