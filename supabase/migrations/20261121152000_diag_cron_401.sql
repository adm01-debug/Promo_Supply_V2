-- DIAGNOSTICO: por que as edges de cron respondem 401. Read-only, rollback total.
DO $do$
DECLARE
  v_cron text;
  v_svc boolean;
  v_n int;
  r record;
BEGIN
  SELECT decrypted_secret INTO v_cron FROM vault.decrypted_secrets WHERE name = 'CRON_SECRET' LIMIT 1;
  SELECT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key') INTO v_svc;

  RAISE NOTICE 'CRON_SECRET no Vault: %', CASE WHEN v_cron IS NULL THEN 'AUSENTE' ELSE 'presente (tam ' || length(v_cron) || ')' END;
  RAISE NOTICE 'edge_invoke_service_key no Vault: %', v_svc;

  -- Ultimas respostas HTTP das chamadas de cron
  FOR r IN
    SELECT id, status_code, left(content, 90) AS corpo, created
    FROM net._http_response
    WHERE created > now() - interval '6 hours'
    ORDER BY created DESC
    LIMIT 8
  LOOP
    RAISE NOTICE 'resp % status=% corpo=% em %', r.id, r.status_code, coalesce(r.corpo,''), r.created;
  END LOOP;

  RAISE EXCEPTION 'diagnostico concluido - rollback proposital';
END;
$do$;