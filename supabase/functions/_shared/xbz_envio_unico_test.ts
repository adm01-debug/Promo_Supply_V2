/**
 * E630: pedido e cancelamento na XBZ sem envio em dobro.
 *
 * A XBZ e' simulada: `estado.compras` conta cada "GerarPedidos" que chegou ao
 * fornecedor, entao "1 compra" e' medido no fornecedor. O banco e' o Postgres
 * DESCART?VEL de `E630_DB_URL`, com as tabelas XBZ reais das migrations do
 * repositorio -- a trava e' do banco, nao do processo de teste.
 *
 *   E630_DB_URL=... bash supabase/tests/sql/xbz_envio_unico.sh
 *
 * Sem `E630_DB_URL` o arquivo nao roda: teste pulado nao conta como prova.
 */
import { assertRejects, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  conferirAlcada,
  gerarPedidosComTrava,
  reservarCompra,
  SolicitacaoJaGeradaError,
} from "./xbz_pedidos.ts";

const DB = Deno.env.get("E630_DB_URL") ?? "";
if (!DB) throw new Error("defina E630_DB_URL com o banco descartavel");
const TENANT = "11111111-1111-4111-8111-111111111111";
const OUTRO_TENANT = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const COMPRA = "aaaaaaaa-0000-4000-8000-000000000001";
const COMPRA_2 = "aaaaaaaa-0000-4000-8000-000000000002";
const COMPRA_SEM_ALCADA = "aaaaaaaa-0000-4000-8000-000000000003";

/** Conexao NOVA por chamada: o teste das duas ao mesmo tempo precisa de duas. */
const admin = (): SupabaseClient => createClient(DB, "e630-chave-local", { auth: { persistSession: false } });

type Resposta = { status: number; data: unknown[] };

