// Quem recebe os alertas do cron de vencimento, por tenant.
//
// J7-34: a lista de destinatarios era `.in("role", ["admin","coordinator","buyer"])`
// e o mesmo array de user_ids era usado para cotacao, follow-up, pagamento a vencer,
// pagamento atrasado e contrato. Dois defeitos: (a) 'finance', o papel dono do
// contas-a-pagar, nunca recebia o aviso de pagamento; (b) nenhum filtro de tenant —
// com um segundo cliente na base, cada tenant veria os vencimentos do outro.
// `user_roles` nao tem coluna de tenant (id, user_id, role, created_at), por isso o
// tenant de cada destinatario vem de `profiles.user_id -> profiles.tenant_id`.

// deno-lint-ignore no-explicit-any
type Db = any;

/** Papeis que recebem alerta operacional de vencimento. */
export const PAPEIS_ALERTA = ["admin", "coordinator", "buyer", "finance"];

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

/**
 * Cruza papeis com perfis. Usuario com papel mas sem `tenant_id` no perfil fica de
 * fora: nao ha como saber a que cliente ele pertence e enfileirar o alerta com o
 * tenant do documento vazaria dado de outro cliente.
 */
export function montarDestinatarios(
  papeis: PapelRow[],
  perfis: PerfilRow[],
): DestinatariosPorTenant {
  const elegiveis = new Set(
    papeis.filter((p) => PAPEIS_ALERTA.includes(p.role)).map((p) => p.user_id),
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

/**
 * Le `user_roles` + `profiles` e devolve o mapa pronto.
 *
 * Lanca quando qualquer uma das duas leituras falha, como fazem todas as outras
 * consultas do `index.ts`. Ignorando o erro, um `profiles` indisponivel devolvia
 * mapa VAZIO e o cron seguia em silencio: nenhum destinatario para nenhum tenant,
 * ou seja os CINCO tipos de alerta (cotacao, follow-up, pagamento a vencer, atraso
 * e contrato vencendo) desapareciam de uma vez, sem nada no retorno dizendo que
 * houve falha. Alerta que nao chega e pior quando ninguem sabe que nao chegou.
 */
export async function carregarDestinatarios(supabase: Db): Promise<DestinatariosPorTenant> {
  const { data: papeis, error: erroPapeis } = await supabase
    .from("user_roles")
    .select("user_id, role")
    .in("role", PAPEIS_ALERTA);
  if (erroPapeis) throw new Error(`Falha ao ler user_roles: ${erroPapeis.message}`);

  const userIds = [...new Set(((papeis ?? []) as PapelRow[]).map((p) => p.user_id))];
  if (userIds.length === 0) return new Map();

  const { data: perfis, error: erroPerfis } = await supabase
    .from("profiles")
    .select("user_id, tenant_id")
    .in("user_id", userIds);
  if (erroPerfis) throw new Error(`Falha ao ler profiles: ${erroPerfis.message}`);

  return montarDestinatarios((papeis ?? []) as PapelRow[], (perfis ?? []) as PerfilRow[]);
}
