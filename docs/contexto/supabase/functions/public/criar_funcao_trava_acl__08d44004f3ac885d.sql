CREATE OR REPLACE FUNCTION public.criar_funcao_trava_acl(p_regprocedure text, p_papeis text[] DEFAULT ARRAY['service_role'::text, 'authenticated'::text])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_papel text;
begin
  if current_user not in ('postgres','supabase_admin') then
    raise exception 'apenas postgres/supabase_admin' using errcode = '42501';
  end if;
  if to_regprocedure(p_regprocedure) is null then
    raise exception 'funcao % nao existe', p_regprocedure;
  end if;

  execute format('revoke all on function %s from public', p_regprocedure);
  foreach v_papel in array p_papeis loop
    if v_papel not in ('anon','authenticated','service_role') then
      raise exception 'papel inesperado: %', v_papel;
    end if;
    execute format('grant execute on function %s to %I', p_regprocedure, v_papel);
  end loop;
end;
$function$
