import { buildResponseHeaders } from "./http.ts";

/**
 * A conta externa do portal do fornecedor usa o papel `supplier` (migration 20270111120000).
 * Ela autentica no mesmo Auth, entao `getUser()` devolve um usuario valido: edge aberta a
 * "qualquer logado" (IA paga, catalogo com preco de custo, dado operacional) precisa exigir
 * sessao INTERNA. `user.role` e' `auth.users.role`; usuario interno e' `authenticated`.
 */
export function ehSessaoInterna(user: { role?: string | null } | null | undefined): boolean {
  return user?.role === "authenticated";
}

export function recusarSessaoExterna(cors: Record<string, string>): Response {
  return new Response(JSON.stringify({ error: "Acesso restrito a usuários internos" }), {
    status: 403,
    headers: buildResponseHeaders(cors),
  });
}
