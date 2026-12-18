-- Prova que NENHUMA FK das tabelas tocadas ficou sem indice que a cubra pelo prefixo das
-- colunas -- e' o mesmo criterio do lint fk_without_index do snapshot.
\set ON_ERROR_STOP on

DO $t$
DECLARE v_resto text;
BEGIN
  SELECT string_agg(c.conrelid::regclass || '.' || c.conname, ', ') INTO v_resto
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
   WHERE c.contype = 'f' AND n.nspname = 'public'
     AND NOT EXISTS (
       SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND (i.indkey::smallint[])[0:array_length(c.conkey, 1) - 1] @> c.conkey
          AND array_length(c.conkey, 1) = array_length(c.conkey, 1)
          AND (SELECT array_agg(k ORDER BY o) FROM unnest(i.indkey::smallint[]) WITH ORDINALITY AS u(k, o)
                WHERE o <= array_length(c.conkey, 1)) = c.conkey::smallint[]
     );
  IF v_resto IS NOT NULL THEN
    RAISE EXCEPTION 'FK sem indice depois da migration: %', v_resto;
  END IF;
  RAISE NOTICE 'nenhuma FK de public ficou sem indice';
END $t$;

DO $t$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n
    FROM pg_class t JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname IN ('evento_destinos','evento_inbox','evento_publicacao_falha','outbox_entregas',
                       'xbz_api_cache','audit_logs_ancora','cron_watchdog_seen','fk_tenant_zero_movidas',
                       'outbox')
     AND coalesce(obj_description(t.oid, 'pg_class'), '') <> '';
  IF v_n <> 9 THEN RAISE EXCEPTION 'esperava 9 tabelas comentadas, achei %', v_n; END IF;
  RAISE NOTICE '9 tabelas service_role-only documentadas (as 9 do lint rls_no_policies)';
END $t$;
