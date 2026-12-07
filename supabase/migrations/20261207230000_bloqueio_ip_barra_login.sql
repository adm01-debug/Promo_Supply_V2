-- Bloqueio de IP e geo-restricao passam a BARRAR o login, nao so registrar.
--
-- Estado anterior: /seguranca tem CRUD completo de `blocked_ips`, `ip_whitelist`,
-- `geo_settings`, `allowed_countries` e `blocked_countries`, mas nenhum ponto do
-- login consultava esses dados -- `is_ip_blocked` nao tinha um unico chamador em
-- `src/` ou `supabase/functions/`, nenhuma funcao lia as tabelas de pais, e
-- `geo_access_logs` nao tinha produtor. O admin bloqueava um IP e o IP entrava.
--
-- POR QUE O AUTO-BLOQUEIO NAO BARRA: `log_login_attempt` insere em `blocked_ips`
-- por IP depois de 5 falhas em 15 min CONTANDO TODOS OS E-MAILS, com
-- `blocked_by IS NULL` e `expires_at = now() + 1 hour`. Barrar por essas linhas
-- trancaria TODOS os usuarios de um IP de egresso compartilhado (NAT do
-- escritorio) por 1 hora -- inclusive o admin, que e o unico que pode limpar o
-- bloqueio, porque `blocked_ips` e `ip_whitelist` sao admin-only por RLS. Logo
-- esta funcao barra apenas bloqueio DELIBERADO: `permanent = true` ou
-- `blocked_by IS NOT NULL` (o insert da tela grava `blocked_by = user.id`,
-- useSecurityLogs.ts:175-180). O auto-bloqueio continua so registrando, como
-- hoje, e a defesa contra forca bruta segue sendo o lockout por e-mail.
--
-- Idempotente: CREATE OR REPLACE e grants recriados.

CREATE OR REPLACE FUNCTION public.check_login_access(_country_code text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_headers   jsonb;
    v_ip        text;
    v_ua        text;
    v_pais      text := nullif(btrim(upper(coalesce(_country_code, ''))), '');
    v_bloqueado boolean := false;
    v_motivo    text := NULL;
    v_geo_on    boolean := false;
    v_modo      text;
BEGIN
    -- Mesma derivacao de IP e user-agent de `log_login_attempt`: o cliente nao
    -- escolhe o proprio IP, ele vem do header que o PostgREST repassa.
    BEGIN
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN others THEN
        v_headers := NULL;
    END;

    v_ip := nullif(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), '');
    v_ip := coalesce(v_ip, nullif(btrim(coalesce(v_headers ->> 'x-real-ip', '')), ''), '');
    v_ua := nullif(btrim(coalesce(v_headers ->> 'user-agent', '')), '');

    -- 1) Whitelist vence qualquer bloqueio.
    IF v_ip <> '' AND NOT public.is_ip_whitelisted(v_ip) THEN
        SELECT true INTO v_bloqueado
          FROM public.blocked_ips b
         WHERE b.ip_address = v_ip
           AND (b.permanent = true OR b.expires_at > now())
           AND (b.permanent = true OR b.blocked_by IS NOT NULL)
         LIMIT 1;

        IF coalesce(v_bloqueado, false) THEN
            v_motivo := 'ip';
        END IF;
    END IF;

    -- 2) Pais, quando a camada de borda informa o codigo.
    IF NOT coalesce(v_bloqueado, false) AND v_pais IS NOT NULL THEN
        SELECT g.geo_restriction_enabled, g.restriction_mode
          INTO v_geo_on, v_modo
          FROM public.geo_settings g
         ORDER BY g.updated_at DESC
         LIMIT 1;

        IF coalesce(v_geo_on, false) THEN
            IF v_modo = 'whitelist' THEN
                IF NOT EXISTS (
                    SELECT 1 FROM public.allowed_countries a
                     WHERE upper(a.country_code) = v_pais AND a.is_active = true
                ) THEN
                    v_bloqueado := true;
                    v_motivo := 'pais';
                END IF;
            ELSIF v_modo = 'blacklist' THEN
                IF EXISTS (
                    SELECT 1 FROM public.blocked_countries c
                     WHERE upper(c.country_code) = v_pais AND c.is_active = true
                ) THEN
                    v_bloqueado := true;
                    v_motivo := 'pais';
                END IF;
            END IF;
        END IF;
    END IF;

    -- 3) Trilha: `geo_access_logs` nao tinha produtor nenhum ate aqui.
    --     `ip_address` e NOT NULL, entao sem IP nao ha o que registrar.
    IF v_ip <> '' THEN
        INSERT INTO public.geo_access_logs (ip_address, country_code, blocked, user_agent, endpoint)
        VALUES (v_ip, v_pais, coalesce(v_bloqueado, false), v_ua, 'login');
    END IF;

    RETURN jsonb_build_object(
        'allowed', NOT coalesce(v_bloqueado, false),
        'reason', v_motivo,
        'ip_conhecido', v_ip <> ''
    );
