// Edge Function: cotacao-followup-request
// Disparo MANUAL do follow-up de cotacao (botao do painel de follow-up em
// Cotacao.tsx). Antes so o cron `cotacao-followup-check` cobrava fornecedor, e
// somente cotacoes `pendente` com mais de 48h, uma vez por dia.
//
// Fluxo:
//   1. Valida o JWT e le a cotacao por RLS: quem nao enxerga a linha nao aciona.
//   2. Aplica a mesma regra do cron (numero delimitado + janela de 24h) para nao
//      cobrar duas vezes o mesmo fornecedor.
//   3. Grava a notificacao do solicitante e carimba `last_follow_up_at` /
//      `follow_up_status` com a service role - o front nao escreve notificacao
//      de outro usuario.
//   4. Devolve o que realmente aconteceu; nunca "sucesso" sem registro.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  analisarTextoJson,
  ehErroDeContrato,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { CotacaoFollowupContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "cotacao-followup-request", version: "v1" };
import { buildCorsHeaders } from "../_shared/security.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { insertNotification } from "../_shared/notifications.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import {
  dedupePattern,
  dedupeSinceIso,
  mensagemFollowUpManual,
  quoteMarker,
} from "./followUpRules.ts";

function json(body: unknown, cors: Record<string, string>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildResponseHeaders(cors),
  });
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, cors, 405);

  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  const logger = new EdgeLogger("cotacao-followup-request", requestId);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE) {
    return json({ error: "Server misconfigured" }, cors, 500);
  }

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Unauthorized" }, cors, 401);

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "Unauthorized" }, cors, 401);
  const actorId = userData.user.id;

  const rl = await checkRateLimit({
    identifier: actorId,
    endpoint: "cotacao-followup-request",
    maxRequests: 30,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

  let cotacaoId: string;
  try {
    const payload = analisarTextoJson(CotacaoFollowupContract, await req.text(), CONTRATO);
    cotacaoId = payload.cotacao_id as string;
  } catch (err) {
    if (!ehErroDeContrato(err)) throw err;
    return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: cotacaoRaw, error: cotErr } = await userClient
      .from("cotacoes")
      .select("id, numero, status, created_at, last_follow_up_at, solicitacao_id, solicitacao:solicitacoes(titulo, solicitante_id, tenant_id)")
      .eq("id", cotacaoId)
      .maybeSingle();

    if (cotErr) {
      logger.error("Erro ao ler cotacao", { error: cotErr.message });
      return json({ ok: false, motivo: "Falha ao ler cotacao" }, cors, 500);
    }
    if (!cotacaoRaw) {
      return json({ ok: false, motivo: "Cotacao nao encontrada ou sem permissao" }, cors, 404);
    }

    const cotacao = cotacaoRaw as {
      id: string;
      numero: string | null;
      status: string | null;
      created_at: string | null;
      last_follow_up_at: string | null;
      solicitacao_id: string | null;
      // deno-lint-ignore no-explicit-any
      solicitacao: any;
    };

    if (cotacao.status && cotacao.status !== "pendente") {
      return json({
        ok: false,
        naoEnviado: true,
        motivo: "Esta cotacao ja foi respondida; follow-up so faz sentido em cotacao pendente.",
      }, cors, 409);
    }

    const now = new Date();
    const numeroRef = (cotacao.numero ?? "").trim() || cotacao.id;

    const enviadoEm = cotacao.last_follow_up_at ? new Date(cotacao.last_follow_up_at).getTime() : Number.NaN;
    const horasDesdeUltimo = Number.isNaN(enviadoEm) ? null : (now.getTime() - enviadoEm) / 36e5;
    const { data: recente } = await admin
      .from("notifications")
      .select("id")
      .eq("type", "cotacao_followup")
      .ilike("message", dedupePattern(cotacao.numero, cotacao.id))
      .gte("created_at", dedupeSinceIso(now))
      .limit(1);
    if ((horasDesdeUltimo !== null && horasDesdeUltimo >= 0 && horasDesdeUltimo < 24) ||
        (recente && recente.length > 0)) {
      return json({
        ok: false,
        naoEnviado: true,
        motivo: "Ja existe follow-up desta cotacao nas ultimas 24h.",
        ultimo_follow_up_em: cotacao.last_follow_up_at,
      }, cors, 429);
    }

    const solicitanteId: string | null = cotacao.solicitacao?.solicitante_id ?? null;
    const tenantId: string | null = cotacao.solicitacao?.tenant_id ?? null;
    const titulo: string = cotacao.solicitacao?.titulo ?? "item";

    const notif = await insertNotification(admin, {
      user_id: solicitanteId ?? "",
      tenant_id: tenantId,
      title: "Follow-up manual de cotacao",
      message: mensagemFollowUpManual(numeroRef, titulo),
      type: "cotacao_followup",
      priority: "high",
      data: { cotacao_id: cotacao.id, origem: "manual", actor_id: actorId, marcador: quoteMarker(cotacao.numero, cotacao.id) },
      action_label: "Ver Cotacao",
      action_url: `/cotacao?id=${cotacao.id}`,
    });

    if (!notif.ok) {
      logger.warn("follow-up manual: notificacao nao criada", {
        skipped: notif.skipped,
        error: notif.error ? String(notif.error) : undefined,
      });
      return json({
        ok: false,
        naoEnviado: true,
        motivo: notif.skipped === "sem_tenant" || notif.skipped === "sem_destinatario"
          ? "Cotacao sem solicitante definido: nao ha para quem enviar o follow-up."
          : "Follow-up nao registrado.",
      }, cors, 422);
    }

    const { error: stampError } = await admin
      .from("cotacoes")
      // Este caminho nao manda e-mail: `notificado` afirmaria um envio que nao houve.
      .update({ last_follow_up_at: now.toISOString(), follow_up_status: "so_no_sistema" })
      .eq("id", cotacao.id);
    if (stampError) {
      logger.warn("follow-up manual: carimbo de envio falhou", { error: String(stampError) });
      return json({ ok: false, motivo: "Notificacao criada, mas o carimbo de envio falhou." }, cors, 500);
    }

    logger.info("follow-up manual registrado", { cotacaoId: cotacao.id, actorId });
    return json({ ok: true, last_follow_up_at: now.toISOString() }, cors);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    logger.error("Erro em cotacao-followup-request", { error: msg });
    return json({ ok: false, motivo: msg }, cors, 500);
  }
});
