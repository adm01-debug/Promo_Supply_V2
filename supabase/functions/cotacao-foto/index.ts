// Edge Function: cotacao-foto
// Compras abre a foto do item fora do catalogo. Exige login; a regra esta em fotoDaCotacao.ts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { analisarTextoJson, ehErroDeContrato, respostaDeContrato } from "../_shared/contrato_erro.ts";
import { CotacaoFotoContract } from "../_shared/contracts.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { lerSegredos } from "../_shared/promo-tarefas/assinatura.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { pedirFoto, type PedidoComFoto } from "./fotoDaCotacao.ts";

const CONTRATO = { name: "cotacao-foto", version: "v1" };
const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { ...buildResponseHeaders(cors), "Cache-Control": "no-store" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Unauthorized" }, 401);
  const doUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    ...semSessao,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: sessao, error: semLogin } = await doUsuario.auth.getUser(token);
  if (semLogin || !sessao?.user) return json({ error: "Unauthorized" }, 401);
  const usuario = sessao.user.id;

  const limite = await checkRateLimit({ identifier: usuario, endpoint: CONTRATO.name, maxRequests: 30, windowSeconds: 60 });
  if (!limite.allowed) return rateLimitedResponse(limite.retryAfterSeconds, cors);

  let pedidoId: string;
  try {
    pedidoId = analisarTextoJson(CotacaoFotoContract, await req.text(), CONTRATO).pedido_id as string;
  } catch (erro) {
    if (!ehErroDeContrato(erro)) throw erro;
    return respostaDeContrato(erro, crypto.randomUUID().slice(0, 8), cors);
  }

  const servidor = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, semSessao);
  try {
    const { status, corpo } = await pedirFoto(pedidoId, {
      async lerPedido(id) {
        const { data, error } = await doUsuario
          .from("pedidos_de_cotacao").select("gifts_item_id, revisao, foto_ref").eq("id", id).maybeSingle();
        if (error) throw new Error(error.message);
        return data as PedidoComFoto | null;
      },
      async colaborador() {
        const { data, error } = await servidor
          .from("acesso_usuario").select("dp_colaborador_id, colaborador_id").eq("auth_user_id", usuario).eq("ativo", true).limit(1).maybeSingle();
        if (error) throw new Error(error.message);
        const codigo = data?.dp_colaborador_id ?? data?.colaborador_id;
        return codigo == null ? null : String(codigo);
      },
      async destino() {
        const { data, error } = await servidor
          .from("evento_destinos").select("url, segredo_env").eq("nome", "gifts").eq("ativo", true).maybeSingle();
        if (error) throw new Error(error.message);
        return data ? { url: data.url, segredo: lerSegredos(Deno.env.get(data.segredo_env))[0] ?? null } : null;
      },
      buscar: fetch,
    });
    return json(corpo, status);
  } catch (erro) {
    new EdgeLogger(CONTRATO.name, req.headers.get("x-request-id") ?? crypto.randomUUID())
      .error("Falha ao pedir a foto da cotacao", { pedidoId, erro: erro instanceof Error ? erro.message : String(erro) });
    return json({ error: "Não foi possível abrir a foto. Tente de novo." }, 500);
  }
});
