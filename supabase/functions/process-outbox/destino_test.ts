import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { prepararEnvio, resolverDestino, SEGREDO_ASSINATURA_POR_TARGET } from "./destino.ts";
import { conferirAssinatura } from "../_shared/promo-tarefas/assinatura.ts";
import { criarHandlerRecebedor, type Envelope } from "../_shared/promo-tarefas/eventos.ts";

const env = (valores: Record<string, string>) => (nome: string) => valores[nome];

Deno.test("URL comum passa direto", () => {
  assertEquals(resolverDestino("https://exemplo.test/x", env({})), { url: "https://exemplo.test/x" });
});

Deno.test("env: com secret configurado vira a URL do secret", () => {
  assertEquals(
    resolverDestino("env:FINANCE_INBOX_URL", env({ FINANCE_INBOX_URL: " https://finance.test/inbox " })),
    { url: "https://finance.test/inbox" },
  );
});

Deno.test("env: sem secret fica aguardando, sem virar URL", () => {
  assertEquals(
    resolverDestino("env:FINANCE_INBOX_URL", env({})),
    { aguardar: "destino_nao_configurado:FINANCE_INBOX_URL" },
  );
});

Deno.test("env: so le secret *_URL; chave de servico nunca e lida", () => {
  let lidas = 0;
  const r = resolverDestino("env:SUPABASE_SERVICE_ROLE_KEY", (n) => { lidas++; return n; });
  assertEquals(r, { aguardar: "destino_invalido:SUPABASE_SERVICE_ROLE_KEY" });
  assertEquals(lidas, 0);
});

Deno.test("env: com valor que nao e https fica aguardando e nao expoe o valor", () => {
  const r = resolverDestino("env:SUPABASE_DB_URL", env({ SUPABASE_DB_URL: "postgresql://segredo@host/db" }));
  assertEquals(r, { aguardar: "destino_sem_https:SUPABASE_DB_URL" });
});

// RB-008: assinatura no formato do kit promo-tarefas (recebedor do Finance).

const OC = "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10";
const SEGREDO = "segredo-de-teste";
const linhaFinance = {
  target: "finance",
  endpoint: "env:FINANCE_INBOX_URL",
  headers: null,
  payload: {
    evento_id: "0c3f9b7e-2a41-4d1a-8f0e-7a1b2c3d4e5f",
    tipo: "pagamento.solicitado",
    versao: 1,
    origem: "supply",
    ocorrido_em: "2026-12-06T22:47:00.123456+00:00",
    ids: { supply_pedido_compra_id: OC },
    idempotency_key: `pagamento.solicitado:${OC}`,
    dados: { compra: { id: OC, numero: "OC-1", valor_total: 1000.01 }, parcelas: [] },
  },
};
const envFinance = env({
  FINANCE_INBOX_URL: "https://finance.test/functions/v1/eventos-inbox",
  [SEGREDO_ASSINATURA_POR_TARGET.finance]: SEGREDO,
});

Deno.test("finance: sai assinado no formato do kit e o recebedor do kit aceita", async () => {
  const envio = await prepararEnvio(linhaFinance, envFinance);
  if ("aguardar" in envio) throw new Error(envio.aguardar);
  assertEquals(envio.body, JSON.stringify(linhaFinance.payload));
  assertEquals(
    await conferirAssinatura({
      segredos: [SEGREDO],
      assinatura: envio.headers["x-webhook-signature"],
      timestamp: envio.headers["x-timestamp"],
      corpo: envio.body,
    }),
    { ok: true },
  );
  const recebidos: Envelope[] = [];
  const handler = criarHandlerRecebedor({
    segredos: [SEGREDO],
    caixa: { receber: (e) => Promise.resolve(recebidos.push(e) === 1) },
  });
  const res = await handler(new Request(envio.url, { method: "POST", headers: envio.headers, body: envio.body }));
  assertEquals(res.status, 200);
  assertEquals(recebidos[0].origem, "supply");
  assertEquals(recebidos[0].ids, { supply_pedido_compra_id: OC });
});

Deno.test("finance: sem o segredo nao envia, aguarda sem expor valor", async () => {
  const envio = await prepararEnvio(
    linhaFinance,
    env({ FINANCE_INBOX_URL: "https://finance.test/functions/v1/eventos-inbox" }),
  );
  assertEquals(envio, { aguardar: "sem_segredo:PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE" });
});

