CREATE OR REPLACE FUNCTION public.acesso_pode(p_entidade text, p_acao text, p_alvo uuid DEFAULT NULL::uuid, p_time text DEFAULT NULL::text, p_sistema text DEFAULT NULL::text, p_escopo text DEFAULT 'P'::text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sistema text := coalesce(nullif(btrim(coalesce(p_sistema, '')), ''),
                             nullif(btrim(coalesce(p_entidade, '')), ''));
  v_eu      uuid := public.acesso_meu_colaborador_id();
  v_meu_dep text;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'acesso_pode_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  if public.acesso_tem_papel('*', v_sistema) or public.acesso_tem_papel('admin', v_sistema) then
    return true;
  end if;
  if v_eu is null then
    return false;
  end if;
  if p_escopo = 'P' then
    if p_alvo is null or p_alvo = v_eu then
      return p_alvo = v_eu;
    end if;
    -- delegacao cobre o caso de quem assumiu a fila de outra pessoa (ferias)
    return public.acesso_pode(p_entidade, p_acao, p_alvo, p_time, v_sistema, 'D');
  end if;
  if p_escopo = 'T' then
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and (p_time is null or p_time = v_meu_dep);
  end if;
  if p_escopo = 'D' then
    return p_alvo is not null and exists (
      select 1 from public.acesso_delegacao d
       where d.para_colaborador = v_eu
         and d.de_colaborador = p_alvo
         and d.revogada_em is null
         and now() between d.inicio and d.fim);
  end if;
  raise exception 'acesso_pode_escopo_invalido: %', p_escopo using errcode = '22023';
end;
$function$
