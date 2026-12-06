-- ============================================================================
-- MIGRATION: fecha dois furos de seguranca medidos em producao em 05/12/2026
--
-- (1) approval_workflows: a policy "Users can manage their organization
--     workflows" (cmd=ALL, roles=public) usa `organization_id in (select
--     current_organization_id from profiles ...)` -- a regra da PRIMEIRA
--     geracao do multi-tenant, uma organizacao por usuario. E' PERMISSIVA e
--     vale para INSERT/UPDATE/DELETE sem checar `tenant_id`: qualquer usuario
--     da mesma organizacao podia criar, alterar e apagar workflow de aprovacao
--     de outro tenant do grupo, e o `with_check` NULL tambem deixava INSERT
--     com `organization_id` nulo. `approval_workflows` esta vazia em producao
--     (count=0), entao reescrever a policy nao bloqueia nenhuma linha.
--
-- (2) record_failed_login(text): SECURITY DEFINER, EXECUTE para anon, e recebe
--     SO o e-mail -- qualquer anonimo com a chave publica tranca a conta de
--     qualquer pessoa com 5 chamadas. Ela e a UNICA escrita de lockout que nao
--     passa pelo servidor de autenticacao.
--
--     A tela de login precisava dela porque `log_login_attempt` e' chamada
--     ANTES de existir sessao (o proprio 401 e' a tentativa falha). Trocamos a
--     ordem: o front continua registrando a tentativa em `log_login_attempt`
--     (anon, com deduplicacao de 1 minuto por e-mail+IP) e so DEPOIS de entrar
--     aplica `record_failed_login` -- que passa a exigir sessao. Quem tenta 5
--     senhas erradas e nunca entra nao consegue mais inflar contador alheio.
--
--     Para nao inventar bloqueio no cliente (o front antes derivava as
--     tentativas restantes do retorno da escrita), nova funcao de leitura
--     `get_email_lockout_status(_email)`: devolve
--       { locked, remaining_seconds, locked_until, attempts, remaining_attempts }
--     com as MESMAS constantes de `record_failed_login` (5 falhas, janela de
--     15 min, backoff exponencial de 1 a 30 min). A regra passa a existir em
--     um so' lugar, e o front so' desenha.
--
--     `is_account_locked` continua em anon (leitura, usada pelo debounce da
--     tela de login) e segue sendo a fonte da mensagem "conta bloqueada".
--     O hook do GoTrue (`hook_password_verification_attempt`, etapa 058)
--     continua pronto mas DESLIGADO: a Management API devolve 402
--     `entitlement_required` (feature auth.hooks) para esta organizacao.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) approval_workflows: a policy ALL deixa de furar a restricao de tenant
-- ---------------------------------------------------------------------------
DO $mig$
BEGIN
  IF to_regclass('public.approval_workflows') IS NULL THEN
    RAISE NOTICE 'approval_workflows inexistente -- nada a fazer no item 1';
    RETURN;
  END IF;

  DROP POLICY IF EXISTS "Users can manage their organization workflows" ON public.approval_workflows;
  DROP POLICY IF EXISTS approval_workflows_manage_tenant ON public.approval_workflows;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema='public' AND table_name='profiles'
       AND column_name='current_organization_id'
  ) THEN
    EXECUTE $pol$
      CREATE POLICY approval_workflows_manage_tenant
        ON public.approval_workflows
        AS PERMISSIVE
        FOR ALL
        TO authenticated
        USING (
          public.tenant_in_my_group(tenant_id)
          AND organization_id IN (
            SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid()
          )
        )
        WITH CHECK (
          public.tenant_in_my_group(tenant_id)
          AND organization_id IN (
            SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid()
          )
        )
    $pol$;
  ELSE
    EXECUTE $pol2$
      CREATE POLICY approval_workflows_manage_tenant
        ON public.approval_workflows
        AS PERMISSIVE
        FOR ALL
        TO authenticated
        USING (public.tenant_in_my_group(tenant_id))
        WITH CHECK (public.tenant_in_my_group(tenant_id))
    $pol2$;
  END IF;
END
$mig$;

-- ---------------------------------------------------------------------------
-- 2) record_failed_login deixa de ser publica
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.record_failed_login(text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.record_failed_login(text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.is_account_locked(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.is_account_locked(text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3) get_email_lockout_status: leitura do estado atual, sem escrever
--
-- Mesmas constantes de record_failed_login: LIMITE 5 falhas, janela de 15
-- minutos, backoff 2^(n-1) minutos limitado a 30.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_email_lockout_status(_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE EXECUTE ON FUNCTION public.get_email_lockout_status(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_email_lockout_status(text) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.get_email_lockout_status(text) IS
  'Estado ATUAL do lockout de e-mail (somente leitura): locked, remaining_seconds, attempts e remaining_attempts. Mesmas constantes de record_failed_login (5 falhas / 15 min / backoff ate 30 min). Substitui o uso de record_failed_login pelo front, que agora exige sessao.';

-- ---------------------------------------------------------------------------
-- 4) log_login_attempt: anti-inundacao (5 chamadas iguais em 1 min = 1)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_login_attempt(
    _email TEXT,
    _ip_address TEXT,
    _user_agent TEXT,
    _success BOOLEAN,
    _failure_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email   TEXT := lower(btrim(coalesce(_email, '')));
    v_ip      TEXT;
    v_ua      TEXT;
    v_headers JSONB;
    v_recente INTEGER;
    _id UUID;
BEGIN
    BEGIN
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN others THEN
        v_headers := NULL;
    END;

    v_ip := nullif(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), '');
    v_ip := coalesce(v_ip, nullif(btrim(coalesce(v_headers ->> 'x-real-ip', '')), ''));
    v_ip := coalesce(v_ip, nullif(btrim(coalesce(_ip_address, '')), ''), '');

    v_ua := coalesce(nullif(btrim(coalesce(v_headers ->> 'user-agent', '')), ''),
                     nullif(btrim(coalesce(_user_agent, '')), ''),
                     '');

    -- Anti-inundacao: a chamada publica vale no maximo uma tentativa por
    -- minuto para o mesmo par (e-mail, IP).
    IF NOT _success AND v_ip <> '' THEN
        SELECT count(*) INTO v_recente
          FROM public.login_attempts la
         WHERE la.email = v_email
           AND la.ip_address = v_ip
           AND la.success = false
           AND la.created_at > now() - INTERVAL '1 minute';

        IF v_recente > 0 THEN
            RETURN NULL;
        END IF;
    END IF;

    INSERT INTO public.login_attempts (email, ip_address, user_agent, success, failure_reason)
    VALUES (v_email, v_ip, v_ua, _success, _failure_reason)
    RETURNING id INTO _id;

    IF NOT _success AND v_ip <> '' THEN
        DECLARE
            _failed_count INTEGER;
        BEGIN
            SELECT COUNT(*) INTO _failed_count
            FROM public.login_attempts
            WHERE ip_address = v_ip
            AND success = false
            AND created_at > now() - INTERVAL '15 minutes';

            IF _failed_count >= 5 AND NOT is_ip_whitelisted(v_ip) THEN
                INSERT INTO public.blocked_ips (ip_address, reason, expires_at, attempts_count)
                VALUES (v_ip, 'Auto-blocked: Too many failed login attempts', now() + INTERVAL '1 hour', _failed_count)
                ON CONFLICT (ip_address) DO UPDATE
                SET attempts_count = blocked_ips.attempts_count + 1,
                    expires_at = now() + INTERVAL '1 hour';
            END IF;
        END;
    END IF;

    RETURN _id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_login_attempt(text, text, text, boolean, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.log_login_attempt(text, text, text, boolean, text)
  TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_acl text;
  v_status jsonb;
BEGIN
  IF to_regclass('public.approval_workflows') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname='public' AND tablename='approval_workflows'
                  AND policyname='Users can manage their organization workflows') THEN
      RAISE EXCEPTION 'a policy publica de approval_workflows continua no banco';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies
                    WHERE schemaname='public' AND tablename='approval_workflows'
                      AND policyname='approval_workflows_manage_tenant'
                      AND with_check IS NOT NULL) THEN
      RAISE EXCEPTION 'approval_workflows_manage_tenant nao foi criada com with_check';
    END IF;
  END IF;

  IF has_function_privilege('anon', 'public.record_failed_login(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon continua podendo chamar record_failed_login';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.record_failed_login(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu record_failed_login';
  END IF;
  IF NOT has_function_privilege('anon', 'public.log_login_attempt(text,text,text,boolean,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon perdeu log_login_attempt -- a tela de login quebra';
  END IF;
  IF NOT has_function_privilege('anon', 'public.is_account_locked(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon perdeu is_account_locked -- a tela de login quebra';
  END IF;
  IF NOT has_function_privilege('anon', 'public.get_email_lockout_status(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon perdeu get_email_lockout_status -- a tela nao mostra tentativas';
  END IF;

  FOREACH v_acl IN ARRAY ARRAY['public.record_failed_login(text)',
                               'public.log_login_attempt(text,text,text,boolean,text)',
                               'public.is_account_locked(text)',
                               'public.get_email_lockout_status(text)'] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = v_acl::regprocedure AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
    ) THEN
      RAISE EXCEPTION 'a ACL de % ainda concede EXECUTE a PUBLIC', v_acl;
    END IF;
  END LOOP;

  -- Leitura e escrita tem de concordar na primeira falha (regra em um so' lugar).
  v_status := public.get_email_lockout_status('prova-hardening-051223@exemplo.com');
  IF (v_status ->> 'locked')::boolean OR (v_status ->> 'attempts')::int <> 0
     OR (v_status ->> 'remaining_attempts')::int <> 5 THEN
    RAISE EXCEPTION 'get_email_lockout_status errado para e-mail sem historico: %', v_status;
  END IF;

  RAISE NOTICE 'hardening 051223 provado: workflow por tenant, record_failed_login fechado, status de lockout somente leitura';
END
$prova$;