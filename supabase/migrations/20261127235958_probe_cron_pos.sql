DO $$
DECLARE
  v_id bigint;
  v_dono text;
  v_sched text;
  v_cmd text;
  v_act boolean;
  v_run text;
BEGIN
  SELECT jobid, username, schedule, command, active
    INTO v_id, v_dono, v_sched, v_cmd, v_act
    FROM cron.job WHERE jobname = 'refresh-mv-dashboard-kpis';
  SELECT string_agg(status || '@' || start_time::text, ', ' ORDER BY start_time DESC)
    INTO v_run
    FROM (SELECT status, start_time FROM cron.job_run_details
           WHERE jobid = 19 ORDER BY start_time DESC LIMIT 5) t;
  RAISE EXCEPTION 'POS222 jobid=% dono=% schedule=[%] ativo=% cmd=% | ultimas 5 execucoes: %',
    v_id, v_dono, v_sched, v_act, left(v_cmd, 60), coalesce(v_run, 'nenhuma');
END $$;