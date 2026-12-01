-- ============================================================================
-- Etapa 058 / S-?: o bloqueio depois de 5 senhas erradas existe, mas só a TELA o
-- respeita. Quem chama o `/auth/v1/token` direto nunca é barrado — e, pior, nem
-- acumula falha, porque é o front que chama `log_login_attempt`.
--
-- Estado medido em produção em 2026-12-01 (Management API):
--   is_account_locked(text)   -> existe, EXECUTE para anon/authenticated
--   log_login_attempt(...)    -> existe, EXECUTE para anon/authenticated
--   account_lockouts          -> tabela existe, bloqueio por e-mail
--   hook_password_verification_attempt_enabled = FALSE  <-- nada no servidor
--
-- Ou seja: as peças estavam prontas e desligadas. Esta migration entrega a peça
-- que faltava — a função que o GoTrue chama a CADA verificação de senha. Com o
-- hook ligado, o bloqueio passa a valer para qualquer cliente, e a contagem de
-- falhas deixa de depender de o front colaborar.
--
-- Contrato do hook (Supabase, "Password Verification Attempt"):
--   entrada: { "user_id": "<uuid>", "valid": true|false }
--   saída:   { "decision": "continue" } | { "decision": "reject", "message": "..." }
--
-- FAIL-OPEN DE PROPÓSITO: qualquer erro aqui devolve `continue`. Um hook que
-- estoura é um hook que pode trancar TODO MUNDO fora do sistema; o pior caso
-- aceitável é "o bloqueio não funcionou nesta tentativa", nunca "ninguém entra".
-- Por isso cada passo está em bloco com EXCEPTION própria.
--
-- LIGAR O HOOK É UM SEGUNDO PASSO, fora desta migration: ele vive na
-- configuração do Auth, não no schema. Depois do apply:
--   PATCH /v1/projects/<ref>/config/auth
--   { "hook_password_verification_attempt_enabled": true,
--     "hook_password_verification_attempt_uri":
--       "pg-functions://postgres/public/hook_password_verification_attempt" }
-- ============================================================================

CREATE OR REPLACE FUNCTION public.hook_password_verification_attempt(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID;
  v_valid BOOLEAN;
  v_email TEXT;
  v_lock JSONB;
  v_restante INTEGER;
BEGIN
  -- 1. Entrada. Formato inesperado nao pode barrar ninguem.
  BEGIN
    v_user_id := (event ->> 'user_id')::uuid;
    v_valid := coalesce((event ->> 'valid')::boolean, true);
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('decision', 'continue');
  END;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  -- 2. E-mail do usuario: o bloqueio e por e-mail (account_lockouts.email).
  BEGIN
    SELECT lower(btrim(u.email)) INTO v_email FROM auth.users u WHERE u.id = v_user_id;
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('decision', 'continue');
  END;

  IF v_email IS NULL OR v_email = '' THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  -- 3. Ja esta bloqueado? Entao recusa, independente de a senha estar certa.
  --    E o unico ponto que de fato NEGA login, e so com base no que
  --    `is_account_locked` ja decidia para a tela.
  BEGIN
    v_lock := public.is_account_locked(v_email);
  EXCEPTION WHEN others THEN
    v_lock := NULL;
  END;

  IF coalesce((v_lock ->> 'locked')::boolean, false) THEN
    v_restante := coalesce((v_lock ->> 'remaining_seconds')::integer, 0);
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Conta temporariamente bloqueada por tentativas de login malsucedidas. Tente novamente em '
                 || greatest(1, ceil(v_restante / 60.0))::text || ' minuto(s).'
    );
  END IF;

  -- 4. Senha errada: registra a falha NO SERVIDOR. Era isto que faltava --
  --    `log_login_attempt` so era chamada pelo front, entao tentativa feita
  --    direto na API nao contava para o bloqueio. A propria funcao aplica a
  --    regra de 5 falhas em 15 minutos.
  IF NOT v_valid THEN
    BEGIN
      PERFORM public.log_login_attempt(v_email, '', '', false, 'senha incorreta (hook de verificacao)');
    EXCEPTION WHEN others THEN
      NULL; -- falhar o registro nao pode impedir a resposta
    END;
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
EXCEPTION WHEN others THEN
  -- Rede de seguranca final: nunca trancar todo mundo por um erro aqui.
  RETURN jsonb_build_object('decision', 'continue');
END;
$function$;

COMMENT ON FUNCTION public.hook_password_verification_attempt(jsonb) IS
  'Hook de verificacao de senha do GoTrue (etapa 058): recusa login de conta bloqueada e registra a falha no servidor, para o bloqueio nao depender do front. Fail-open: qualquer erro devolve decision=continue.';

-- Somente o Auth chama este hook. Deixar `authenticated`/`anon` com EXECUTE
-- permitiria sondar o estado de bloqueio de qualquer usuario por `user_id`.
REVOKE ALL ON FUNCTION public.hook_password_verification_attempt(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hook_password_verification_attempt(jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_password_verification_attempt(jsonb) TO supabase_auth_admin;

-- O hook roda como `supabase_auth_admin`: ele precisa alcancar o schema para
-- chamar a funcao (o corpo roda como owner, por ser SECURITY DEFINER).
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
