import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { evaluateScimGate, sha256Hex } from "./auth.ts";
import { BAN_DURATION_DESATIVADO, estaAtivo, interpretarActive } from "./active.ts";
import {
  ehEmailDuplicado,
  emailDoFiltro,
  inteiroDoParametro,
  ScimPatchSchema,
  scimTypeDoCorpo,
  ScimUserPostSchema,
  type ScimType,
} from "./contrato.ts";
import { mensagemDeErro, operacaoDoPatch, registrarProvisionamento, type ScimOperacao, tenantDoToken } from "./log.ts";
import { temVinculoNoPortal } from "./portal.ts";

const POR_PAGINA = 1000;
const MAX_PAGINAS = 10;

/**
 * RFC 7644 ss3.12: o erro do SCIM tem envelope PROPRIO e normativo. Por isso esta
 * funcao NAO usa a resposta 422 de `_shared/contrato_erro.ts`: o IdP (Azure AD,
 * Okta) le `schemas`/`scimType`/`status`, e trocar isso por outro formato
 * quebraria o provisionamento. O que faltava era o `scimType` -- sem ele o IdP
 * nao distingue "campo invalido" de "ja existe" e repete a tentativa para sempre.
 */
function scimErrorResponse(
  detail: string,
  status: number,
  headers: Record<string, string>,
  scimType?: ScimType,
): Response {
  return new Response(
    JSON.stringify({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
      ...(scimType ? { scimType } : {}),
      detail,
      status: String(status),
    }),
    { status, headers: buildResponseHeaders(headers) },
  );
}


serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  // Trilha do provisionamento em andamento: o catch grava a falha com o que ja se sabe.
  let registrarFalha: ((erro: unknown) => Promise<void>) | null = null;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing or invalid token" }), {
        status: 401,
        headers: buildResponseHeaders(cors),
      });
    }


    // M-05: rate-limit por IP (SCIM é chamado por IdP externo, sem user.id).
    const ip = req.headers.get("cf-connecting-ip")
      ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim()
      ?? "unknown";
    const rl = await checkRateLimit({
      identifier: `scim:${ip}`,
      endpoint: "scim-v2",
      maxRequests: 120,
      windowSeconds: 60,
    });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Dois caminhos de credencial: o token por tenant (hash em sso_configurations,
    // gerado em Configurações > SSO) e o token global legado (SCIM_BEARER_TOKEN).
    const tokenHash = await sha256Hex(token);
    const { data: configs, error: configError } = await supabaseAdmin
      .from("sso_configurations")
      .select("id, tenant_id, scim_token_hash")
      .eq("is_active", true)
      .not("scim_token_hash", "is", null);

    if (configError) throw configError;

    // QA-047 (EDGA-07): as duas fontes concorrem em ALTERNATIVA. A decisao
    // fica em ./auth.ts para ser testavel sem rede (auth.test.ts).
    const gate = evaluateScimGate(
      token,
      tokenHash,
      (configs ?? []).map((config) => config.scim_token_hash),
      Deno.env.get("SCIM_BEARER_TOKEN"),
    );
    if (!gate.ok) {
      const detail = gate.error;
      if (gate.status === 503) {
        console.error("SCIM has no credential configured; rejecting request");
        return new Response(JSON.stringify({ error: detail }), {
          status: 503,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: detail }), {
        status: 401,
        headers: buildResponseHeaders(cors),
      });
    }

    // Empresa dona do token (null no token global legado: sem empresa, sem trilha).
    const tenantId = tenantDoToken(configs ?? [], tokenHash);
    const registrar = (
      operation: ScimOperacao,
      email: string | null,
      payload: Record<string, unknown>,
      erro?: unknown,
    ) =>
      registrarProvisionamento(
        supabaseAdmin,
        tenantId
          ? {
            tenant_id: tenantId,
            operation,
            target_email: email,
            status: erro === undefined ? "success" : "error",
            error_message: erro === undefined ? null : mensagemDeErro(erro),
            payload: { ...payload, via: gate.via },
          }
          : null,
      );

    // Token por empresa so alcanca usuarios dela; o token global legado nao tem empresa.
    const restrito = gate.via === "tenant-hash";

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const resourceType = pathParts[1]; // e.g., 'Users' or 'Groups'
    const resourceId = pathParts[2];

    // Simple SCIM 2.0 Router
    if (resourceType === "Users") {
      // Usuario de outra empresa responde como inexistente, antes de qualquer leitura ou escrita nele.
      if (
        restrito && resourceId && req.method !== "POST" &&
        (await usuariosDaEmpresa(supabaseAdmin, tenantId!, resourceId)).size === 0
      ) {
        if (req.method === "PATCH" || req.method === "DELETE") {
          const operacao = req.method === "DELETE" ? "delete" : "update";
          await registrar(operacao, null, { scim_user_id: resourceId }, "usuario nao encontrado");
        }
        return scimErrorResponse("User not found", 404, cors);
      }

      if (req.method === "GET") {
        if (resourceId) {
          // Get single user
          const { data, error } = await supabaseAdmin.auth.admin.getUserById(resourceId);
          if (error) throw error;
          return new Response(JSON.stringify(mapSupabaseUserToSCIM(data.user)), {
            headers: buildResponseHeaders(cors),
          });
        } else {
          // List users (RFC 7644 ss3.4.2). Parametros conferidos antes de ler qualquer usuario.
          const filtro = url.searchParams.get("filter");
          const email = filtro === null ? undefined : emailDoFiltro(filtro);
          if (email === null) {
            return scimErrorResponse(
              'filter nao suportado: use userName eq "..." ou emails.value eq "..."',
              400,
              cors,
              "invalidFilter",
            );
          }
          const startIndex = inteiroDoParametro(url.searchParams.get("startIndex"));
          const count = inteiroDoParametro(url.searchParams.get("count"));
          if (startIndex === null || count === null) {
            return scimErrorResponse("startIndex e count devem ser inteiros", 400, cors, "invalidValue");
          }
          // listUsers e paginado (50 por padrao): le todas as paginas.
          let users = [];
          for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
            const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: pagina, perPage: POR_PAGINA });
            if (error) throw error;
            users.push(...data.users);
            if (data.users.length < POR_PAGINA) break;
          }
          if (restrito) {
            const daEmpresa = await usuariosDaEmpresa(supabaseAdmin, tenantId!);
            users = users.filter((u) => daEmpresa.has(u.id));
          }
          if (email !== undefined) users = users.filter((u) => u.email?.toLowerCase() === email);
          // startIndex comeca em 1 (menor vira 1); count negativo vira 0; sem count, vai o resto.
          const inicio = Math.max(startIndex ?? 1, 1);
          const trecho = users.slice(inicio - 1, count === undefined ? undefined : inicio - 1 + Math.max(count, 0));
          return new Response(JSON.stringify({
            schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
            totalResults: users.length,
            startIndex: inicio,
            itemsPerPage: trecho.length,
            Resources: trecho.map(mapSupabaseUserToSCIM),
          }), {
            headers: buildResponseHeaders(cors),
          });
        }
      }

      if (req.method === "POST") {
        const rawBody = await req.json().catch(() => null);
        const parsed = ScimUserPostSchema.safeParse(rawBody);
        if (!parsed.success) {
          return scimErrorResponse(
            parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
            400,
            cors,
            scimTypeDoCorpo(rawBody),
          );
        }

        const email = parsed.data.emails[0].value;
        const displayName = parsed.data.displayName ?? parsed.data.name?.formatted ?? email;

        registrarFalha = (e) => registrar("create", email, {}, e);
        const vinculo = await supabaseAdmin.from("fornecedor_usuarios").select("id")
          .eq("email", email.trim().toLowerCase()).eq("ativo", true).limit(1);
        if (temVinculoNoPortal(vinculo)) {
          const detalhe = `${email} tem acesso ativo ao portal do fornecedor; revogue o acesso antes de criar o usuario interno`;
          await registrar("create", email, {}, new Error(detalhe));
          registrarFalha = null;
          return scimErrorResponse(detalhe, 409, cors, "uniqueness");
        }
        const { data, error } = await supabaseAdmin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: displayName },
        });

        if (error && ehEmailDuplicado(error)) {
          await registrar("create", email, {}, error);
          registrarFalha = null;
          return scimErrorResponse(
            `userName ja existe: ${email}`,
            409,
            cors,
            "uniqueness",
          );
        }
        if (error) throw error;

        // handle_new_user so preenche a empresa quando existe uma unica: sem o vinculo,
        // o usuario criado ficaria fora do alcance do proprio token.
        if (restrito) {
          const { error: erroVinculo } = await supabaseAdmin.from("user_tenants").upsert(
            { user_id: data.user.id, tenant_id: tenantId, is_default: true },
            { onConflict: "user_id,tenant_id", ignoreDuplicates: true },
          );
          if (erroVinculo) {
            // Desfaz o cadastro para o IdP poder repetir o POST.
            await supabaseAdmin.auth.admin.deleteUser(data.user.id);
            throw erroVinculo;
          }
        }

        registrarFalha = null;
        await registrar("create", email, { scim_user_id: data.user.id });
        const scimUser = mapSupabaseUserToSCIM(data.user);
        // RFC 7644 §3.3: 201 response MUST include a Location header
        const locationHeader = `${url.origin}${url.pathname.replace(/\/$/, "")}/${data.user.id}`;
        return new Response(JSON.stringify(scimUser), {
          status: 201,
          headers: { ...buildResponseHeaders(cors), Location: locationHeader },
        });
      }

      // RFC 7644 §3.5.1 — PATCH: partial attribute update via Operations array
      if (req.method === "PATCH" && resourceId) {
        const rawBody = await req.json().catch(() => null);
        const parsed = ScimPatchSchema.safeParse(rawBody);
        if (!parsed.success) {
          return scimErrorResponse(
            parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
            400,
            cors,
            scimTypeDoCorpo(rawBody),
          );
        }

        // Map SCIM Operations to Supabase user_metadata fields
        const metaUpdates: Record<string, unknown> = {};
        // INT-05: `active` e o atributo que o IdP usa para desprovisionar (RFC 7643
        // §4.1.1). Antes ele caia no vazio: o PATCH respondia 200 com `active: true`
        // e o usuario continuava logando.
        let activeUpdate: boolean | undefined;
        for (const op of parsed.data.Operations) {
          const normalizedOp = op.op.toLowerCase();
          if (normalizedOp !== "replace" && normalizedOp !== "add") continue;
          // RFC 7644 §3.5.2: `path` pode vir ausente e o atributo viajar na raiz do
          // `value` -- e assim que o Azure AD manda a desativacao.
          const fonte: Record<string, unknown> = op.path
            ? { [op.path]: op.value }
            : (op.value && typeof op.value === "object"
              ? op.value as Record<string, unknown>
              : {});

          if ("displayName" in fonte) metaUpdates["full_name"] = fonte["displayName"];
          if ("active" in fonte) {
            const ativo = interpretarActive(fonte["active"]);
            if (ativo === undefined) {
              return scimErrorResponse(
                "active: valor invalido (esperado true ou false)",
                400,
                cors,
                "invalidValue",
              );
            }
            activeUpdate = ativo;
          }
        }

        const operacaoPatch = operacaoDoPatch(activeUpdate);
        registrarFalha = (e) => registrar(operacaoPatch, null, { scim_user_id: resourceId }, e);
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(resourceId, {
          user_metadata: metaUpdates,
          // INT-05: `active:false` revoga de verdade -- soft-ban do GoTrue bloqueia
          // login e refresh de sessao; `active:true` desfaz o ban.
          ...(activeUpdate === undefined ? {} : { ban_duration: activeUpdate ? "none" : BAN_DURATION_DESATIVADO }),
        });
        if (error) throw error;

        registrarFalha = null;
        await registrar(operacaoPatch, data.user.email ?? null, { scim_user_id: resourceId });
        return new Response(JSON.stringify(mapSupabaseUserToSCIM(data.user)), {
          status: 200,
          headers: buildResponseHeaders(cors),
        });
      }

      if (req.method === "DELETE" && resourceId) {
        // O e-mail so existe antes da exclusao: le agora para a trilha (melhor-esforco).
        const emailAntes = await supabaseAdmin.auth.admin.getUserById(resourceId)
          .then((r) => r.data?.user?.email ?? null)
          .catch(() => null);
        registrarFalha = (e) => registrar("delete", emailAntes, { scim_user_id: resourceId }, e);
        const { error } = await supabaseAdmin.auth.admin.deleteUser(resourceId);
        if (error) throw error;
        registrarFalha = null;
        await registrar("delete", emailAntes, { scim_user_id: resourceId });
        // RFC 7644 §3.6: 204 No Content — empty body
        return new Response(null, {
          status: 204,
          headers: { ...buildResponseHeaders(cors), "content-length": "0" },
        });
      }
    }

    return scimErrorResponse("Method not supported", 405, cors);

  } catch (error: unknown) {
    console.error("SCIM Error:", error);
    if (registrarFalha) await registrarFalha(error);
    const message = error instanceof Error ? error.message : "SCIM request failed";
    // RFC 7644 §3.12: all errors must use the SCIM Error schema
    return scimErrorResponse(message, 400, cors);
  }
});

