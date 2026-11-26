DO $$
DECLARE
  r record;
  acc text := '';
  n int := 0;
  fns text;
BEGIN
  FOR r IN SELECT jobid, jobname, schedule, username, active, database FROM cron.job LOOP
    n := n + 1;
    acc := acc || format('[%s|%s|%s|%s|%s|%s]', r.jobid, r.jobname, r.schedule, r.username, r.active, r.database);
  END LOOP;
  SELECT string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ')
    INTO fns
    FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
   WHERE ns.nspname = 'cron';
  RAISE EXCEPTION 'PROBE legiveis=% total=% usuario=% jobs=% | FUNCOES: %', n, (SELECT count(*) FROM cron.job), current_user, acc, fns;
END $$;