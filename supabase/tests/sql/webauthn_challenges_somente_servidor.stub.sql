-- Stub minimo para provar 20270111160000 em Postgres descartavel.
-- Reproduz o estado medido em producao em 27/12/2026: RLS ligada, tres politicas para PUBLIC,
-- grants de authenticated e service_role, rotina de limpeza SECURITY DEFINER. O grant de anon
-- e o privilegio padrao de um banco Supabase novo (em producao ja tinha sido retirado).
DO $$ BEGIN
  IF to_regrole('anon') IS NULL THEN CREATE ROLE anon NOLOGIN; END IF;
  IF to_regrole('authenticated') IS NULL THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF to_regrole('service_role') IS NULL THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('request.jwt.claim.email', true), '') $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.webauthn_challenges (
  id         uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    uuid,
  email      text,
  challenge  text NOT NULL,
  type       text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.webauthn_challenges TO anon, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE, REFERENCES, TRIGGER
  ON TABLE public.webauthn_challenges TO authenticated;

CREATE POLICY "Users can view their own challenges" ON public.webauthn_challenges FOR SELECT
  USING ((auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR (auth.email() IS NOT NULL AND email = auth.email()));
CREATE POLICY "Users can create their own challenges" ON public.webauthn_challenges FOR INSERT
  WITH CHECK ((auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()))
      OR (auth.email() IS NOT NULL AND (email IS NULL OR email = auth.email())));
CREATE POLICY "Users can delete their own challenges" ON public.webauthn_challenges FOR DELETE
  USING ((auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR (auth.email() IS NOT NULL AND email = auth.email()));

CREATE FUNCTION public.cleanup_expired_challenges() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.webauthn_challenges WHERE expires_at < now();
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_challenges() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_challenges() TO service_role;
