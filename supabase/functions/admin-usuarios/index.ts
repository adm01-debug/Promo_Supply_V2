// Edge Function: admin-usuarios (CRUD-01)
// Ativar/desativar usuario e ler o estado de ativacao. Papel (user_roles) e dados de
// perfil (profiles) o admin escreve direto pelo front, porque a RLS ja permite
// ("Admins can manage all roles/profiles"); o ban do GoTrue, nao: so a service_role altera.
// - Requer JWT valido de usuario com role 'admin' (via public.has_role).
// - Escopo de grupo: o admin so enxerga/age em usuarios do proprio grupo (mais os sem grupo),
//   mesma semantica de public.perfil_no_meu_grupo (#929). service_role ignora RLS, entao e aqui.
// - POST { acao: "status" }                        -> { usuarios: [{ user_id, ativo, ultimo_login }] }
// - POST { acao: "definir_ativo", user_id, ativo } -> { user_id, ativo }
//   403 alvo de outro grupo · 404 alvo sem perfil · 409 desativaria o ultimo admin ativo.
//   Toda mudanca grava em public.audit_logs (fallback security_logs).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import {
  analisarContrato,
  ehErroDeContrato,
  erroCorpoNaoEJson,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { AdminUsuariosContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "admin-usuarios", version: "v1" };
import { buildResponseHeaders } from "../_shared/http.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import {
  BAN_DURATION_ATIVO,
  BAN_DURATION_DESATIVADO,
  estaAtivo,
  interpretarCorpo,
  mesmoGrupo,
  montarAuditLog,
  montarSecurityLog,
  podeDesativar,
  type DadosAuditoria,
  type PerfilGrupo,
} from "./acoes.ts";

const POR_PAGINA = 1000;
const MAX_PAGINAS = 10;

// deno-lint-ignore no-explicit-any
type Admin = any;
type PerfilLinha = { user_id: string; tenant_id: string | null; current_organization_id: string | null };

async function lerTudo<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[] | null> {
  const linhas: T[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const { data, error } = await consulta(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA - 1);
    if (error || !data) return null;
    linhas.push(...data);
    if (data.length < POR_PAGINA) break;
  }
  return linhas;
}

async function orgDosTenants(admin: Admin): Promise<Map<string, string | null> | null> {
  const t = await lerTudo<{ id: string; organization_id: string | null }>((de, ate) =>
    admin.from("tenants").select("id, organization_id").order("id").range(de, ate));
  return t && new Map(t.map((x) => [x.id, x.organization_id]));
}

function grupoDoPerfil(p: PerfilLinha, orgs: Map<string, string | null>): PerfilGrupo {
  return {
    tenantId: p.tenant_id,
    orgId: p.current_organization_id,
    orgDoTenant: p.tenant_id ? (orgs.get(p.tenant_id) ?? null) : null,
  };
}

/** Admins (user_roles) ativos, sem contar `excluirId`. Ban lido do GoTrue. */
async function contarAdminsAtivos(admin: Admin, excluirId: string | null): Promise<number | null> {
  const { data, error } = await admin.from("user_roles").select("user_id").eq("role", "admin");
  if (error || !data) return null;
  const ids = [...new Set((data as { user_id: string }[]).map((r) => r.user_id))].filter((id) => id !== excluirId);
  let ativos = 0;
  for (const id of ids) {
    const { data: u, error: e } = await admin.auth.admin.getUserById(id);
    if (e || !u?.user) continue;
    if (estaAtivo(u.user as unknown as { banned_until?: string | null })) ativos++;
  }
  return ativos;
}

