-- Provas estruturais da migration 20261220100000 (auth.* em subselect nas policies).
\set ON_ERROR_STOP on

-- 1) Nenhuma policy de public ficou com auth.* fora de subselect.
DO $t$
DECLARE v_n int; v_lista text;
BEGIN
  SELECT count(*), string_agg(tablename || '.' || policyname, ', ') INTO v_n, v_lista
    FROM pg_policies
   WHERE schemaname = 'public'
     AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'auth\.(uid|email|jwt|role)\(\)'
     AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) !~* '\(\s*SELECT\s+auth\.(uid|email|jwt|role)\(\)';
  IF v_n > 0 THEN RAISE EXCEPTION '1) sobraram % policies sem subselect: %', v_n, v_lista; END IF;
  RAISE NOTICE '1) nenhuma policy reavalia auth.* por linha';
END $t$;

-- 2) As 8 policies do stub continuam existindo, com o mesmo cmd, tipo e roles.
DO $t$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM pg_policies WHERE schemaname = 'public';
  IF v_n <> 9 THEN RAISE EXCEPTION '2) esperava 9 policies, achei %', v_n; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'travas' AND policyname = 'tenant_isolation_travas'
       AND permissive = 'RESTRICTIVE' AND cmd = 'ALL' AND roles = '{authenticated}'
  ) THEN
    RAISE EXCEPTION '2) a policy RESTRICTIVE perdeu tipo, cmd ou roles';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND policyname = 'Users can create their own sessions'
       AND qual IS NOT NULL
  ) THEN
    RAISE EXCEPTION '2) policy de INSERT ganhou USING que nao tinha';
  END IF;
  RAISE NOTICE '2) cmd, tipo e roles preservados';
END $t$;

-- 3) Desembrulhar o texto novo devolve o texto original de cada forma conhecida.
DO $t$
DECLARE v_q text;
BEGIN
  SELECT qual INTO v_q FROM pg_policies
   WHERE schemaname = 'public' AND policyname = 'Users can view delegations they are part of';
  IF regexp_replace(v_q, '\(\s*SELECT auth\.(uid|email|jwt|role)\(\) AS (uid|email|jwt|role)\)', 'auth.\1()', 'g')
     <> '(((( SELECT auth.uid() AS uid)) = delegante_id) OR ((( SELECT auth.uid() AS uid)) = delegado_id) OR has_role((( SELECT auth.uid() AS uid)), ''admin''::app_role))'
     AND regexp_replace(v_q, '\(\s*SELECT auth\.(uid|email|jwt|role)\(\) AS (uid|email|jwt|role)\)', 'auth.\1()', 'g')
     <> '((auth.uid() = delegante_id) OR (auth.uid() = delegado_id) OR has_role(auth.uid(), ''admin''::app_role))'
  THEN
    RAISE EXCEPTION '3) texto desembrulhado nao bate com o original: %', v_q;
  END IF;
  IF v_q !~ 'SELECT auth\.uid\(\) AS uid' THEN
    RAISE EXCEPTION '3) a policy de delegacoes nao foi embrulhada: %', v_q;
  END IF;
  RAISE NOTICE '3) texto embrulhado e reversivel';
END $t$;

-- 4) auth.email() tambem entrou no subselect.
DO $t$
DECLARE v_q text;
BEGIN
  SELECT qual INTO v_q FROM pg_policies
   WHERE schemaname = 'public' AND policyname = 'Users can check own lockout status';
  IF v_q !~ 'SELECT auth\.email\(\) AS email' THEN
    RAISE EXCEPTION '4) auth.email() continuou solto: %', v_q;
  END IF;
  RAISE NOTICE '4) auth.email() embrulhado';
END $t$;

-- Policy MISTA: a chamada que ja estava em subselect nao pode ter sido duplicada, e a
-- que estava crua tem de ter virado subselect. Sao as duas metades do mesmo defeito.
DO $t$
DECLARE v_qual text;
BEGIN
  SELECT qual INTO v_qual
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'mistas' AND policyname = 'dono_ou_revisor_misto';

  IF v_qual IS NULL THEN
    RAISE EXCEPTION 'policy mista sumiu do catalogo';
  END IF;
  IF v_qual ~ 'SELECT\s+\(\s*SELECT' THEN
    RAISE EXCEPTION 'subselect duplicado na policy mista: %', v_qual;
  END IF;
  IF (SELECT count(*) FROM regexp_matches(v_qual, '\(\s*SELECT\s+auth\.uid\(\)\s+AS\s+uid\s*\)', 'g')) <> 2 THEN
    RAISE EXCEPTION 'policy mista deveria ter as DUAS chamadas embrulhadas: %', v_qual;
  END IF;
  RAISE NOTICE 'policy mista corrigida sem duplicar subselect';
END $t$;
