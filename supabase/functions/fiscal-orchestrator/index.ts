import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { buildResponseHeaders, fetchWithTimeout, FetchTimeoutError } from "../_shared/http.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { EdgeLogger } from "../_shared/logger.ts";
import { validateBody, errorResponse } from "../_shared/validation.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { FiscalContract } from "../_shared/contracts.ts";
import { analisarTextoJson, ErroDeContrato } from "../_shared/contrato_erro.ts";
import { withIdempotency } from "../_shared/idempotency.ts";
import { retry } from "../_shared/retry.ts";
import { safeTruncate } from "../_shared/logLevel.ts";
import { eventoManifestacao, motivoRecusa, podeOperarFiscal, recusadaPelaSefaz } from "./regras.ts";

const SEFAZ_TIMEOUT_MS = 20_000;
const SEFAZ_RETRIES = 4; // up to 4 retries → 5 total attempts with jitter backoff

/** Dispatch a fiscal document to SEFAZ/provider with retry+backoff. */
async function dispatchToSefaz(
  eventId: string,
  action: string,
  type: string,
  payload: Record<string, unknown> | undefined,
  logger: EdgeLogger,
): Promise<{ protocol?: string; sefaz_status?: string }> {
  const sefazUrl = Deno.env.get("SEFAZ_WEBHOOK_URL");
  if (!sefazUrl) {
    logger.warn("SEFAZ_WEBHOOK_URL not configured — skipping dispatch", { eventId });
    return {};
  }

  return retry(
    async () => {
      const res = await fetchWithTimeout(sefazUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${Deno.env.get("SEFAZ_API_TOKEN") ?? ""}`,
          "X-Event-ID": eventId,
        },
        body: JSON.stringify({ action, type, payload }),
        timeoutMs: SEFAZ_TIMEOUT_MS,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`sefaz_http_${res.status}: ${safeTruncate(body, 200)}`);
      }
      const json = await res.json().catch(() => ({})) as Record<string, unknown>;
      return {
        protocol: json["protocol"] as string | undefined,
        sefaz_status: json["status"] as string | undefined,
      };
    },
    {
      retries: SEFAZ_RETRIES,
      baseDelayMs: 500,
      maxDelayMs: 8000,
      shouldRetry: (err) => {
        if (err instanceof FetchTimeoutError) return true;
        const msg = (err as Error).message?.toLowerCase() ?? "";
        return /timeout|network|econnreset|fetch failed|5\d\d|429/.test(msg);
      },
    },
  ).catch((err) => {
    logger.error("SEFAZ dispatch failed after retries", { eventId, error: (err as Error).message });
    return { sefaz_status: "dispatch_error", protocol: undefined };
  });
}

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  const logger = new EdgeLogger("fiscal-orchestrator", requestId);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Validation error: Authorization header missing");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Sessão expirada ou inválida", requestId }), {
        status: 401,
        headers: buildResponseHeaders(cors),
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { getTenantId } = await import("../_shared/security.ts");
    // Fronteira: `SupabaseClientLike` e estrutural e a lib muda de forma entre
    // versoes; o cast evita a varredura estrutural profunda dos genericos.
    const tenant_id = await getTenantId(supabaseAdmin as unknown as Parameters<typeof getTenantId>[0], user);
    if (!tenant_id) {
      logger.error("Contexto de tenant não encontrado para o usuário", { userId: user.id });
      throw new Error("Validation error: Tenant context not found");
    }

    // Antes da idempotencia: a recusa nao pode ficar gravada como resposta da chave.
    const { data: papeis, error: papeisError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    if (papeisError) throw papeisError;
    if (!podeOperarFiscal((papeis ?? []).map((p: { role: string }) => p.role))) {
      return new Response(
        JSON.stringify({ error: "Sem permissão para operar documentos fiscais: requer admin, finance ou buyer.", requestId }),
        { status: 403, headers: buildResponseHeaders(cors) },
      );
    }

    // Wave 66 (R-01): idempotência universal — mesmo (user, body) não duplica fiscal_events.
    return await withIdempotency(
      `fiscal-orchestrator:${user.id}`,
      req,
      cors,
      async (bodyText) => {
        // `.parse` lancava ZodError aqui dentro, e o catch de `withIdempotency`
        // achatava tudo em 500 `{"error":"["}` antes de chegar ao `errorResponse`
        // da linha 177. `analisarTextoJson` lanca `ErroDeContrato`, que
        // `withIdempotency` deixa sair como o 422 unico com os campos.
        const data = analisarTextoJson(FiscalContract, bodyText, {
          name: "fiscal-orchestrator",
          version: "v1",
        });
        const { action, type, document_id, payload } = data;

        logger.info("Processando ação fiscal", { action, type, document_id, userId: user.id });

        let documento = null;
        if (document_id) {
          // Com o JWT do usuario: a RLS decide, e vale para qualquer empresa do grupo dele.
          const { data: nota, error: notaError } = await supabaseClient
            .from("fiscal_documents")
            .select("tenant_id, chave_acesso, status")
            .eq("id", document_id)
            .maybeSingle();
          if (notaError) throw notaError;
          documento = nota;
        }
        // `ErroDeContrato` sai como 422 sem gravar evento nem chave de idempotencia.
        const evento = eventoManifestacao(payload?.evento);
        const recusa = motivoRecusa({ action, type, documentId: document_id, documento, evento });
        if (recusa) throw new ErroDeContrato("contrato_invalido", recusa.message, [recusa]);

        // A chave que vai para a SEFAZ e a da nota gravada, nunca a do cliente.
        const envio = documento
          ? { ...payload, chave_acesso: documento.chave_acesso, ...(action === "manifest" ? { evento } : {}) }
          : payload;
        const empresa = documento?.tenant_id ?? tenant_id;

        if (action === "manifest") {
          // `pending` recente = envio em andamento (o pior caso do despacho e ~2 min).
          const emCurso = new Date(Date.now() - 5 * 60_000).toISOString();
          const { data: enviadas, error: enviadasError } = await supabaseAdmin
            .from("fiscal_events")
            .select("id")
            .eq("tenant_id", empresa)
            .eq("document_id", document_id)
            .eq("action", "manifest")
            .or(`status.eq.sent,and(status.eq.pending,created_at.gte.${emCurso})`)
            .eq("request_payload->>evento", evento)
            .limit(1);
          if (enviadasError) throw enviadasError;
          if (enviadas?.length) {
            const message = "Esta manifestação já foi enviada à SEFAZ ou está em andamento.";
            throw new ErroDeContrato("contrato_invalido", message, [
              { field: "document_id", rule: "already_sent", message },
            ]);
          }
        }

        const { data: event, error: eventError } = await supabaseAdmin
          .from("fiscal_events")
          .insert({
            tenant_id: empresa,
            document_id,
            type,
            action,
            status: "pending",
            request_payload: envio,
          })
          .select()
          .single();

        if (eventError) {
          logger.error("Erro ao criar evento fiscal no banco", { eventError });
          throw eventError;
        }

        logger.info("Evento fiscal registrado com sucesso", { eventId: event.id });

        // Dispatch to SEFAZ with retry+backoff; update fiscal_events with outcome.
        const { protocol, sefaz_status } = await dispatchToSefaz(
          event.id,
          action,
          type,
          envio,
          logger,
        );

        const dispatched = !recusadaPelaSefaz(sefaz_status) && Boolean(protocol || sefaz_status);
        await supabaseAdmin
          .from("fiscal_events")
          .update({
            status: dispatched ? "sent" : "failed",
            response_payload: { protocol, sefaz_status },
            processed_at: new Date().toISOString(),
          })
          .eq("id", event.id);

        logger.info("Despacho SEFAZ concluído", { eventId: event.id, dispatched, sefaz_status });

        return {
          data: {
            // EDG-07: a resposta era `success: true` fixo mesmo com a SEFAZ fora do
            // ar, e nada no repo reprocessa `fiscal_events.status = 'failed'`:
            // nenhum chamador le `failed`, nenhum cron/edge reenvia o evento. Quem
            // chama so pode confiar em `success` quando o despacho aconteceu.
            success: dispatched,
            message: `${type} ${action} ${dispatched ? "enviado" : "nao despachado: evento gravado como failed e sem reprocessador automatico"}`,
            event_id: event.id,
            protocol: protocol ?? null,
            sefaz_status: sefaz_status ?? null,
            requestId,
          },
          status: 200,
        };
      },
    );
  } catch (error) {
    return errorResponse(error, logger, cors);
  }
});
