import type { ApprovalRule } from './approvalWorkflowTypes';

/**
 * `approval_rules.aprovadores` e' jsonb com a forma `[{ user_id, ordem }]`, mas
 * regras antigas (ou gravadas por SQL/backfill) trazem `id` no lugar de
 * `user_id`. Ler so `user_id` fazia a regra existir e o workflow nascer com
 * `aprovador_id` nulo ? o passo ninguem conseguia aprovar.
 */
export const resolverAprovadoresRegra = (
  regra?: Partial<Pick<ApprovalRule, 'aprovadores'>> | null,
): string[] => {
  const lista = regra?.aprovadores;
  if (!Array.isArray(lista)) return [];
  return (lista as Array<{ user_id?: string; id?: string }>)
    .map((a) => (a as { user_id?: string; id?: string } | null))
    .map((a) => a?.user_id || a?.id || '')
    .filter((id): id is string => Boolean(id));
};