async function auditar(admin: Admin, d: DadosAuditoria): Promise<void> {
  const linha = montarAuditLog(d);
  if (linha) {
    const { error } = await admin.from("audit_logs").insert(linha);
    if (!error) return;
    console.error("admin-usuarios: falha em audit_logs, usando security_logs", { mensagem: error.message });
  }
  const { error } = await admin.from("security_logs").insert(montarSecurityLog(d));
  if (error) console.error("admin-usuarios: falha ao auditar mudanca de estado", { alvo: d.alvoId, mensagem: error.message });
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
  if (!SUPABASE_URL || !SERVICE_ROLE || !ANON_KEY) {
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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: isAdmin, error: roleErr } = await admin.rpc("has_role", {
    _user_id: userData.user.id,
    _role: "admin",
  });
  if (roleErr) return json({ error: "Role check failed" }, cors, 500);
  if (!isAdmin) return json({ error: "Forbidden" }, cors, 403);

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return respostaDeContrato(erroCorpoNaoEJson(CONTRATO), crypto.randomUUID().slice(0, 8), cors);
  }
  try {
    // Porteiro: acao conhecida, user_id uuid e ativo booleano saem como 422 com
    // a lista de campos. `interpretarCorpo` segue abaixo com a mesma regra, como
    // segunda barreira.
    analisarContrato(AdminUsuariosContract, corpo, CONTRATO);
  } catch (err) {
    if (!ehErroDeContrato(err)) throw err;
    return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
  }
  const acao = interpretarCorpo(corpo);
  if ("erro" in acao) return json({ error: acao.erro }, cors, 400);

  const { data: perfilAdmin, error: perfilAdminErr } = await admin
    .from("profiles")
    .select("user_id, tenant_id, current_organization_id")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (perfilAdminErr) return json({ error: "Não foi possível ler o perfil do administrador." }, cors, 500);
  const grupoAdmin: string | null = perfilAdmin?.current_organization_id ?? null;

  if (acao.acao === "status") {
    const orgs = await orgDosTenants(admin);
    const perfis = await lerTudo<PerfilLinha>((de, ate) =>
      admin.from("profiles").select("user_id, tenant_id, current_organization_id").order("user_id").range(de, ate));
    if (!orgs || !perfis) return json({ error: "Não foi possível ler os usuários." }, cors, 500);
    const visiveis = new Set(perfis.filter((p) => mesmoGrupo(grupoAdmin, grupoDoPerfil(p, orgs))).map((p) => p.user_id));
    const usuarios: { user_id: string; ativo: boolean; ultimo_login: string | null }[] = [];
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
      const { data, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: POR_PAGINA });
      if (error) return json({ error: "Não foi possível ler os usuários." }, cors, 500);
      for (const u of data.users) {
        if (!visiveis.has(u.id)) continue;
        usuarios.push({ user_id: u.id, ativo: estaAtivo(u as unknown as { banned_until?: string | null }), ultimo_login: u.last_sign_in_at ?? null });
      }
      if (data.users.length < POR_PAGINA) break;
    }
    return json({ usuarios }, cors);
  }

  // Desativar a propria conta trancaria o admin fora sem volta pela UI.
  if (acao.userId === userData.user.id && !acao.ativo) {
    return json({ error: "Você não pode desativar a sua própria conta." }, cors, 400);
  }

  const { data: perfilAlvo, error: perfilAlvoErr } = await admin
    .from("profiles")
    .select("user_id, tenant_id, current_organization_id")
    .eq("user_id", acao.userId)
    .maybeSingle();
  if (perfilAlvoErr) return json({ error: "Não foi possível ler o usuário." }, cors, 500);
  if (!perfilAlvo) return json({ error: "Usuário não encontrado." }, cors, 404);
  const orgs = await orgDosTenants(admin);
  if (!orgs) return json({ error: "Não foi possível ler o usuário." }, cors, 500);
  if (!mesmoGrupo(grupoAdmin, grupoDoPerfil(perfilAlvo, orgs))) {
    return json({ error: "Você só pode gerenciar usuários do seu grupo." }, cors, 403);
  }

  const { data: alvoAuth, error: alvoAuthErr } = await admin.auth.admin.getUserById(acao.userId);
  if (alvoAuthErr || !alvoAuth?.user) return json({ error: "Usuário não encontrado." }, cors, 404);
  const ativoAntes = estaAtivo(alvoAuth.user as unknown as { banned_until?: string | null });

  let alvoEhAdmin = false;
  if (!acao.ativo) {
    const { data: papeis, error: papeisErr } = await admin.from("user_roles").select("role").eq("user_id", acao.userId);
    if (papeisErr) return json({ error: "Não foi possível verificar o papel do usuário." }, cors, 500);
    alvoEhAdmin = (papeis ?? []).some((r: { role: string }) => r.role === "admin");
    if (alvoEhAdmin) {
      const restantes = await contarAdminsAtivos(admin, acao.userId);
      if (restantes === null) return json({ error: "Não foi possível verificar os administradores." }, cors, 500);
      if (!podeDesativar(true, restantes)) {
        return json({ error: "Não é possível desativar o último administrador ativo." }, cors, 409);
      }
    }
  }

  const { error: banErr } = await admin.auth.admin.updateUserById(acao.userId, {
    ban_duration: acao.ativo ? BAN_DURATION_ATIVO : BAN_DURATION_DESATIVADO,
  });
  if (banErr) {
    console.error("admin-usuarios: falha ao atualizar ban", { alvo: acao.userId, mensagem: banErr.message });
    return json({ error: "Não foi possível alterar o estado do usuário." }, cors, 500);
  }
  // Dois admins desativando um ao outro ao mesmo tempo passam juntos pela checagem acima:
  // reconfere depois do ban e desfaz se nao sobrou nenhum admin ativo.
  if (alvoEhAdmin) {
    const ativos = await contarAdminsAtivos(admin, null);
    if (ativos === 0) {
      await admin.auth.admin.updateUserById(acao.userId, { ban_duration: BAN_DURATION_ATIVO });
      return json({ error: "Não é possível desativar o último administrador ativo." }, cors, 409);
    }
  }

  await auditar(admin, {
    adminId: userData.user.id,
    adminEmail: userData.user.email ?? null,
    alvoId: acao.userId,
    ativoAntes,
    ativoDepois: acao.ativo,
    tenantId: perfilAdmin?.tenant_id ?? perfilAlvo.tenant_id ?? null,
    orgId: grupoAdmin,
  });
  console.log("admin-usuarios: estado alterado", { admin: userData.user.id, alvo: acao.userId, ativo: acao.ativo });
  return json({ user_id: acao.userId, ativo: acao.ativo }, cors);
});
