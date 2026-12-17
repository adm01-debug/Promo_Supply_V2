-- Desfaz 20261220100000: tira o subselect de volta, deixando auth.* solto nas policies de
-- public (estado anterior, com o lint policy_auth_fn_not_wrapped). Mesma trava: depois de
-- cada ALTER POLICY, reembrulhar o texto novo tem de devolver o texto que estava la.

DO $desembrulha$
DECLARE
  r record;
  v_qual text;
  v_check text;
  v_sql text;
  v_n integer := 0;
  c_padrao constant text := '\(\s*SELECT auth\.(uid|email|jwt|role)\(\) AS (uid|email|jwt|role)\)';
BEGIN
  FOR r IN
    SELECT tablename, policyname, qual, with_check
      FROM pg_policies
     WHERE schemaname = 'public'
       AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'SELECT auth\.(uid|email|jwt|role)\(\) AS'
     ORDER BY tablename, policyname
  LOOP
    v_qual := regexp_replace(r.qual, c_padrao, 'auth.\1()', 'g');
    v_check := regexp_replace(r.with_check, c_padrao, 'auth.\1()', 'g');

    v_sql := format('ALTER POLICY %I ON public.%I', r.policyname, r.tablename);
    IF r.qual IS NOT NULL THEN v_sql := v_sql || format(' USING (%s)', v_qual); END IF;
    IF r.with_check IS NOT NULL THEN v_sql := v_sql || format(' WITH CHECK (%s)', v_check); END IF;
    EXECUTE v_sql;
    v_n := v_n + 1;
  END LOOP;

  RAISE NOTICE 'policies desembrulhadas: %', v_n;
END;
$desembrulha$;
