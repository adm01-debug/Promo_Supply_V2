/**
 * QA-051: a empresa dona de um pedido vindo do portal SPOT.
 *
 * Fica em modulo proprio porque `index.ts` chama `Deno.serve` no topo: importar
 * o index num teste subiria um servidor. Aqui a regra fica testavel sozinha.
 */

// deno-lint-ignore no-explicit-any
type Db = any;

/**
 * O portal SPOT usa UMA conta para o projeto inteiro, entao o pedido que chega
 * por ele nao traz empresa. Mesma regra de `spot-api/index.ts:103`: so resolve
 * quando existe exatamente UMA empresa cadastrada. Com zero ou com varias
 * devolve null — adivinhar o dono de um pedido e pior que deixar sem dono.
 */
export async function resolveTenantDoProjeto(supabase: Db): Promise<string | null> {
  try {
    const { data, error } = await supabase.from("tenants").select("id").limit(2);
    if (error || !data || data.length !== 1) return null;
    return (data[0] as { id: string }).id ?? null;
  } catch {
    // Falha ao consultar nao pode derrubar a sincronizacao de pedidos.
    return null;
  }
}

/**
 * Parte de empresa da linha de `spot_pedidos`.
 *
 * Omitir a chave quando nao houve empresa preserva a atribuicao existente: o
 * PostgREST so atualiza as colunas enviadas, e mandar `tenant_id: null`
 * APAGARIA o dono de um pedido que o cron do `spot-api` ja tinha atribuido
 * (mesma precaucao de spot-api/index.ts:519).
 */
export function chaveEmpresaPedido(empresa: string | null | undefined): { tenant_id?: string } {
  return empresa ? { tenant_id: empresa } : {};
}
