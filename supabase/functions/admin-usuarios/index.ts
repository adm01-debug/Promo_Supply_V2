// Edge Function: admin-usuarios (CRUD-01)
// Ativar/desativar usuario e ler o estado de ativacao. Papel (user_roles) e dados de
// perfil (profiles) o admin escreve direto pelo front, porque a RLS ja permite
// ("Admins can manage all roles/profiles"); o ban do GoTrue, nao: so a service_role altera.
// - Requer JWT valido de usuario com role 'admin' (via public.has_role).
// - POST { acao: "status" }                        -> { usuarios: [{ user_id, ativo, ultimo_login }] }
// - POST { acao: "definir_ativo", user_id, ativo } -> { user_id, ativo }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { buildResponseHeaders } from "../_shared/http.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import {
  BAN_DURATION_ATIVO,
  BAN_DURATION_DESATIVADO,
  estaAtivo,
  interpretarCorpo,
} from "./acoes.ts";

const POR_PAGINA = 1000;
const MAX_PAGINAS = 10;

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
    return json({ error: "Corpo inválido." }, cors, 400);
  }
  const acao = interpretarCorpo(corpo);
  if ("erro" in acao) return json({ error: acao.erro }, cors, 400);

  if (acao.acao === "status") {
    const usuarios: { user_id: string; ativo: boolean; ultimo_login: string | null }[] = [];
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
      const { data, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: POR_PAGINA });
      if (error) return json({ error: "Não foi possível ler os usuários." }, cors, 500);
      for (const u of data.users) {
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

  const { error: banErr } = await admin.auth.admin.updateUserById(acao.userId, {
    ban_duration: acao.ativo ? BAN_DURATION_ATIVO : BAN_DURATION_DESATIVADO,
  });
  if (banErr) {
    console.error("admin-usuarios: falha ao atualizar ban", { alvo: acao.userId, mensagem: banErr.message });
    return json({ error: "Não foi possível alterar o estado do usuário." }, cors, 500);
  }
  console.log("admin-usuarios: estado alterado", { admin: userData.user.id, alvo: acao.userId, ativo: acao.ativo });
  return json({ user_id: acao.userId, ativo: acao.ativo }, cors);
});
