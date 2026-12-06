CREATE OR REPLACE FUNCTION public.get_email_lockout_status(_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  v_rec   RECORD;
  v_attempts integer;
  v_recentes integer;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', 0, 'remaining_attempts', 5);
  END IF;

  -- Falhas anonimas da janela: e' o que log_login_attempt() grava e o que o
  -- bloqueio por IP conta. Mesma janela de 15 minutos usada abaixo.
  SELECT count(*) INTO v_recentes
    FROM public.login_attempts la
   WHERE la.email = v_email
     AND la.success = false
     AND la.created_at > now() - interval '15 minutes';

  SELECT * INTO v_rec FROM public.account_lockouts WHERE email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', least(v_recentes, 5),
                              'remaining_attempts', greatest(0, 5 - v_recentes));
  END IF;

  IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > now() THEN
    RETURN jsonb_build_object(
      'locked', true,
      'remaining_seconds', EXTRACT(EPOCH FROM (v_rec.locked_until - now()))::integer,
      'locked_until', v_rec.locked_until,
      'attempts', 0,
      'remaining_attempts', 0
    );
  END IF;

  v_attempts := CASE
    WHEN v_rec.last_failed_attempt < now() - interval '15 minutes' THEN 0
    ELSE coalesce(v_rec.failed_attempts, 0)
  END;

  -- O maior dos dois: o contador gravado com sessao e as falhas anonimas da
  -- janela. Sem isso o numero da tela ficava parado no que sobrou do ultimo
  -- login bem-sucedido.
  v_attempts := greatest(v_attempts, v_recentes);

  RETURN jsonb_build_object(
    'locked', false,
    'remaining_seconds', 0,
    'attempts', least(v_attempts, 5),
    'remaining_attempts', greatest(0, 5 - v_attempts)
  );
END;
$function$
