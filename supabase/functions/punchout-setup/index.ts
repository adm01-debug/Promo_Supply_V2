import { buildCorsHeaders } from "../_shared/security.ts";
import { isAllowedReturnUrl } from "../_shared/allowed_origins.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { withIdempotency } from "../_shared/idempotency.ts";
import { analisarTextoJson, ehErroDeContrato, respostaDeContrato } from "../_shared/contrato_erro.ts";
import { PunchoutSetupContract } from "../_shared/contracts.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: buildResponseHeaders(cors),
    });
  }

  // EDGA-08 (etapa 048): autenticacao e membership rodam ANTES do cache de
  // idempotencia. Antes, um replay devolvia a resposta cacheada — buyerCookie e
  // setup_xml com a credencial NetworkID do catalogo — sem nenhuma dessas checagens.
  const authClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );
  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: buildResponseHeaders(cors),
    });
  }
  const { data: { user }, error: authError } = await authClient.auth.getUser(authHeader.slice("Bearer ".length));
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: buildResponseHeaders(cors),
    });
  }

  // O wrapper consome o corpo do request; guardamos um clone para a leitura local.
  const idempotencyReq = req.clone();
  const bodyText = await req.text();
  let catalogId: string;
  let returnUrl: string;
  try {
    const corpo = analisarTextoJson(PunchoutSetupContract, bodyText, {
      name: "punchout-setup",
      version: "v1",
    });
    catalogId = corpo.catalog_id;
    returnUrl = corpo.return_url;
  } catch (err) {
    // Antes o `JSON.parse` ficava fora de qualquer try: corpo nao-JSON subia para
    // o std/http, que responde 500 text/plain SEM os headers de CORS — o front via
    // erro de CORS no lugar da causa. Agora e 422 com code/message/fields.
    if (ehErroDeContrato(err)) {
      return respostaDeContrato(err, "req_" + crypto.randomUUID().slice(0, 8), cors);
    }
    throw err;
  }

  // SEC-PUNCHOUT: o `return_url` vem do corpo da requisicao e vira o `Location`
  // do 303 do punchout-receive. Sem conferir o host contra a allowlist do CORS,
  // qualquer chamador autenticado escolhe para onde o navegador do comprador
  // volta com o id da solicitacao (open redirect / vazamento de sessao).
  if (!isAllowedReturnUrl(returnUrl)) {
    return new Response(JSON.stringify({ error: "return_url not allowed" }), {
      status: 400,
      headers: buildResponseHeaders(cors),
    });
  }

  // Get catalog details
  const { data: catalog, error: catError } = await supabaseAdmin
    .from("punchout_catalogs")
    .select("id, tenant_id, setup_url, identity, is_active, tenants(slug)")
    .eq("id", catalogId)
    .eq("is_active", true)
    .single();

  if (catError || !catalog) {
    return new Response(JSON.stringify({ error: "Catalog not found" }), {
      status: 404,
      headers: buildResponseHeaders(cors),
    });
  }

  const { data: membership, error: membershipError } = await supabaseAdmin
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", user.id)
    .eq("tenant_id", catalog.tenant_id)
    .maybeSingle();

  if (membershipError || !membership) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 403,
      headers: buildResponseHeaders(cors),
    });
  }

  // A-10 (Onda 49): idempotência universal.
  // Reprocessos com o mesmo X-Idempotency-Key (ou mesmo body) devolvem a resposta
  // cacheada em vez de criar novas sessões punchout duplicadas. O `source` leva o
  // id do usuario para que uma chave do cliente nunca atravesse chamadores diferentes.
  return await withIdempotency(`punchout-setup:${user.id}`, idempotencyReq, cors, async () => {
    const buyerCookie = crypto.randomUUID();

    // Create session
    await supabaseAdmin.from("punchout_sessions").insert({
      tenant_id: catalog.tenant_id,
      catalog_id: catalogId,
      user_id: user.id,
      buyer_cookie: buyerCookie,
      return_url: returnUrl,
      status: "opened"
    });

    // Generate cXML (Simplified for MVP)
    const cxml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE cXML SYSTEM "http://xml.cxml.org/schemas/cXML/1.2.014/cXML.dtd">
<cXML payloadID="${Date.now()}@lovable.dev" timestamp="${new Date().toISOString()}">
  <Header>
    <From><Credential domain="NetworkID"><Identity>${catalog.identity}</Identity></Credential></From>
    <To><Credential domain="NetworkID"><Identity>Supplier</Identity></Credential></To>
    <Sender>
      <Credential domain="NetworkID">
        <Identity>${catalog.identity}</Identity>
      </Credential>
      <UserAgent>Lovable Procurement</UserAgent>
    </Sender>
  </Header>
  <Request>
    <PunchOutSetupRequest operation="create">
      <BuyerCookie>${buyerCookie}</BuyerCookie>
      <Extrinsic name="UserEmail">${user.email}</Extrinsic>
      <BrowserFormPost>
        <URL>${Deno.env.get("SUPABASE_URL")}/functions/v1/punchout-receive</URL>
      </BrowserFormPost>
    </PunchOutSetupRequest>
  </Request>
</cXML>`;

    // The PunchOut shared secret must never be returned to the browser.
    return {
      status: 200,
      data: {
        message: "PunchOut session initialized",
        buyerCookie,
        setup_xml: cxml,
        mock_redirect: catalog.setup_url + "?hook=" + buyerCookie,
      },
    };
  });
});
