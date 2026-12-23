CREATE OR REPLACE FUNCTION public.eventos_despachante_autorizado(p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_segredo text;
BEGIN
  -- Token curto e' tentativa, nao credencial.
  IF p_token IS NULL OR length(p_token) < 16 THEN
    RETURN false;
  END IF;

  SELECT d.decrypted_secret INTO v_segredo
    FROM vault.decrypted_secrets d
   WHERE d.name = 'promo_eventos_cron';

  IF v_segredo IS NULL THEN
    RETURN false;
  END IF;

  -- md5 e' builtin: nao depende de pgcrypto estar no search_path. Os dois lados
  -- viram digest de tamanho fixo antes do `=`, entao o tempo nao revela prefixo.
  RETURN md5(v_segredo) = md5(p_token);
END;
$function$
