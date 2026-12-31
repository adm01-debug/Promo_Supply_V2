-- Estado minimo de producao para provar 20270111090000_xbz_api_write.
--
-- A extensao `http` (pgsql-http 1.6) nao existe no runner e, se existisse, faria
-- chamada de rede de verdade. Aqui ela e' um dubl� com os MESMOS tipos e
-- assinaturas, que grava o que recebeu em vez de sair para a internet. A linha em
-- pg_extension faz o `CREATE EXTENSION IF NOT EXISTS` da migration pular, e o
-- arquivo roda sem nenhuma edicao (exige allow_system_table_mods=on).

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE supabase_admin NOLOGIN SUPERUSER;

CREATE SCHEMA extensions;
GRANT USAGE ON SCHEMA extensions, public TO anon, authenticated, service_role;

-- pg_default_acl de producao para funcoes criadas pelo postgres: sem PUBLIC
-- (global) e, em public, EXECUTE direto para authenticated e service_role.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO authenticated, service_role;

CREATE TABLE public.stub_http_chamadas (
  id serial PRIMARY KEY,
  metodo text,
  uri text,
  cabecalhos text,
  content_type text,
  content text
);
CREATE TABLE public.stub_curlopts (curlopt text PRIMARY KEY, valor text);
-- As funcoes do dubl� rodam como quem chamou xbz_api_write (o dono, postgres).

-- Objetos da extensao: dono supabase_admin, EXECUTE para PUBLIC, como em producao.
GRANT CREATE ON SCHEMA extensions TO supabase_admin;
SET ROLE supabase_admin;
CREATE DOMAIN extensions.http_method AS text;
CREATE TYPE extensions.http_header AS (field varchar, value varchar);
CREATE TYPE extensions.http_response AS (
  status integer, content_type varchar, headers extensions.http_header[], content varchar
);
CREATE TYPE extensions.http_request AS (
  method extensions.http_method, uri varchar, headers extensions.http_header[],
  content_type varchar, content varchar
);

CREATE FUNCTION extensions.http_header(field varchar, value varchar)
RETURNS extensions.http_header LANGUAGE sql AS $$ SELECT ($1, $2)::extensions.http_header $$;

CREATE FUNCTION extensions.http_set_curlopt(curlopt varchar, value varchar)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.stub_curlopts VALUES ($1, $2)
  ON CONFLICT ON CONSTRAINT stub_curlopts_pkey DO UPDATE SET valor = EXCLUDED.valor;
  RETURN true;
END $$;

-- `stub.modo`: '' responde 200 | 'erro' falha como o libcurl | 'lento' demora.
CREATE FUNCTION extensions.http(request extensions.http_request)
RETURNS extensions.http_response LANGUAGE plpgsql AS $$
BEGIN
  -- Mesmas recusas do http.c.
  IF request.content IS NOT NULL AND request.content_type IS NULL THEN
    RAISE EXCEPTION 'http_request.content_type is NULL';
  END IF;
  IF request.content IS NULL AND request.method IN ('PUT', 'POST') THEN
    RAISE EXCEPTION 'http_request.content is NULL';
  END IF;

  IF current_setting('stub.modo', true) = 'erro' THEN
    RAISE EXCEPTION 'Couldn''t connect to %', request.uri;
  END IF;
  IF current_setting('stub.modo', true) = 'lento' THEN
    PERFORM pg_sleep(5);
  END IF;

  INSERT INTO public.stub_http_chamadas (metodo, uri, cabecalhos, content_type, content)
  VALUES (request.method, request.uri, request.headers::text, request.content_type, request.content);

  RETURN ROW(200, 'application/json', NULL, '"ok"')::extensions.http_response;
END $$;
RESET ROLE;

INSERT INTO pg_extension (oid, extname, extowner, extnamespace, extrelocatable, extversion)
VALUES (900001, 'http', 10, 'extensions'::regnamespace, false, '1.6');

-- ---------------------------------------------------------------- drift SECDEF
CREATE TABLE public.security_definer_baseline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_name text NOT NULL,
  function_name text NOT NULL,
  function_signature text NOT NULL UNIQUE,
  approved_by text,
  approved_at timestamptz NOT NULL DEFAULT now(),
  justification text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.system_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  alert_type text NOT NULL,
  severity text NOT NULL,
  title text,
  message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  resolved_at timestamptz
);
CREATE TABLE public.health_scan_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_name text,
  status text,
  duration_ms integer,
  details jsonb
);

-- pg_get_functiondef de producao (27/12/2026).
CREATE OR REPLACE FUNCTION public.scan_security_definer_drift()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_added int := 0;
  v_removed int := 0;
  v_added_list text[];
  v_removed_list text[];
  v_started timestamptz := clock_timestamp();
BEGIN
  -- Novas funcoes SECURITY DEFINER nao aprovadas
  WITH current_sd AS (
    SELECT n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  ),
  added AS (
    SELECT sig FROM current_sd
    WHERE sig NOT IN (SELECT function_signature FROM public.security_definer_baseline)
  )
  SELECT count(*), array_agg(sig) INTO v_added, v_added_list FROM added;

  -- Funcoes removidas do schema mas ainda no baseline
  WITH current_sd AS (
    SELECT n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  ),
  removed AS (
    SELECT function_signature AS sig FROM public.security_definer_baseline
    WHERE function_signature NOT IN (SELECT sig FROM current_sd)
  )
  SELECT count(*), array_agg(sig) INTO v_removed, v_removed_list FROM removed;

  -- Dedupe: 1 alerta aberto por tipo (padrao de public.cron_watchdog()).
  IF v_added > 0 OR v_removed > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = 'security_definer_drift' AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (
        alert_type, severity, title, message, metadata
      ) VALUES (
        'security_definer_drift',
        CASE WHEN v_added > 0 THEN 'high' ELSE 'medium' END,
        'Drift detectado no invent�rio SECURITY DEFINER',
        format('Adi��es: %s | Remo��es: %s. Revis�o trimestral obrigat�ria.', v_added, v_removed),
        jsonb_build_object(
          'added', COALESCE(v_added_list, '{}'::text[]),
          'removed', COALESCE(v_removed_list, '{}'::text[])
        )
      );
    ELSE
      UPDATE public.system_alerts
         SET severity = CASE WHEN v_added > 0 THEN 'high' ELSE 'medium' END,
             message = format('Adi��es: %s | Remo��es: %s. Revis�o trimestral obrigat�ria.', v_added, v_removed),
             metadata = jsonb_build_object(
               'added', COALESCE(v_added_list, '{}'::text[]),
               'removed', COALESCE(v_removed_list, '{}'::text[])
             )
       WHERE alert_type = 'security_definer_drift' AND resolved_at IS NULL;
    END IF;
  ELSE
    UPDATE public.system_alerts
       SET resolved_at = now()
     WHERE alert_type = 'security_definer_drift' AND resolved_at IS NULL;
  END IF;

  INSERT INTO public.health_scan_runs(scan_name, status, duration_ms, details)
  VALUES (
    'security_definer_drift',
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_started)::int,
    jsonb_build_object('added', v_added, 'removed', v_removed)
  );

  RETURN jsonb_build_object('added', v_added, 'removed', v_removed);
END;
$function$;

INSERT INTO public.security_definer_baseline (schema_name, function_name, function_signature)
VALUES ('public', 'scan_security_definer_drift', 'public.scan_security_definer_drift()');
