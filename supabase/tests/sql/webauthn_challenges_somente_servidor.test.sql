-- Depois de 20270111160000: o cliente nao le nem grava, o servidor continua.
\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
SELECT set_config('request.jwt.claim.email', 'pessoa@exemplo.test', true);

DO $$
DECLARE
  papel text;
  comando text;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    EXECUTE format('SET LOCAL ROLE %I', papel);
    FOREACH comando IN ARRAY ARRAY[
      'SELECT count(*) FROM public.webauthn_challenges',
      $q$INSERT INTO public.webauthn_challenges (user_id, email, challenge, type, expires_at)
         VALUES (auth.uid(), auth.email(), 'x', 'registration', now() + interval '5 minutes')$q$,
      $q$UPDATE public.webauthn_challenges SET challenge = 'y'$q$,
      'DELETE FROM public.webauthn_challenges'
    ] LOOP
      BEGIN
        EXECUTE comando;
        RAISE EXCEPTION 'FALHOU: % executou: %', papel, comando;
      EXCEPTION WHEN insufficient_privilege THEN
        NULL;
      END;
    END LOOP;
    RESET ROLE;
  END LOOP;
END $$;

-- O servidor segue criando, lendo, apagando e rodando a limpeza.
SET LOCAL ROLE service_role;
INSERT INTO public.webauthn_challenges (user_id, email, challenge, type, expires_at) VALUES
  (auth.uid(), auth.email(), 'valido',  'authentication', now() + interval '5 minutes'),
  (auth.uid(), auth.email(), 'vencido', 'authentication', now() - interval '1 minute');
SELECT public.cleanup_expired_challenges();
DO $$
DECLARE
  n int;
BEGIN
  SELECT count(*) INTO n FROM public.webauthn_challenges WHERE challenge = 'vencido';
  IF n <> 0 THEN RAISE EXCEPTION 'FALHOU: a limpeza nao apagou o vencido'; END IF;
  DELETE FROM public.webauthn_challenges WHERE challenge = 'valido';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'FALHOU: service_role apagou % linha(s), esperado 1', n; END IF;
END $$;
ROLLBACK;
