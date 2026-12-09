CREATE OR REPLACE FUNCTION public.scan_fk_orfaos_listar()
 RETURNS TABLE(tabela text, constraint_name text, pai text, colunas text, validada boolean, orfaos bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
declare
  r record;
  v_orfaos bigint;
begin
  for r in
    select c.conname,
           cl.relname as tabela,
           cp.relnamespace::regnamespace::text || '.' || cp.relname as pai,
           cp.oid::regclass as pai_rel,
           c.conrelid::regclass as filho_rel,
           c.convalidated,
           (select string_agg(format('c.%I', ca.attname), ', ' order by u.ord)
              from unnest(c.conkey) with ordinality as u(attnum, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.attnum
           ) as filho_cols,
           (select string_agg(format('p.%I', pa.attname), ', ' order by u.ord)
              from unnest(c.confkey) with ordinality as u(attnum, ord)
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.attnum
           ) as pai_cols,
           (select string_agg(format('c.%I = p.%I', ca.attname, pa.attname), ' and ' order by u.ord)
              from unnest(c.conkey, c.confkey) with ordinality as u(ck, fk, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.ck
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.fk
           ) as juncao
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_class cp on cp.oid = c.confrelid
     where c.contype = 'f'
       and ns.nspname = 'public'
       and not c.convalidated
     order by 1, 2
  loop
    execute format('select count(*) from %s c where not exists (select 1 from %s p where %s)',
                   r.filho_rel, r.pai_rel, r.juncao) into v_orfaos;
    tabela := r.tabela;
    constraint_name := r.conname;
    pai := r.pai;
    colunas := r.filho_cols;
    validada := r.convalidated;
    orfaos := v_orfaos;
    return next;
  end loop;
end
$function$
