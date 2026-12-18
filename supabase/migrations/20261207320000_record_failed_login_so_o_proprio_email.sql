-- ============================================================================
-- record_failed_login: so o service_role ou o dono do e-mail pode registrar falha
--
-- Causa: a funcao e' SECURITY DEFINER, escreve em `account_lockouts` e nao
-- checava quem chamou. A migration 20261205122300 tirou o `anon` e deixou
-- `authenticated`: qualquer usuario logado (ate `viewer`) chamava
-- record_failed_login('colega@empresa.com') cinco vezes e o hook
-- `hook_password_verification_attempt` passava a recusar o login real do
-- colega (`is_account_locked` olha `locked_until`, que so esta funcao escreve).
-- `lockout_count` nunca desce, entao a partir da 6a rodada sao 30 min por vez.
--
-- O unico chamador legitimo e' o replay pos-login em src/pages/auth/Auth.tsx
-- (apos `signIn` com sucesso, e-mail da propria sessao). Por isso o EXECUTE de
-- `authenticated` FICA (revogar quebraria esse fluxo) e a guarda entra no corpo,
-- igual a de `clear_login_lockout`: service_role OU e-mail da sessao == e-mail
-- alvo. Sem ramo de admin: nenhum fluxo precisa trancar conta alheia.
--
-- Corpo identico ao de producao, exceto a guarda (v_caller/v_role + IF).
-- Idempotente: CREATE OR REPLACE + REVOKE/GRANT repetiveis.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_failed_login(_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  v_caller text := lower(btrim(coalesce(auth.email(), '')));
  v_role   text := coalesce(auth.role(), current_user);
  lockout_record RECORD;
  new_failed_attempts INTEGER;
  new_lockout_count INTEGER;
  lockout_duration INTEGER;
  lockout_until TIMESTAMP WITH TIME ZONE;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RAISE EXCEPTION 'e-mail invalido' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    v_role = 'service_role'
    OR (v_caller <> '' AND v_caller = v_email)
  ) THEN
    RAISE EXCEPTION 'sem permissao para registrar falha de login de outra conta'
      USING ERRCODE = '42501';
  END IF;

  -- Get or create lockout record
  SELECT * INTO lockout_record
  FROM public.account_lockouts
  WHERE email = v_email;

  IF NOT FOUND THEN
    INSERT INTO public.account_lockouts (email, failed_attempts, last_failed_attempt)
    VALUES (v_email, 1, now())
    RETURNING * INTO lockout_record;

    RETURN jsonb_build_object('locked', false, 'attempts', 1);
  END IF;

  -- Reset attempts if last failure was more than 15 minutes ago
  IF lockout_record.last_failed_attempt < now() - INTERVAL '15 minutes' THEN
    new_failed_attempts := 1;
  ELSE
    new_failed_attempts := lockout_record.failed_attempts + 1;
  END IF;

  -- Check if should lock (5 failed attempts)
  IF new_failed_attempts >= 5 THEN
    new_lockout_count := lockout_record.lockout_count + 1;
    -- Exponential backoff: 1min, 2min, 4min, 8min, 16min, max 30min
    lockout_duration := LEAST(POWER(2, new_lockout_count - 1)::INTEGER, 30);
    lockout_until := now() + (lockout_duration || ' minutes')::INTERVAL;

    UPDATE public.account_lockouts
    SET failed_attempts = 0,
        lockout_count = new_lockout_count,
        locked_until = lockout_until,
        last_failed_attempt = now(),
        updated_at = now()
    WHERE email = v_email;

    RETURN jsonb_build_object(
      'locked', true,
      'lockout_minutes', lockout_duration,
      'locked_until', lockout_until,
      'lockout_count', new_lockout_count
    );
  ELSE
    UPDATE public.account_lockouts
    SET failed_attempts = new_failed_attempts,
        last_failed_attempt = now(),
        updated_at = now()
    WHERE email = v_email;

    RETURN jsonb_build_object(
      'locked', false,
      'attempts', new_failed_attempts,
      'remaining_attempts', 5 - new_failed_attempts
    );
  END IF;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.record_failed_login(text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.record_failed_login(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Prova: a guarda esta no corpo, anon/PUBLIC nao executam e o fluxo de login
-- (authenticated + service_role) continua com EXECUTE.
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_src text;
BEGIN
  SELECT prosrc INTO v_src
  FROM pg_proc
  WHERE oid = 'public.record_failed_login(text)'::regprocedure;

  IF v_src IS NULL OR position('sem permissao para registrar falha de login' IN v_src) = 0 THEN
    RAISE EXCEPTION 'record_failed_login sem a guarda de chamador no corpo';
  END IF;

  IF has_function_privilege('anon', 'public.record_failed_login(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon ainda executa record_failed_login';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.record_failed_login(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu EXECUTE: o replay pos-login do Auth.tsx quebra';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.record_failed_login(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role perdeu EXECUTE em record_failed_login';
  END IF;

  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.record_failed_login(text)'::regprocedure) THEN
    RAISE EXCEPTION 'record_failed_login deixou de ser SECURITY DEFINER';
  END IF;
END
$prova$;
