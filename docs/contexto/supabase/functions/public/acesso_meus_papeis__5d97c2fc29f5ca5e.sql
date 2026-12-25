CREATE OR REPLACE FUNCTION public.acesso_meus_papeis(p_sistema text DEFAULT NULL::text)
 RETURNS TABLE(sistema text, papel text, origem text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with eu as (select public.acesso_meu_colaborador_id() as id),
  direto as (
    select p.sistema, p.papel, 'proprio'::text as origem
      from public.acesso_papeis p, eu
     where p.colaborador_id = eu.id
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and (p_sistema is null or p.sistema = p_sistema)
  ),
  delegado as (
    select p.sistema, p.papel, 'delegado'::text as origem
      from public.acesso_delegacao d
      join public.acesso_papeis p on p.colaborador_id = d.de_colaborador
      , eu
     where d.para_colaborador = eu.id
       and d.revogada_em is null
       and now() between d.inicio and d.fim
       and (cardinality(d.papeis) = 0 or p.papel = any (d.papeis))
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and (p_sistema is null or p.sistema = p_sistema)
  )
  select * from direto
  union
  select * from delegado;
$function$
