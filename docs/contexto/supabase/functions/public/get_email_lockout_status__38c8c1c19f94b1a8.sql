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
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', 0, 'remaining_attempts', 5);
  END IF;

  SELECT * INTO v_rec FROM public.account_lockouts WHERE email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', 0, 'remaining_attempts', 5);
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

  RETURN jsonb_build_object(
    'locked', false,
    'remaining_seconds', 0,
    'attempts', v_attempts,
    'remaining_attempts', greatest(0, 5 - v_attempts)
  );
END;
$function$
