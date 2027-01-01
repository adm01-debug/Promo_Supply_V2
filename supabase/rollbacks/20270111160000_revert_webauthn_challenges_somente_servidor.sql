-- Volta de 20270111160000_webauthn_challenges_somente_servidor.sql.
-- Restaura politicas e grants como estavam em producao em 27/12/2026 (anon nao tinha grant).
-- MAINTAIN so existe a partir do Postgres 17, por isso vai separado.
BEGIN;

GRANT SELECT, INSERT, UPDATE, DELETE, REFERENCES, TRIGGER
  ON TABLE public.webauthn_challenges TO authenticated;

DO $$
BEGIN
  IF current_setting('server_version_num')::int >= 170000 THEN
    EXECUTE 'GRANT MAINTAIN ON TABLE public.webauthn_challenges TO authenticated';
  END IF;
END $$;

DROP POLICY IF EXISTS "Users can view their own challenges" ON public.webauthn_challenges;
CREATE POLICY "Users can view their own challenges"
ON public.webauthn_challenges FOR SELECT
USING (
  ((SELECT auth.uid()) IS NOT NULL AND user_id = (SELECT auth.uid()))
  OR ((SELECT auth.email()) IS NOT NULL AND email = (SELECT auth.email()))
);

DROP POLICY IF EXISTS "Users can create their own challenges" ON public.webauthn_challenges;
CREATE POLICY "Users can create their own challenges"
ON public.webauthn_challenges FOR INSERT
WITH CHECK (
  ((SELECT auth.uid()) IS NOT NULL AND (user_id IS NULL OR user_id = (SELECT auth.uid())))
  OR ((SELECT auth.email()) IS NOT NULL AND (email IS NULL OR email = (SELECT auth.email())))
);

DROP POLICY IF EXISTS "Users can delete their own challenges" ON public.webauthn_challenges;
CREATE POLICY "Users can delete their own challenges"
ON public.webauthn_challenges FOR DELETE
USING (
  ((SELECT auth.uid()) IS NOT NULL AND user_id = (SELECT auth.uid()))
  OR ((SELECT auth.email()) IS NOT NULL AND email = (SELECT auth.email()))
);

COMMIT;