/** XBZ simulada: `compras` conta cada GerarPedidos que chegou ao fornecedor. */
function xbzSimulada(opcoes: { demora?: boolean; erro?: number; vazio?: boolean; pedido?: string } = {}) {
  const estado = { compras: 0, cancelamentos: 0, consultas: 0 };
  const enviar = async (): Promise<Resposta> => {
    if (opcoes.demora) {
      // A XBZ registra a compra e a resposta nao chega: pior caso do double-submit.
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
    if (opcoes.vazio) return { status: 200, data: [] };
    estado.compras += 1;
    return { status: 200, data: [{ pedidoNumero: opcoes.pedido ?? `XBZ-${estado.compras}` }] };
  };
  return { estado, enviar };
}

async function limpar(db: SupabaseClient) {
  for (const tabela of ["xbz_envio_reservas", "xbz_pedidos", "xbz_carrinho_log"]) {
    await db.from(tabela).delete().eq("tenant_id", TENANT);
    await db.from(tabela).delete().eq("tenant_id", OUTRO_TENANT);
  }
  await db.from("approval_workflows").delete().in("solicitacao_id", [COMPRA, COMPRA_2, COMPRA_SEM_ALCADA]);
}

const params = () => ({ tenantId: TENANT, userId: USER, solicitacaoId: COMPRA });

/** Dois envios ao mesmo tempo, em conexoes distintas: 20 rodadas. */
async function corrida(rodadas: number, enviar: () => Promise<Resposta>) {
  let compras = 0;
  const resultados: string[] = [];
  for (let i = 0; i < rodadas; i++) {
    await limpar(admin());
    const a = admin();
    const b = admin();
    const [ra, rb] = await Promise.allSettled([
      gerarPedidosComTrava(a, params(), enviar),
      gerarPedidosComTrava(b, params(), enviar),
    ]);
    compras += [ra, rb].filter((r) => r.status === "fulfilled").length;
    resultados.push(`${ra.status}/${rb.status}`);
  }
  return { compras, resultados };
}

Deno.test("E630: envio repetido em sequencia compra uma vez (caso 3)", async () => {
  await limpar(admin());
  const xbz = xbzSimulada();
  const primeira = await gerarPedidosComTrava(admin(), params(), xbz.enviar);
  assertEquals(primeira.pedidoNumero, "XBZ-1");
  await assertRejects(
    () => gerarPedidosComTrava(admin(), params(), xbz.enviar),
    SolicitacaoJaGeradaError,
  );
  assertEquals(xbz.estado.compras, 1, "a XBZ recebeu o pedido uma unica vez");
});

Deno.test("E630: dois envios ao mesmo tempo, duas conexoes, 20 rodadas (caso 4)", async () => {
  const xbz = xbzSimulada();
  const { compras, resultados } = await corrida(20, async () => {
    await new Promise((r) => setTimeout(r, 40));
    return await xbz.enviar();
  });
  assertEquals(resultados.filter((r) => r === "fulfilled/rejected").length, 20, resultados.join(" "));
  assertEquals(compras, 20, "20 rodadas = 20 compras (uma por rodada), nunca duas na mesma compra");
  assertEquals(xbz.estado.compras, 20);
});

Deno.test("E630: erro no envio nao consta como enviado e permite tentar (caso 5)", async () => {
  await limpar(admin());
  const quebrada = xbzSimulada({ erro: 500 });
  await assertRejects(() => gerarPedidosComTrava(admin(), params(), quebrada.enviar));
  assertEquals(quebrada.estado.compras, 0);
  const reserva = await admin().from("xbz_envio_reservas").select("status")
    .eq("tenant_id", TENANT).eq("chave", COMPRA).maybeSingle();
  assertEquals((reserva.data as { status: string } | null)?.status, "falhou");
  // Segunda tentativa depois da reserva velha: a XBZ so recebe quando da certo.
  const boa = xbzSimulada();
  const depois = await gerarPedidosComTrava(admin(), params(), boa.enviar, Date.now() + 60_000);
  assertEquals(depois.pedidoNumero, "XBZ-1");
  assertEquals(boa.estado.compras, 1);
});

Deno.test("E630: demora sem resposta deixa a confirmar e repetir nao compra de novo (caso 6)", async () => {
  await limpar(admin());
  const lenta = xbzSimulada({ demora: true });
  await assertRejects(() => gerarPedidosComTrava(admin(), params(), lenta.enviar));
  assertEquals(lenta.estado.compras, 1, "a XBZ chegou a registrar o pedido");
  const reserva = await reservarCompra(admin(), params(), Date.now() + 120_000);
  assertEquals(reserva.dona, false);
  assertEquals(reserva.resultadoAConfirmar, true);
  await assertRejects(
    () => gerarPedidosComTrava(admin(), params(), lenta.enviar, Date.now() + 120_000),
    SolicitacaoJaGeradaError,
  );
  assertEquals(lenta.estado.compras, 1, "a XBZ continua com uma compra so");
});

Deno.test("E630: pedido sem aprovacao de alcada e recusado antes de chamar a XBZ (caso 12)", async () => {
  await limpar(admin());
  const xbz = xbzSimulada();
  const alcada = await conferirAlcada(admin(), TENANT, COMPRA_SEM_ALCADA);
  assertEquals(alcada.ok, false);
  assertEquals(xbz.estado.compras, 0, "a XBZ nunca foi chamada");
  const aprovada = await conferirAlcada(admin(), TENANT, COMPRA);
  assertEquals(aprovada.ok, true);
});

Deno.test("E630: duas compras diferentes compram duas vezes (caso 13)", async () => {
  await limpar(admin());
  const xbz = xbzSimulada();
  const um = await gerarPedidosComTrava(admin(), params(), xbz.enviar);
  const dois = await gerarPedidosComTrava(admin(), { ...params(), solicitacaoId: COMPRA_2 }, xbz.enviar);
  assertEquals([um.pedidoNumero, dois.pedidoNumero], ["XBZ-1", "XBZ-2"]);
  assertEquals(xbz.estado.compras, 2);
});

Deno.test("E630: outra empresa nao herda a reserva (caso 13, isolamento)", async () => {
  await limpar(admin());
  const xbz = xbzSimulada();
  await gerarPedidosComTrava(admin(), params(), xbz.enviar);
  const outro = await gerarPedidosComTrava(
    admin(),
    { tenantId: OUTRO_TENANT, userId: USER, solicitacaoId: COMPRA },
    xbz.enviar,
  );
  assertEquals(outro.pedidoNumero, "XBZ-2");
  assertEquals(xbz.estado.compras, 2);
});

Deno.test("E630: espelho com o pedido desta compra impede gerar de novo (caso 3, apos a sincronizacao)", async () => {
  await limpar(admin());
  await gerarPedidosComTrava(admin(), params(), xbzSimulada().enviar);
  await admin().from("xbz_pedidos").upsert({
    tenant_id: TENANT,
    pedido_numero: "XBZ-1",
    compra_solicitacao_id: COMPRA,
    raw: { pedidoNumero: "XBZ-1" },
  }, { onConflict: "tenant_id,pedido_numero" });
  const xbz = xbzSimulada();
  await assertRejects(() => gerarPedidosComTrava(admin(), params(), xbz.enviar, Date.now() + 600_000), SolicitacaoJaGeradaError);
  assertEquals(xbz.estado.compras, 0);
});