CREATE OR REPLACE FUNCTION public.scan_tables_without_pk(min_rows_critical bigint DEFAULT 1000000, allowlist text[] DEFAULT ARRAY['schema_migrations'::text, 'ar_internal_metadata'::text])
 RETURNS TABLE(table_name text, finding text, severity text, estimated_rows bigint, replica_identity text, in_publication boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_dedup_window interval := interval '24 hours';
  rec RECORD;
  v_dedup_key text;
  v_fix_sql text;
BEGIN
  FOR rec IN
    WITH cand AS (
      SELECT
        c.oid,
        c.relname::text AS tbl,
        c.relreplident,
        c.reltuples::bigint AS est_rows
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r','p')                    -- ordinary + partitioned root
        AND c.relpersistence = 'p'                    -- permanent only
        AND NOT COALESCE(c.relispartition, false)     -- skip child partitions
        AND c.relname <> ALL (allowlist)
    ),
    enriched AS (
      SELECT
        cand.tbl,
        cand.relreplident,
        cand.est_rows,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisprimary) AS has_pk,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND i.indisvalid) AS has_valid_replident_idx,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND NOT i.indisvalid) AS has_invalid_replident_idx,
        EXISTS(SELECT 1 FROM pg_publication_tables pt WHERE pt.schemaname = 'public' AND pt.tablename = cand.tbl) AS in_pub
      FROM cand
    ),
    findings AS (
      -- 1) No primary key
      SELECT tbl, 'no_primary_key'::text AS finding, est_rows, relreplident, in_pub
      FROM enriched WHERE NOT has_pk
      UNION ALL
      -- 2) REPLICA IDENTITY NOTHING (always critical for logical replication)
      SELECT tbl, 'replica_identity_nothing'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'n'
      UNION ALL
      -- 3) DEFAULT identity without PK backing it
      SELECT tbl, 'replica_identity_default_no_pk'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'd' AND NOT has_pk
      UNION ALL
      -- 4) USING INDEX pointing to an invalid/dropped index
      SELECT tbl, 'replica_identity_using_dropped_index'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'i' AND has_invalid_replident_idx AND NOT has_valid_replident_idx
    )
    SELECT
      f.tbl AS r_table_name,
      f.finding AS r_finding,
      CASE
        WHEN f.finding = 'replica_identity_nothing' THEN 'CRITICAL'
        WHEN f.in_pub THEN 'CRITICAL'
        WHEN f.est_rows >= min_rows_critical THEN 'CRITICAL'
        ELSE 'HIGH'
      END AS r_severity,
      f.est_rows AS r_estimated_rows,
      CASE f.relreplident
        WHEN 'd' THEN 'DEFAULT'
        WHEN 'n' THEN 'NOTHING'
        WHEN 'f' THEN 'FULL'
        WHEN 'i' THEN 'INDEX'
        ELSE f.relreplident::text
      END AS r_replica_identity,
      f.in_pub AS r_in_publication
    FROM findings f
    ORDER BY 3, 1, 2
  LOOP
    v_dedup_key := 'missing_pk:' || rec.r_table_name || ':' || rec.r_finding;

    v_fix_sql := CASE rec.r_finding
      WHEN 'no_primary_key' THEN
        format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(); ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);',
               rec.r_table_name, rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_default_no_pk' THEN
        format('ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);  -- ou REPLICA IDENTITY FULL como fallback',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_nothing' THEN
        format('ALTER TABLE public.%I REPLICA IDENTITY USING INDEX %I;  -- fallback: REPLICA IDENTITY FULL',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_using_dropped_index' THEN
        format('REINDEX TABLE public.%I; -- ou ALTER TABLE public.%I REPLICA IDENTITY USING INDEX <valid_idx>',
               rec.r_table_name, rec.r_table_name)
    END;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts sa
       WHERE sa.alert_type = 'db_missing_pk_or_replica_identity'
         AND sa.metadata->>'dedup_key' = v_dedup_key
         AND sa.created_at > now() - v_dedup_window
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'db_missing_pk_or_replica_identity',
        rec.r_severity,
        format('Tabela public.%s sem chave primaria utilizavel (%s)', rec.r_table_name, rec.r_finding),
        format('Tabela public.%s: %s (%s rows, identity=%s, in_publication=%s)',
               rec.r_table_name, rec.r_finding, rec.r_estimated_rows,
               rec.r_replica_identity, rec.r_in_publication),
        jsonb_build_object(
          'dedup_key', v_dedup_key,
          'table_name', rec.r_table_name,
          'finding', rec.r_finding,
          'estimated_rows', rec.r_estimated_rows,
          'replica_identity', rec.r_replica_identity,
          'in_publication', rec.r_in_publication,
          'fix_sql', v_fix_sql,
          'wave', 13
        )
      );
    END IF;

    table_name       := rec.r_table_name;
    finding          := rec.r_finding;
    severity         := rec.r_severity;
    estimated_rows   := rec.r_estimated_rows;
    replica_identity := rec.r_replica_identity;
    in_publication   := rec.r_in_publication;
    RETURN NEXT;
  END LOOP;
END;
$function$
