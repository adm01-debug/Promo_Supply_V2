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
$function$
