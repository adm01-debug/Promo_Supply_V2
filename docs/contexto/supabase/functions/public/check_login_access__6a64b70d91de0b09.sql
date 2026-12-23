CREATE OR REPLACE FUNCTION public.check_login_access(_country_code text DEFAULT NULL::text)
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
$function$
