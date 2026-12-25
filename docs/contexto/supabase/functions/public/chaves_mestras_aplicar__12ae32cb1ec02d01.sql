CREATE OR REPLACE FUNCTION public.chaves_mestras_aplicar()
 RETURNS TABLE(tabela text, coluna text, acao text)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  alvo record;
  indice text;
  existe boolean;
begin
  for alvo in
    select a.tabela, r.coluna, r.tipo, r.comentario
      from public.chave_mestra_alvo a
      join public.chave_mestra_registro r on r.entidade = a.entidade
     order by a.tabela
  loop
    if to_regclass(alvo.tabela) is null then
      return query select alvo.tabela, alvo.coluna, 'tabela_inexistente'::text;
      continue;
    end if;

    select exists (
      select 1 from pg_attribute
       where attrelid = to_regclass(alvo.tabela)
         and attname = alvo.coluna
         and attnum > 0
         and not attisdropped
    ) into existe;

    if existe then
      return query select alvo.tabela, alvo.coluna, 'ja_existia'::text;
    else
      execute format('alter table %s add column %I %s', alvo.tabela, alvo.coluna, alvo.tipo);
      return query select alvo.tabela, alvo.coluna, 'coluna_criada'::text;
    end if;

    indice := format('ix_%s_%s', replace(alvo.tabela, '.', '_'), alvo.coluna);
    execute format('create index if not exists %I on %s (%I)', indice, alvo.tabela, alvo.coluna);
    execute format('comment on column %s.%I is %L', alvo.tabela, alvo.coluna, alvo.comentario);
  end loop;
end;
$function$
