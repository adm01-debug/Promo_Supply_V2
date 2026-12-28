CREATE OR REPLACE FUNCTION public.guard_pedido_triagem_do_estoki()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon')
     and (new.triagem_resumo is distinct from (case when tg_op = 'UPDATE' then old.triagem_resumo end)
          or new.triagem_ok_em is distinct from (case when tg_op = 'UPDATE' then old.triagem_ok_em end)) then
    raise exception 'A triagem vem do Estoki e não pode ser alterada no Supply.' using errcode = '42501';
  end if;
  return new;
end;
$function$
