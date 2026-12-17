-- RLS: embrulha auth.uid()/auth.email()/auth.jwt()/auth.role() em subselect nas policies
-- do schema public.
--
-- Causa (snapshot de producao, 17/12/2026, ref lmypcdfsrgfftzhxawao):
--   * 271 lints `policy_auth_fn_not_wrapped` -- 260 em `public`, 11 em `storage`.
--   * Sem o `(select ...)`, o Postgres reavalia a funcao LINHA A LINHA. Em tabela com
--     varredura grande isso aparece: `profiles` acumulou ~2,5 MILHOES de seq scans.
--   * Com o subselect, a expressao vira InitPlan: uma avaliacao por consulta.
--
-- Por que por DO/dinamico e nao 260 ALTER POLICY escritos a mao: o texto da policy e
-- deparse do catalogo. Reescrever a mao 260 expressoes (varias com EXISTS e IN de
-- subconsulta) e justamente onde se troca o sentido de uma policy por engano.
--
-- TRAVA DE SEGURANCA: depois de cada ALTER POLICY a migration RELE o catalogo e exige que
-- DESEMBRULHAR o texto novo devolva exatamente o texto antigo desembrulhado. Qualquer
-- diferenca levanta excecao e a transacao inteira volta -- nenhuma policy fica meio
-- reescrita.
--
-- Fora do escopo: as 11 policies de `storage` (o role das migrations nao e dono delas) e
-- embrulhar a chamada inteira de `has_role(...)`, que muda a forma da expressao e precisa
-- da sua propria prova.
--
-- Idempotente: so entra policy em que ainda sobra chamada CRUA de auth.*.

-- ---------------------------------------------------------------------------
-- Auxiliares. Ficam em `public` com prefixo `migr_` so para nao colidir com nada do
-- produto, e sao DROPADAS no fim desta mesma migration: existem apenas enquanto ela
-- roda. Nao leem tabela nenhuma.
-- ---------------------------------------------------------------------------

