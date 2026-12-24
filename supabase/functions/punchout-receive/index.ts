import { buildCorsHeaders, timingSafeEqualStr } from "../_shared/security.ts";
import { isAllowedReturnUrl } from "../_shared/allowed_origins.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { XMLParser } from "https://esm.sh/fast-xml-parser@4.3.6";
import { safeTruncate } from "../_shared/logLevel.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { deriveIdempotencyKey, getIdempotentResponse, recordIdempotentResponse } from "../_shared/idempotency.ts";
import { decryptPunchOutSecret } from "../_shared/punchout_crypto.ts";
import { isPunchOutSessionExpired } from "./session.ts";
import { buildSolicitacaoFromCart } from "./solicitation.ts";

const SOURCE = "punchout";

// HIGH-C4: proper XML parser (was fragile regex + hardcoded mock cart)
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: true,
  trimValues: true,
});

interface PunchOutItem {
  name: string;
  quantity: number;
  price: number;
  currency: string;
  supplier_part_id?: string;
  unit?: string;
}

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function parsePunchOutOrderMessage(xml: string): { buyerCookie: string | null; sharedSecret: string | null; items: PunchOutItem[] } {
  const parsed = xmlParser.parse(xml) as Record<string, unknown>;
  const cxml = (parsed?.cXML ?? parsed?.CXML ?? parsed) as Record<string, unknown>;
  const msg = (cxml?.Message as Record<string, unknown> | undefined) ?? {};
  const pom = (msg?.PunchOutOrderMessage as Record<string, unknown> | undefined) ?? {};
  const buyerCookie = (pom?.BuyerCookie as string | undefined) ?? null;
  const header = (pom?.PunchOutOrderMessageHeader as Record<string, unknown> | undefined) ?? {};
  const defaultCurrency =
    ((header?.Total as Record<string, unknown> | undefined)?.Money as Record<string, unknown> | undefined)
      ?.["@_currency"] as string | undefined;

  // cXML: o shared secret do PunchOut chega no `Header` (nó `Credential`) com
  // `domain="SharedSecret"` e um `Identity`/`SharedSecret` com o valor. Também
  // aceita o nó direto `SharedSecret` por robustez a variações de emissor.
  let sharedSecret: string | null = null;
  const rootHeader = (cxml?.Header as Record<string, unknown> | undefined) ?? {};
  const creds = toArray(rootHeader?.Credential as unknown);
  for (const c of creds) {
    const r = c as Record<string, unknown>;
    if (r?.["@_domain"] === "SharedSecret") {
      const ident = (r?.Identity as Record<string, unknown> | undefined) ?? {};
      sharedSecret = typeof ident?.["#text"] === "string" ? ident["#text"] : null;
      break;
    }
  }
  if (!sharedSecret) {
    const direct = pom?.SharedSecret;
    if (typeof direct === "string") sharedSecret = direct;
  }

  const itemIns = toArray(pom?.ItemIn as unknown);
  const items: PunchOutItem[] = itemIns.slice(0, 500).map((raw) => {
    const r = raw as Record<string, unknown>;
    const detail = (r?.ItemDetail as Record<string, unknown> | undefined) ?? {};
    const unitPrice =
      ((detail?.UnitPrice as Record<string, unknown> | undefined)?.Money as Record<string, unknown> | undefined) ?? {};
    const description = detail?.Description;
    const name = typeof description === "string"
      ? description
      : (description as { "#text"?: string } | undefined)?.["#text"] ?? "Item";
    const quantity = Number(r?.["@_quantity"] ?? 1);
    const price = Number((unitPrice as { "#text"?: unknown })?.["#text"] ?? 0);
    const currency = (unitPrice?.["@_currency"] as string | undefined) ?? defaultCurrency ?? "BRL";
    return {
      name: safeTruncate(String(name), 500),
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      price: Number.isFinite(price) && price >= 0 ? price : 0,
      currency,
      supplier_part_id: typeof detail?.SupplierPartID === "string"
        ? safeTruncate(detail.SupplierPartID as string, 200)
        : undefined,
      unit: (detail?.UnitOfMeasure as string | undefined) ?? undefined,
    };
  });

  return { buyerCookie, sharedSecret, items };
}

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

  // M-05: rate limit por IP (webhooks anônimos).
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = await checkRateLimit({
    identifier: ip,
    endpoint: `webhook:${SOURCE}`,
    maxRequests: 30,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

  const bodyText = await req.text();
  const idempotencyKey = await deriveIdempotencyKey(req, bodyText);

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // HIGH-C4: proper XML parse (previously fragile regex + hardcoded mock cart
    // that ignored the actual PunchOut response — every solicitação was created
    // with the same fake item regardless of what the supplier returned).
    let parsedMessage: { buyerCookie: string | null; sharedSecret: string | null; items: PunchOutItem[] };
    try {
      parsedMessage = parsePunchOutOrderMessage(bodyText);
    } catch (parseErr) {
      throw new Error("Invalid PunchOut XML: " + (parseErr instanceof Error ? parseErr.message : "parse error"));
    }
    const { buyerCookie, sharedSecret, items: cartItems } = parsedMessage;

    if (!buyerCookie) throw new Error("BuyerCookie missing in response");
    if (cartItems.length === 0) throw new Error("PunchOut cart has no items");

    const { data: session, error: sessionError } = await supabaseClient
      .from("punchout_sessions")
      .select("id, catalog_id, tenant_id, user_id, return_url, created_at, status, closed_at")
      .eq("buyer_cookie", buyerCookie)
      .eq("status", "opened")
      .is("closed_at", null)
      .single();

    if (sessionError || !session) throw new Error("Session not found");

    // SEC-PUNCHOUT/INT-09: autentica o fornecedor antes de criar a solicitação.
    // Esta edge é pública (sem JWT), então a conferência do shared secret é o
    // único controle de origem. Catálogo inativo, inexistente ou sem segredo
    // configurado é recusado (fail-closed) — antes o bloco era condicional, e um
    // catálogo sem `shared_secret_encrypted` aceitava qualquer POST.
    const { data: catalog, error: catalogError } = await supabaseClient
      .from("punchout_catalogs")
      .select("id, shared_secret_encrypted, is_active")
      .eq("id", session.catalog_id)
      .eq("is_active", true)
      .single();

    if (catalogError || !catalog) {
      return new Response(JSON.stringify({ error: "Catalog not found" }), {
        status: 403,
        headers: buildResponseHeaders(cors),
      });
    }

    if (!catalog.shared_secret_encrypted) {
      return new Response(JSON.stringify({ error: "Catalog has no shared secret configured" }), {
        status: 403,
        headers: buildResponseHeaders(cors),
      });
    }

    const expected = await decryptPunchOutSecret(catalog.shared_secret_encrypted);
    if (!expected || !sharedSecret || !timingSafeEqualStr(sharedSecret, expected)) {
      return new Response(JSON.stringify({ error: "SharedSecret mismatch" }), {
        status: 403,
        headers: buildResponseHeaders(cors),
      });
    }

    // M-05/INT-08: o cache de idempotencia so responde DEPOIS de a sessao existir
    // e o shared secret do fornecedor ser conferido. Antes a consulta vinha antes
    // do try, entao um replay devolvia o `solicitation_id` e o 303 com o
    // `Location` da solicitacao sem nenhuma prova de origem.
    const cached = await getIdempotentResponse(SOURCE, idempotencyKey);
    if (cached) return cached.response(cors);

    // Reject stale cookies so a stolen one can't be replayed days later to inject
    // solicitations. The query above already guarantees status === "opened" and
    // closed_at IS NULL, so only the age needs checking here. punchout_sessions
    // has no expires_at column, so the TTL is derived from created_at.
    if (isPunchOutSessionExpired(session.created_at)) {
      return new Response(JSON.stringify({ error: "Session expired" }), {
        status: 410,
        headers: buildResponseHeaders(cors),
      });
    }

    // SEC-PUNCHOUT (defesa em profundidade): o `return_url` gravado na sessao
    // vira o `Location` do 303 abaixo. O punchout-setup ja recusa host fora da
    // allowlist, mas sessoes antigas (ou gravadas por outro caminho) nao passaram
    // por essa checagem — revalida antes de redirecionar o navegador.
    if (!isAllowedReturnUrl(session.return_url)) {
      return new Response(JSON.stringify({ error: "return_url not allowed" }), {
        status: 400,
        headers: buildResponseHeaders(cors),
      });
    }

    const cart = { items: cartItems };

    // `solicitacoes.numero` é NOT NULL e segue a mesma sequência usada pela UI.
    const { data: numeroData, error: numeroError } = await supabaseClient.rpc(
      "generate_sequential_number",
      { prefix: "SOL", table_name: "solicitacoes" },
    );
    if (numeroError) throw new Error("Error generating solicitation number: " + numeroError.message);

    // `solicitacoes.organization_id` referencia `organizations(id)` e não o tenant.
    // A origem correta é o perfil do solicitante (mesma fonte de get_user_grupo_id()).
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("current_organization_id")
      .eq("user_id", session.user_id)
      .maybeSingle();

    const { data: solicitation, error: solError } = await supabaseClient
      .from("solicitacoes")
      .insert(
        buildSolicitacaoFromCart(
          cart.items,
          session,
          String(numeroData),
          profile?.current_organization_id ?? null,
        ),
      )
      .select()
      .single();

    if (solError) throw new Error("Error creating solicitation: " + solError.message);

    await supabaseClient
      .from("punchout_sessions")
      .update({
        status: "completed",
        cart_payload: cart,
        created_solicitacao_id: solicitation.id,
        closed_at: new Date().toISOString(),
      })
      .eq("id", session.id);

    const redirectLocation = `${session.return_url}?solicitation_id=${solicitation.id}`;

    // Registra a resposta processada para idempotência (payload cacheado é o location).
    await recordIdempotentResponse(SOURCE, idempotencyKey, {
      solicitation_id: solicitation.id,
      redirect: redirectLocation,
    });

    return new Response(null, {
      status: 303,
      headers: { ...cors, Location: redirectLocation },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "PunchOut receive failed";
    await recordIdempotentResponse(SOURCE, idempotencyKey, null, { status: "failed", errorMessage: message });
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: buildResponseHeaders(cors),
    });
  }
});