END;
$function$;

-- A tela consulta antes de existir sessao, igual a `log_login_attempt` e
-- `is_account_locked`; por isso `anon` precisa de EXECUTE.
REVOKE ALL ON FUNCTION public.check_login_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_login_access(text) TO anon, authenticated, service_role;

DO $prova$
DECLARE
    v_ok        boolean;
    v_acl       text;
    v_resposta  jsonb;
    v_id_manual uuid;
    v_id_auto   uuid;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = 'check_login_access'
    ) INTO v_ok;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'check_login_access nao foi criada';
    END IF;

    SELECT array_to_string(p.proacl, ' ') INTO v_acl
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'check_login_access';
    IF v_acl LIKE '%=X/%' AND v_acl NOT LIKE '%anon=X%' THEN
        RAISE EXCEPTION 'check_login_access sem EXECUTE para anon: %', v_acl;
    END IF;
    IF position('=X/' in coalesce(v_acl, '')) = 1 THEN
        RAISE EXCEPTION 'check_login_access ainda tem EXECUTE para PUBLIC: %', v_acl;
    END IF;

    -- Sem header de IP (como numa chamada de migration) a funcao libera.
    v_resposta := public.check_login_access();
    IF (v_resposta ->> 'allowed') <> 'true' THEN
        RAISE EXCEPTION 'check_login_access barrou chamada sem IP: %', v_resposta;
    END IF;

    -- Semeia os dois tipos de bloqueio para o MESMO IP ficticio e prova que a
    -- consulta por IP distingue bloqueio deliberado de auto-bloqueio.
    INSERT INTO public.blocked_ips (ip_address, reason, permanent, blocked_by)
    VALUES ('203.0.113.7', 'prova da migration 20261207230000', true, NULL)
    RETURNING id INTO v_id_manual;

    INSERT INTO public.blocked_ips (ip_address, reason, expires_at, blocked_by)
    VALUES ('203.0.113.8', 'Auto-blocked: Too many failed login attempts', now() + interval '1 hour', NULL)
    RETURNING id INTO v_id_auto;

    SELECT EXISTS (
        SELECT 1 FROM public.blocked_ips b
         WHERE b.ip_address = '203.0.113.7'
           AND (b.permanent = true OR b.expires_at > now())
           AND (b.permanent = true OR b.blocked_by IS NOT NULL)
    ) INTO v_ok;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'bloqueio permanente deveria barrar e nao barrou';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.blocked_ips b
         WHERE b.ip_address = '203.0.113.8'
           AND (b.permanent = true OR b.expires_at > now())
           AND (b.permanent = true OR b.blocked_by IS NOT NULL)
    ) INTO v_ok;
    IF v_ok THEN
        RAISE EXCEPTION 'auto-bloqueio (blocked_by nulo) NAO pode barrar login';
    END IF;

    DELETE FROM public.blocked_ips WHERE id IN (v_id_manual, v_id_auto);
END
$prova$;
