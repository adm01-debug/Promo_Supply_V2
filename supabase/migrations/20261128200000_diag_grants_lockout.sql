-- DIAGNOSTICO TEMPORARIO (branch descartavel): estado real dos grants de EXECUTE
-- nas funcoes de lockout/login e dos triggers de account_lockouts em producao.
-- Aborta de proposito para que a mensagem do Postgres apareca no log do run.
DO $diag$
DECLARE
  v_funcoes text;
  v_acl     text;
  v_trg     text;
BEGIN
  SELECT string_agg(format('%s(%s) anon=%s auth=%s svc=%s secdef=%s',
           p.proname, pg_get_function_identity_arguments(p.oid),
           has_function_privilege('anon', p.oid, 'EXECUTE')::text,
           has_function_privilege('authenticated', p.oid, 'EXECUTE')::text,
           has_function_privilege('service_role', p.oid, 'EXECUTE')::text,
           p.prosecdef::text), E'\n' ORDER BY p.proname)
    INTO v_funcoes
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN ('record_failed_login','is_account_locked','log_login_attempt',
                      'clear_login_lockout','check_rate_limit','get_failed_login_count',
                      'is_ip_blocked','is_ip_whitelisted');

  SELECT string_agg(format('%s(%s) => %s', p.proname,
           pg_get_function_identity_arguments(p.oid), coalesce(p.proacl::text, '<null>')),
           E'\n' ORDER BY p.proname)
    INTO v_acl
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN ('record_failed_login','is_account_locked','log_login_attempt',
                      'clear_login_lockout');

  SELECT coalesce(string_agg(format('%s -> %s', t.tgname, pg_get_triggerdef(t.oid)),
           E'\n'), '(sem trigger)')
    INTO v_trg
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  WHERE c.relname = 'account_lockouts' AND NOT t.tgisinternal;

  RAISE EXCEPTION E'DIAG_BEGIN\nFUNCOES:\n%\nACL:\n%\nTRIGGERS account_lockouts:\n%\nDIAG_END',
    v_funcoes, v_acl, v_trg;
END
$diag$;