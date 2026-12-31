-- webauthn_challenges e estado interno do login por passkey: so o servidor usa.
-- Quem cria, le e apaga os desafios sao as edges webauthn-register e webauthn-authenticate
-- (service_role); o navegador nao acessa a tabela. A RLS continua ligada, sem politica de
-- cliente. A limpeza diaria (cleanup_expired_challenges, SECURITY DEFINER) nao muda.
DROP POLICY IF EXISTS "Users can view their own challenges" ON public.webauthn_challenges;
DROP POLICY IF EXISTS "Users can create their own challenges" ON public.webauthn_challenges;
DROP POLICY IF EXISTS "Users can delete their own challenges" ON public.webauthn_challenges;
REVOKE ALL ON TABLE public.webauthn_challenges FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  papel text;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.webauthn_challenges'::regclass) THEN
    RAISE EXCEPTION 'webauthn_challenges: RLS desligada';
  END IF;
  -- polroles {0} = PUBLIC.
  IF EXISTS (
    SELECT 1 FROM pg_policy
     WHERE polrelid = 'public.webauthn_challenges'::regclass
       AND polroles && ARRAY[0::oid, 'anon'::regrole::oid, 'authenticated'::regrole::oid]
  ) THEN
    RAISE EXCEPTION 'webauthn_challenges: sobrou politica de cliente';
  END IF;
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_table_privilege(papel, 'public.webauthn_challenges',
         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
       OR has_any_column_privilege(papel, 'public.webauthn_challenges',
         'SELECT, INSERT, UPDATE, REFERENCES') THEN
      RAISE EXCEPTION 'webauthn_challenges: % ainda tem privilegio', papel;
    END IF;
  END LOOP;
  IF NOT (has_table_privilege('service_role', 'public.webauthn_challenges', 'SELECT')
          AND has_table_privilege('service_role', 'public.webauthn_challenges', 'INSERT')
          AND has_table_privilege('service_role', 'public.webauthn_challenges', 'DELETE')) THEN
    RAISE EXCEPTION 'webauthn_challenges: service_role perdeu o acesso';
  END IF;
END $$;
