-- DIAGNOSTICO DESCARTavel: aborta de proposito e nao deixa rastro.
DO $$
DECLARE v text;
BEGIN
  SELECT string_agg(version || '=' || name, ' | ' ORDER BY version) INTO v
  FROM supabase_migrations.schema_migrations
  WHERE version >= '20261128000000';
  RAISE EXCEPTION 'APLICADAS_DESDE_261128: %', coalesce(v, 'NENHUMA');
END $$;