-- Troca todo `( SELECT auth.X() AS X)` de volta por `auth.X()`.
CREATE OR REPLACE FUNCTION public.migr_desembrulha_auth(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE
SET search_path TO 'pg_catalog', 'pg_temp'
AS $fn$
  SELECT regexp_replace(
           coalesce(p_texto, ''),
           '\(\s*SELECT\s+auth\.(uid|email|jwt|role)\(\)\s+AS\s+(uid|email|jwt|role)\s*\)',
           'auth.\1()',
           'g')
$fn$;

-- Verdadeiro quando sobra chamada CRUA depois de esconder as que ja estao em subselect.
-- E este o teste que enxerga a policy MISTA (uma chamada embrulhada, outra crua) --
-- um filtro que so perguntasse "tem algum subselect?" a deixaria passar, e a prova
-- final, usando o mesmo filtro, nao acusaria.
CREATE OR REPLACE FUNCTION public.migr_tem_auth_cru(p_texto text)
RETURNS boolean LANGUAGE sql IMMUTABLE
SET search_path TO 'pg_catalog', 'pg_temp'
AS $fn$
  SELECT regexp_replace(
           coalesce(p_texto, ''),
           '\(\s*SELECT\s+auth\.(uid|email|jwt|role)\(\)\s+AS\s+(uid|email|jwt|role)\s*\)',
           '<<EMBRULHADO>>',
           'g') ~ 'auth\.(uid|email|jwt|role)\(\)'
$fn$;

-- Embrulha SEM duplicar o que ja esta embrulhado: o subselect existente vira marcador,
-- a chamada crua recebe o subselect, e no fim o marcador volta ao que era. Sem isso uma
-- policy mista viraria `( SELECT ( SELECT auth.uid() AS uid) AS uid)`.
CREATE OR REPLACE FUNCTION public.migr_embrulha_auth(p_texto text)
RETURNS text LANGUAGE plpgsql IMMUTABLE
SET search_path TO 'pg_catalog', 'pg_temp'
AS $fn$
DECLARE
  v text := p_texto;
  v_fn text;
BEGIN
  IF v IS NULL THEN
    RETURN NULL;
  END IF;
  v := regexp_replace(v,
         '\(\s*SELECT\s+auth\.(uid|email|jwt|role)\(\)\s+AS\s+(uid|email|jwt|role)\s*\)',
         '<<JA:\1>>', 'g');
  FOREACH v_fn IN ARRAY ARRAY['uid', 'email', 'jwt', 'role'] LOOP
    v := replace(v, 'auth.' || v_fn || '()',
                 '( SELECT auth.' || v_fn || '() AS ' || v_fn || ')');
  END LOOP;
  v := regexp_replace(v, '<<JA:(uid|email|jwt|role)>>',
                      '( SELECT auth.\1() AS \1)', 'g');
  RETURN v;
END;
$fn$;

DO $embrulha$
DECLARE
  r record;
  v_qual text;
  v_check text;
  v_sql text;
  v_depois record;
  v_n integer := 0;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
      FROM pg_policies
     WHERE schemaname = 'public'
       AND public.migr_tem_auth_cru(coalesce(qual, '') || ' ' || coalesce(with_check, ''))
     ORDER BY tablename, policyname
  LOOP
    v_qual := public.migr_embrulha_auth(r.qual);
    v_check := public.migr_embrulha_auth(r.with_check);

    v_sql := format('ALTER POLICY %I ON public.%I', r.policyname, r.tablename);
    IF r.qual IS NOT NULL THEN
      v_sql := v_sql || format(' USING (%s)', v_qual);
    END IF;
    IF r.with_check IS NOT NULL THEN
      v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
    END IF;
    EXECUTE v_sql;

    SELECT p.qual, p.with_check INTO v_depois
      FROM pg_policies p
     WHERE p.schemaname = 'public' AND p.tablename = r.tablename AND p.policyname = r.policyname;

    -- Desembrulha OS DOIS lados antes de comparar: o texto de antes pode ja conter
    -- subselect (policy mista), entao comparar o novo desembrulhado com o antigo cru
    -- acusaria diferenca onde nao ha.
    IF public.migr_desembrulha_auth(v_depois.qual)
         IS DISTINCT FROM public.migr_desembrulha_auth(r.qual)
       OR public.migr_desembrulha_auth(v_depois.with_check)
         IS DISTINCT FROM public.migr_desembrulha_auth(r.with_check) THEN
      RAISE EXCEPTION 'Policy %.% mudaria de sentido ao embrulhar. Antes USING [%] CHECK [%]; depois USING [%] CHECK [%]',
        r.tablename, r.policyname, coalesce(r.qual, '<null>'), coalesce(r.with_check, '<null>'),
        coalesce(v_depois.qual, '<null>'), coalesce(v_depois.with_check, '<null>');
    END IF;

    -- Nao basta o sentido se sobrou chamada crua: aqui a policy tem de sair limpa.
    IF public.migr_tem_auth_cru(coalesce(v_depois.qual, '') || ' ' || coalesce(v_depois.with_check, '')) THEN
      RAISE EXCEPTION 'Policy %.% ficou com auth.* cru depois do ALTER: USING [%] CHECK [%]',
        r.tablename, r.policyname, coalesce(v_depois.qual, '<null>'), coalesce(v_depois.with_check, '<null>');
    END IF;

    v_n := v_n + 1;
  END LOOP;

  RAISE NOTICE 'policies de public com auth.* embrulhado nesta rodada: %', v_n;
END;
$embrulha$;

-- Prova: nenhuma policy de public sobra com auth.* fora de subselect.
DO $prova$
DECLARE
  v_resto integer;
  v_lista text;
BEGIN
  SELECT count(*), string_agg(tablename || '.' || policyname, ', ')
    INTO v_resto, v_lista
    FROM pg_policies
   WHERE schemaname = 'public'
     AND public.migr_tem_auth_cru(coalesce(qual, '') || ' ' || coalesce(with_check, ''));

  IF v_resto > 0 THEN
    RAISE EXCEPTION 'ainda sobraram % policies sem subselect: %', v_resto, v_lista;
  END IF;

  RAISE NOTICE 'OK: nenhuma policy de public reavalia auth.* por linha.';
END;
$prova$;

-- ---------------------------------------------------------------------------
-- Os auxiliares existiam so para esta migration: saem do banco agora.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.migr_embrulha_auth(text);
DROP FUNCTION IF EXISTS public.migr_tem_auth_cru(text);
DROP FUNCTION IF EXISTS public.migr_desembrulha_auth(text);