Deno.test("finance: sem a URL continua aguardando o destino", async () => {
  const envio = await prepararEnvio(linhaFinance, env({ PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE: SEGREDO }));
  assertEquals(envio, { aguardar: "destino_nao_configurado:FINANCE_INBOX_URL" });
});

Deno.test("finance: header da linha nao sobrescreve a assinatura", async () => {
  const envio = await prepararEnvio(
    { ...linhaFinance, headers: { "X-Webhook-Signature": "sha256=forjada", "X-Origem": "supply" } },
    envFinance,
  );
  if ("aguardar" in envio) throw new Error(envio.aguardar);
  assertEquals(Object.keys(envio.headers).sort(), ["X-Origem", "content-type", "x-timestamp", "x-webhook-signature"]);
  assertEquals(envio.headers["x-webhook-signature"] === "sha256=forjada", false);
});

Deno.test("target fora da malha segue sem assinatura (comportamento anterior)", async () => {
  const envio = await prepararEnvio(
    { target: "bitrix", endpoint: "https://bitrix.test/hook", headers: { "X-Token": "t" }, payload: { a: 1 } },
    env({}),
  );
  assertEquals(envio, {
    url: "https://bitrix.test/hook",
    headers: { "Content-Type": "application/json", "X-Token": "t" },
    body: '{"a":1}',
  });
});

// compra.emitida (20261213180000): destino Estoki, assinado com PROMO_EVENTOS_ESTOKI.

const linhaEstoki = {
  target: "estoki",
  endpoint: "https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox",
  headers: null,
  payload: {
    evento_id: "4d2e8f10-6b7a-4c3d-9e1f-0a1b2c3d4e5f",
    tipo: "compra.emitida",
    versao: 1,
    origem: "supply",
    ocorrido_em: "2026-12-13T18:00:00.000000+00:00",
    idempotency_key: `compra.emitida:${OC}`,
    ids: {
      supply_pedido_compra_id: OC,
      champions_pedido_id: "0b6c7d8e-1f2a-4b3c-8d4e-5f6a7b8c9d0e",
      champions_item_id: "1c7d8e9f-2a3b-4c4d-9e5f-6a7b8c9d0e1f",
      singu_fornecedor_id: "2d8e9f0a-3b4c-4d5e-8f6a-7b8c9d0e1f2a",
    },
    dados: {
      numero: "PED-000035",
      valor_total: 1500.5,
      previsao_chegada: "2026-12-20T03:00:00+00:00",
      moeda: "BRL",
      itens: [{
        champions_pedido_id: "0b6c7d8e-1f2a-4b3c-8d4e-5f6a7b8c9d0e",
        champions_item_id: "1c7d8e9f-2a3b-4c4d-9e5f-6a7b8c9d0e1f",
        quantidade: 500,
        valor_unitario: 3.001,
      }],
    },
  },
};

Deno.test("estoki: sai assinado e o recebedor do kit aceita com o contrato exigido", async () => {
  const envio = await prepararEnvio(linhaEstoki, env({ [SEGREDO_ASSINATURA_POR_TARGET.estoki]: SEGREDO }));
  if ("aguardar" in envio) throw new Error(envio.aguardar);
  assertEquals(envio.url, linhaEstoki.endpoint);
  const recebidos: Envelope[] = [];
  const handler = criarHandlerRecebedor({
    segredos: [SEGREDO],
    modoContrato: "exigir",
    caixa: { receber: (e) => Promise.resolve(recebidos.push(e) === 1) },
  });
  const res = await handler(new Request(envio.url, { method: "POST", headers: envio.headers, body: envio.body }));
  assertEquals(res.status, 200);
  assertEquals(recebidos[0].tipo, "compra.emitida");
  assertEquals(recebidos[0].ids.champions_pedido_id, linhaEstoki.payload.ids.champions_pedido_id);
});

Deno.test("estoki: sem PROMO_EVENTOS_ESTOKI nao envia e nao gasta tentativa", async () => {
  assertEquals(SEGREDO_ASSINATURA_POR_TARGET.estoki, "PROMO_EVENTOS_ESTOKI");
  assertEquals(await prepararEnvio(linhaEstoki, env({})), { aguardar: "sem_segredo:PROMO_EVENTOS_ESTOKI" });
});
