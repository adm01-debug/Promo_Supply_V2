import { buildCorsHeaders, getAuthUser } from "../_shared/security.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  erroCorpoNaoEJson,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { SecurityEventContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "security-event", version: "v1" };
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { DESCRICAO, ipDoHeader, validarEvento } from "./eventos.ts";

/**
 * Registro de eventos de segurança da própria sessão.
 *
 * POR QUE EXISTE (secao-03:3.11): `public.security_logs` estava com 0 linhas em
 * 11/12/2026. O único produtor de `log_security_event` em todo o código era
 * `webauthn-authenticate/index.ts:212`, e aquela chamada está depois do throw que
 * desabilita o login por passkey — ou seja, código inalcançável. Nenhum login,
 * logout ou troca de permissão era auditado.
 *
 * POR QUE UMA EDGE E NÃO RPC DIRETO DO FRONT: a migration 20260619
 * (4cd7818e) fez `REVOKE EXECUTE ON log_security_event FROM authenticated, anon`.
 * A tabela de auditoria não pode ser gravável pelo próprio cliente: qualquer um
 * forjaria um evento em nome de outro usuário. Aqui o `_user_id` vem SEMPRE do
 * JWT verificado e o texto gravado vem do servidor, nunca do corpo da requisição.
 *
 * Escopo deliberadamente mínimo: só eventos que o usuário pode gerar sobre si
 * (`login`, `logout`). Eventos administrativos (troca de papel, exclusão de dado)
 * devem ser registrados pelo serviço que os executa, com service_role.
 */

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Método não permitido" }), {
      status: 405,
      headers: buildResponseHeaders(cors),
    });
  }

  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  const logger = new EdgeLogger("security-event", requestId);

  try {
    const { user } = await getAuthUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: "Não autorizado: token ausente ou inválido" }), {
        status: 401,
        headers: buildResponseHeaders(cors),
      });
    }

    let corpo: unknown;
    try {
      corpo = await req.json();
    } catch {
      return respostaDeContrato(erroCorpoNaoEJson(CONTRATO), crypto.randomUUID().slice(0, 8), cors);
    }
    try {
      // Porteiro: mesma regra de `validarEvento`, que segue abaixo; o que muda e
      // a forma da recusa, de 400 com uma frase para 422 com a lista de campos.
      analisarContrato(SecurityEventContract, corpo, CONTRATO);
    } catch (err) {
      if (!ehErroDeContrato(err)) throw err;
      logger.warn("evento recusado pelo contrato", { campos: err.fields.map((f) => f.field), userId: user.id });
      return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
    }

    const evento = validarEvento(corpo);
    if ("error" in evento) {
      logger.warn("evento recusado", { motivo: evento.error, userId: user.id });
      return new Response(JSON.stringify({ error: evento.error }), {
        status: 400,
        headers: buildResponseHeaders(cors),
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data, error } = await supabaseAdmin.rpc("log_security_event", {
      _user_id: user.id,
      _event_type: evento.tipo,
      _event_description: DESCRICAO[evento.tipo],
      _ip_address: ipDoHeader(req.headers),
      _user_agent: (req.headers.get("user-agent") ?? "").slice(0, 256) || null,
      _metadata: evento.origem ? { origem: evento.origem } : {},
      _severity: "info",
    });

    if (error) {
      logger.error("falha ao gravar evento de segurança", { error, userId: user.id });
      return new Response(JSON.stringify({ error: "Não foi possível registrar o evento" }), {
        status: 500,
        headers: buildResponseHeaders(cors),
      });
    }

    logger.info("evento de segurança registrado", { tipo: evento.tipo, userId: user.id, id: data });
    return new Response(JSON.stringify({ ok: true, id: data }), {
      status: 201,
      headers: buildResponseHeaders(cors),
    });
  } catch (erro) {
    logger.error("erro inesperado em security-event", { erro });
    return new Response(JSON.stringify({ error: "Erro interno" }), {
      status: 500,
      headers: buildResponseHeaders(cors),
    });
  }
});
