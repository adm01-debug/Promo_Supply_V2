-- Critico 9 da auditoria de 05/12/2026 (veredito: PARCIAL).
--
-- Toda funcao do schema public nasce com EXECUTE para PUBLIC e as default
-- privileges do Supabase repassam para anon/authenticated. Resultado: anon
-- podia chamar por RPC funcoes que so existem para ser trigger
-- (apply_penalty_escalation, cleanup_old_telemetry, tg_secret_rotation_maintain
-- e outras 21) e funcoes internas de validacao. Com uma delas o anonimo
-- multiplicava penalidade de contrato sem passar por nenhuma tela.
--
-- Aqui o EXECUTE sai de PUBLIC/anon/authenticated para TODA funcao public que
-- nunca e chamada por RPC (a lista e' derivada do catalogo, nao digitada):
--   - funcoes de trigger (pg_trigger.tgfoid);
--   - funcoes de evento (pg_event_trigger.evtfoid);
--   - funcoes cujo nome comeca com "tg_"/"trg_" ou termina em "_trigger".
-- O dono do objeto continua com EXECUTE e triggers nao exigem privilegio de
-- execucao, entao nada quebra.
--
-- As funcoes que o app realmente chama por RPC (has_role, get_my_organization,
-- current_tenant_id, is_account_locked, record_failed_login, log_login_attempt,
-- mask_sensitive_data, normalize_*, validate_*_status_transition,
-- update_updated_at_column, is_valid_cnpj, suggest_unspsc_code...) ficam como
-- estao: mexer nelas exigiria revisar cada consumidor e o proprio Auth.

DO $$
DECLARE
  v_alvo text;
  v_qtd integer := 0;
BEGIN
  FOR v_alvo IN
    SELECT format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND (
        EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgfoid = p.oid)
        OR EXISTS (SELECT 1 FROM pg_event_trigger e WHERE e.evtfoid = p.oid)
        OR p.proname LIKE 'tg\_%'
        OR p.proname LIKE 'trg\_%'
        OR p.proname LIKE '%\_trigger'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_alvo);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO postgres, service_role', v_alvo);
    v_qtd := v_qtd + 1;
  END LOOP;

  IF v_qtd < 15 THEN
    RAISE EXCEPTION 'esperava pelo menos 15 funcoes de trigger no schema public, revoguei %', v_qtd;
  END IF;

  -- Prova: depois da troca, anon nao executa nenhuma funcao de trigger.
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgfoid = p.oid)
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'ainda existe funcao de trigger executavel por anon';
  END IF;

  -- Prova: o que o app chama por RPC continua acessivel para authenticated.
  IF NOT has_function_privilege('authenticated', 'public.has_role(uuid,app_role)'::regprocedure, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.get_my_organization()'::regprocedure, 'EXECUTE') THEN
    RAISE EXCEPTION 'funcao de RPC usada pelo app perdeu EXECUTE para authenticated';
  END IF;

  RAISE NOTICE 'EXECUTE revogado de % funcao(oes) de trigger/evento no schema public', v_qtd;
END $$;
