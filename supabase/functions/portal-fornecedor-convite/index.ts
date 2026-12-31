// Edge Function: portal-fornecedor-convite (portal do fornecedor, PR3)
// - POST { acao: "criar", invitation_id }  -> { status: "link", token, expira_em, vinculo_id, email }
//                                             | { status: "ja_tem_acesso", vinculo_id, email }
// - POST { acao: "revogar", vinculo_id }   -> { status: "revogado" }
//   `criar` e `revogar`: sessao interna com papel admin, coordinator ou buyer, na empresa do convite.
// - POST { acao: "aceitar", token, senha } -> { status: "ok" | "ja_tem_senha", email }
//   Anonimo (o fornecedor ainda nao tem senha): token de uso unico e limite por IP.
// Sem envio de e-mail: o comprador copia o link (decisao do dono, 27/12/2026).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import {
  analisarContrato,
  ehErroDeContrato,
  erroCorpoNaoEJson,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { PortalFornecedorConviteContract } from "../_shared/contracts.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { checkRateLimit } from "../_shared/rate_limit.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { ehSessaoInterna, recusarSessaoExterna } from "../_shared/sessao_interna.ts";
import { aceitarConvite, criarConvite, ehCompras, revogarAcesso, type Resposta } from "./acoes.ts";

const CONTRATO = { name: "portal-fornecedor-convite", version: "v1" };

/**
 * Chave geral do convite ao fornecedor. Nasce DESLIGADA: hoje ninguem fala com
 * fornecedor externo sem o dono liberar. Ligar exige a variavel de ambiente do
 * servico (nada no corpo do pedido liga isto), como a XBZ_GERAR_PEDIDOS.
 */
function conviteLiberado(): boolean {
  return (Deno.env.get("PORTAL_FORNECEDOR_CONVITE") ?? "").trim().toLowerCase() === "habilitado";
}

function json(body: unknown, cors: Record<string, string>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: buildResponseHeaders(cors) });
}

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, cors, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
  if (!SUPABASE_URL || !SERVICE_ROLE || !ANON_KEY) return json({ error: "Server misconfigured" }, cors, 500);

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return respostaDeContrato(erroCorpoNaoEJson(CONTRATO), crypto.randomUUID().slice(0, 8), cors);
  }
  let pedido;
  try {
    pedido = analisarContrato(PortalFornecedorConviteContract, corpo, CONTRATO);
  } catch (err) {
    if (!ehErroDeContrato(err)) throw err;
    return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const responder = (r: Resposta) => json(r.body, cors, r.status);

  try {
    if (!conviteLiberado() && pedido.acao !== "revogar") {
      return json({
        error: "O portal do fornecedor esta desligado. O dono habilita na data de uso (chave geral PORTAL_FORNECEDOR_CONVITE).",
      }, cors, 503);
    }

    if (pedido.acao === "aceitar") {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconhecido";
      const limite = await checkRateLimit({
        identifier: ip,
        endpoint: "portal-convite-aceitar",
        maxRequests: 10,
        windowSeconds: 600,
      });
      if (!limite.allowed) return json({ error: "Muitas tentativas. Aguarde alguns minutos." }, cors, 429);
      return responder(await aceitarConvite(admin, pedido.token, pedido.senha));
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Unauthorized" }, cors, 401);
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await userClient.auth.getUser(token);
    if (error || !data?.user) return json({ error: "Unauthorized" }, cors, 401);
    if (!ehSessaoInterna(data.user)) return recusarSessaoExterna(cors);
    const compras = await ehCompras(admin, data.user.id);
    if (compras === null) return json({ error: "Não foi possível verificar o seu papel." }, cors, 500);
    if (!compras) return json({ error: "Forbidden" }, cors, 403);

    const chamador = { id: data.user.id, email: data.user.email ?? null };
    return responder(
      pedido.acao === "criar"
        ? await criarConvite(admin, chamador, pedido.invitation_id)
        : await revogarAcesso(admin, chamador, pedido.vinculo_id),
    );
  } catch (err) {
    console.error("portal-fornecedor-convite: erro inesperado", { mensagem: (err as Error).message });
    return json({ error: "Não foi possível concluir a operação. Tente novamente." }, cors, 500);
  }
});
