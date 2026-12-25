CREATE OR REPLACE FUNCTION public.acesso_auditar(p_entidade text, p_entidade_id text, p_acao text, p_colaborador_id uuid DEFAULT NULL::uuid, p_antes jsonb DEFAULT NULL::jsonb, p_depois jsonb DEFAULT NULL::jsonb, p_origem text DEFAULT 'app'::text, p_tenant_id uuid DEFAULT NULL::uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id bigint;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'auditoria_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  insert into public.acesso_auditoria
    (tenant_id, entidade, entidade_id, acao, colaborador_id, ator_user_id, antes, depois, origem)
  values
    (p_tenant_id, btrim(p_entidade), p_entidade_id, btrim(p_acao),
     coalesce(p_colaborador_id, public.acesso_meu_colaborador_id()), auth.uid(),
     p_antes, p_depois, coalesce(p_origem, 'app'))
  returning id into v_id;
  return v_id;
end;
$function$
