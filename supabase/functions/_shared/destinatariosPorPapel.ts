/**
 * Destinatarios de notificacao por papel, agrupados pelo tenant de cada um.
 *
 * `user_roles` nao tem coluna de tenant (id, user_id, role, created_at), entao
 * `.in("role", [...])` devolve TODOS os usuarios daquele papel, de todas as
 * empresas. Quem notifica documento por documento usando essa lista crua manda o
 * vencimento de um cliente para o financeiro de outro -- estampar
 * `tenant_id: documento.tenant_id` na linha nao conserta nada: o `user_id` que
 * recebe continua sendo de outra empresa.
 *
 * O tenant de cada destinatario vem de `profiles.user_id -> profiles.tenant_id`.
 * Usuario com papel mas sem `tenant_id` no perfil fica de fora: nao ha como saber
 * a que cliente ele pertence, e enfileirar com o tenant do documento vazaria dado.
 *
 * Toda leitura lanca no erro: devolver mapa vazio em silencio apaga TODOS os
 * alertas de uma vez e ninguem descobre que eles pararam de sair.
 */

// deno-lint-ignore no-explicit-any
type Db = any;

export interface PapelRow {
  user_id: string;
  role: string;
}

export interface PerfilRow {
  user_id: string;
  tenant_id: string | null;
}

/** user_ids elegiveis agrupados pelo tenant do proprio perfil. */
export type DestinatariosPorTenant = Map<string, string[]>;

export function montarDestinatariosPorTenant(
  papeis: PapelRow[],
  perfis: PerfilRow[],
  papeisAceitos: readonly string[],
): DestinatariosPorTenant {
  const elegiveis = new Set(
    papeis.filter((p) => papeisAceitos.includes(p.role)).map((p) => p.user_id),
  );
  const porTenant: DestinatariosPorTenant = new Map();
  for (const perfil of perfis) {
    if (!perfil.tenant_id || !elegiveis.has(perfil.user_id)) continue;
    const atuais = porTenant.get(perfil.tenant_id) ?? [];
    if (!atuais.includes(perfil.user_id)) atuais.push(perfil.user_id);
    porTenant.set(perfil.tenant_id, atuais);
  }
  return porTenant;
}

/** Destinatarios de um documento. Tenant desconhecido => ninguem, nunca "todos". */
export function destinatariosDoTenant(
  mapa: DestinatariosPorTenant,
  tenantId: string | null | undefined,
): string[] {
  if (!tenantId) return [];
  return mapa.get(tenantId) ?? [];
}

/** Le `user_roles` + `profiles` e devolve o mapa pronto para os papeis pedidos. */
export async function carregarDestinatariosPorPapel(
  supabase: Db,
  papeisAceitos: readonly string[],
): Promise<DestinatariosPorTenant> {
  const { data: papeis, error: erroPapeis } = await supabase
    .from("user_roles")
    .select("user_id, role")
    .in("role", papeisAceitos);
  if (erroPapeis) throw new Error(`Falha ao ler user_roles: ${erroPapeis.message}`);

  const userIds = [...new Set(((papeis ?? []) as PapelRow[]).map((p) => p.user_id))];
  if (userIds.length === 0) return new Map();

  const { data: perfis, error: erroPerfis } = await supabase
    .from("profiles")
    .select("user_id, tenant_id")
    .in("user_id", userIds);
  if (erroPerfis) throw new Error(`Falha ao ler profiles: ${erroPerfis.message}`);

  return montarDestinatariosPorTenant(
    (papeis ?? []) as PapelRow[],
    (perfis ?? []) as PerfilRow[],
    papeisAceitos,
  );
}
