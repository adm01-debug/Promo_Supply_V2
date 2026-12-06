CREATE OR REPLACE FUNCTION public.scan_fk_without_cascade_listar()
 RETURNS TABLE(severity text, child_table text, constraint_name text, parent text, coluna text, coluna_obrigatoria boolean, delete_action text, update_action text, suggested_sql text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT
    CASE
      WHEN f.confdeltype = 'a' AND f.pai_raiz THEN 'HIGH'
      WHEN f.confdeltype = 'a' THEN 'MEDIUM'
      ELSE 'LOW'
    END,
    f.child_table,
    f.constraint_name,
    f.parent_schema || '.' || f.parent_table,
    f.child_cols,
    f.obrigatoria,
    f.del_action,
    f.upd_action,
    format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %I.%I ON DELETE %s ON UPDATE CASCADE;  -- %s',
      f.child_table, f.constraint_name, f.constraint_name,
      f.child_cols, f.parent_schema, f.parent_table,
      CASE
        WHEN f.pai_raiz        THEN 'RESTRICT'
        WHEN NOT f.obrigatoria THEN 'SET NULL'
        ELSE 'CASCADE'
      END,
      CASE
        WHEN f.pai_raiz THEN
          'pai raiz: a exclusao deve falhar alto, nao varrer os dados do tenant em silencio'
        WHEN NOT f.obrigatoria THEN
          'coluna aceita nulo: o registro fica e perde o vinculo'
        ELSE
          'coluna obrigatoria: linha de detalhe nao existe sem o pai'
      END
    )
  FROM (
    SELECT
      c.conname AS constraint_name,
      cl_child.relname AS child_table,
      cl_parent.relname AS parent_table,
      ns_parent.nspname AS parent_schema,
      c.confdeltype,
      c.confupdtype,
      cl_parent.relname = ANY(ARRAY['tenants','organizations','profiles','user_roles']) AS pai_raiz,
      CASE c.confdeltype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS del_action,
      CASE c.confupdtype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS upd_action,
      (SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
         FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS child_cols,
      -- FK composta so e' obrigatoria se TODAS as colunas forem NOT NULL.
      (SELECT bool_and(att.attnotnull)
         FROM unnest(c.conkey) AS u(attnum)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS obrigatoria
    FROM pg_constraint c
    JOIN pg_class cl_child ON cl_child.oid = c.conrelid
    JOIN pg_namespace ns_child ON ns_child.oid = cl_child.relnamespace
    JOIN pg_class cl_parent ON cl_parent.oid = c.confrelid
    JOIN pg_namespace ns_parent ON ns_parent.oid = cl_parent.relnamespace
    WHERE c.contype = 'f'
      AND ns_child.nspname = 'public'
      AND ns_parent.nspname NOT IN ('auth','storage','realtime','vault','supabase_functions')
  ) f
  WHERE f.confdeltype = 'a' OR f.confupdtype = 'a'
  ORDER BY 1, 2, 3;
$function$