/**
 * Usuarios da empresa: a do cadastro (`profiles.tenant_id`) manda; o vinculo em
 * `user_tenants` so vale para quem esta sem empresa no cadastro. O grupo vincula os
 * usuarios a todas as empresas dele (trg_grant_tenant_access), e excluir/desativar
 * atinge a conta inteira. A edge usa service_role (ignora RLS), entao o filtro e aqui.
 * Com `userId`, consulta so aquele usuario.
 */
// deno-lint-ignore no-explicit-any
async function usuariosDaEmpresa(cliente: any, tenantId: string, userId?: string): Promise<Set<string>> {
  const ids = new Set<string>();
  const fontes = [
    () => cliente.from("profiles").select("user_id").eq("tenant_id", tenantId),
    () => cliente.from("user_tenants").select("user_id").eq("tenant_id", tenantId),
    // Por ultimo, pois retira: cadastro em outra empresa (neq nao traz os nulos).
    () => cliente.from("profiles").select("user_id").neq("tenant_id", tenantId),
  ];
  for (const [i, fonte] of fontes.entries()) {
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      let consulta = fonte();
      if (userId) consulta = consulta.eq("user_id", userId);
      const { data, error } = await consulta
        .order("user_id")
        .range(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA - 1);
      if (error) throw error;
      for (const linha of data) i < 2 ? ids.add(linha.user_id) : ids.delete(linha.user_id);
      if (data.length < POR_PAGINA) break;
    }
  }
  return ids;
}

function mapSupabaseUserToSCIM(user: any) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: user.id,
    userName: user.email,
    displayName: user.user_metadata?.full_name || user.email,
    emails: [{ value: user.email, primary: true }],
    active: estaAtivo(user),
    meta: {
      resourceType: "User",
      created: user.created_at,
      lastModified: user.updated_at,
    },
  };
}
