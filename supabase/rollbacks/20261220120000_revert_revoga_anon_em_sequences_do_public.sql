-- Reverte 20261220120000_revoga_anon_em_sequences_do_public.sql
--
-- Devolve a `anon` os privilegios que o default do Supabase dava nestas 5
-- sequences, e apaga os comentarios das duas tabelas sem produtor.
--
-- ATENCAO: rodar isto reabre o buraco. `UPDATE` em
-- `public.audit_logs_sequencia_seq` e o privilegio que `setval()` exige, e essa
-- sequence e a ancora da cadeia de hash de `public.audit_logs`. So reverta para
-- diagnosticar uma quebra causada por esta migration.

GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.audit_logs_sequencia_seq      TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.checkpoint_snapshots_id_seq   TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.deadlock_snapshots_id_seq     TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.temp_file_snapshots_id_seq    TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.wal_rate_snapshots_id_seq     TO anon;

-- Devolve tambem o privilegio padrao, para que sequence nova volte a nascer com
-- anon -- que e exatamente o que a migration fechou. Mesma ressalva de membro de
-- role: so mexe no que der.
DO $padrao$
DECLARE
  v_role text;
BEGIN
  IF to_regrole('anon') IS NULL THEN RETURN; END IF;
  FOREACH v_role IN ARRAY ARRAY['postgres', 'supabase_admin'] LOOP
    CONTINUE WHEN to_regrole(v_role) IS NULL;
    CONTINUE WHEN NOT pg_has_role(current_user, v_role, 'USAGE');
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO anon',
      v_role
    );
  END LOOP;
END
$padrao$;

COMMENT ON TABLE public.checkpoint_snapshots IS NULL;
COMMENT ON TABLE public.wal_rate_snapshots    IS NULL;
