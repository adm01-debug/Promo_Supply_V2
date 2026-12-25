CREATE OR REPLACE FUNCTION public.chaves_sem_dono()
 RETURNS TABLE(tabela text, entidade text, coluna text, dono text, sem_chave bigint, total bigint)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  alvo record;
  faltam bigint;
  tudo bigint;
begin
  for alvo in
    select a.tabela, a.entidade, r.coluna, r.dono
      from public.chave_mestra_alvo a
      join public.chave_mestra_registro r on r.entidade = a.entidade
     order by a.tabela
  loop
    if to_regclass(alvo.tabela) is null then
      continue;
    end if;
    if not exists (
      select 1 from pg_attribute
       where attrelid = to_regclass(alvo.tabela)
         and attname = alvo.coluna
         and attnum > 0
         and not attisdropped
    ) then
      continue;
    end if;
    execute format('select count(*) filter (where %I is null), count(*) from %s', alvo.coluna, alvo.tabela)
       into faltam, tudo;
    return query select alvo.tabela, alvo.entidade, alvo.coluna, alvo.dono, faltam, tudo;
  end loop;
end;
$function$
