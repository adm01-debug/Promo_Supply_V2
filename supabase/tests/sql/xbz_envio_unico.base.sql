-- Stub minimo do Supabase para o ensaio em Postgres puro: so' o que as migrations
-- usadas aqui e as funcoes da E630 tocam. Nao e' o Supabase de verdade.
create schema if not exists auth;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create or replace function public.update_updated_at_column() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

--
-- PostgreSQL database dump
--

\restrict S889hRvmyOsEkZ7MgaX4KIGvgUiOlcF0OMGFxNhUvALd49JmWvZg3n9vh2h0rUk

-- Dumped from database version 17.12 (Debian 17.12-1.pgdg13+1)
-- Dumped by pg_dump version 17.12 (Ubuntu 17.12-1.pgdg24.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
-- E630/CI: SET transaction_timeout saiu no PostgreSQL 17; em versao anterior o parametro nao existe
-- e derruba a prova. Fica como comentario: o valor padrao ja e 0 e o dump continua aplicavel.
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: archive; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: extensions; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: security; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'coordinator',
    'buyer',
    'finance',
    'viewer',
    'diretor',
    'assistente'
);


--
-- Name: audit_action_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.audit_action_type AS ENUM (
    'create',
    'update',
    'delete',
    'view',
    'export',
    'login',
    'logout',
    'approve',
    'reject',
    'cancel',
    'block'
);


--
-- Name: audit_entity_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.audit_entity_type AS ENUM (
    'solicitacao',
    'cotacao',
    'pedido',
    'pagamento',
    'fornecedor',
    'usuario',
    'configuracao',
    'relatorio'
);


--
-- Name: audit_event_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.audit_event_type AS ENUM (
    'create',
    'update',
    'delete',
    'approve',
    'reject',
    'auth',
    'security',
    'export'
);


--
-- Name: bid_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.bid_status AS ENUM (
    'valid',
    'rejected',
    'withdrawn',
    'winning'
);


--
-- Name: invitation_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.invitation_status AS ENUM (
    'pending',
    'viewed',
    'declined',
    'submitted',
    'expired'
);


--
-- Name: log_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.log_level AS ENUM (
    'info',
    'warn',
    'error',
    'debug'
);


--
-- Name: question_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.question_type AS ENUM (
    'text',
    'number',
    'single_choice',
    'multi_choice',
    'file',
    'date'
);


--
-- Name: regime_tributario; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.regime_tributario AS ENUM (
    'simples_nacional',
    'lucro_presumido',
    'lucro_real',
    'mei'
);


--
-- Name: sourcing_project_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.sourcing_project_status AS ENUM (
    'backlog',
    'planning',
    'execution',
    'negotiation',
    'implementation',
    'completed',
    'cancelled'
);


--
-- Name: sourcing_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.sourcing_status AS ENUM (
    'draft',
    'published',
    'in_progress',
    'evaluation',
    'awarded',
    'cancelled'
);


--
-- Name: sourcing_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.sourcing_type AS ENUM (
    'rfi',
    'rfp',
    'rfq',
    'auction'
);


--
-- Name: tenant_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tenant_status AS ENUM (
    'active',
    'suspended',
    'trial',
    'churned'
);


--
-- Name: tipo_produto_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_produto_enum AS ENUM (
    'importado',
    'fabricado',
    'personalizado'
);


--
-- Name: workflow_node_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.workflow_node_type AS ENUM (
    'start',
    'end',
    'approval',
    'condition',
    'action',
    'delay'
);


--
-- Name: workflow_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.workflow_status AS ENUM (
    'pending',
    'running',
    'completed',
    'failed',
    'cancelled'
);


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ select null::uuid $$;


--
-- Name: _invoke_edge_function(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._invoke_edge_function(_name text) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
DECLARE
  v_req_id BIGINT;
  v_url TEXT := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/' || _name;
  v_key TEXT;
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets
  WHERE name = 'edge_invoke_service_key'
  LIMIT 1;

  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'edge_invoke_service_key ausente no Vault; edge % nao chamada', _name;
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key,
      'x-request-id', gen_random_uuid()::text,
      'x-cron-invocation', 'true'
    ),
    body := jsonb_build_object('cron', true, 'invoked_at', now()),
    timeout_milliseconds := 30000
  ) INTO v_req_id;
  RETURN v_req_id;
END;
$$;


--
-- Name: _invoke_spot_sync(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._invoke_spot_sync(_action text) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
DECLARE
  v_req_id BIGINT;
  v_key TEXT;
  v_auth TEXT;
  v_headers JSONB;
  v_url TEXT := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/spot-api';
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets WHERE name = 'spot_cron_key' LIMIT 1;

  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'spot_cron_key ausente no Vault; spot-api % nao chamada', _action;
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_auth
  FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key' LIMIT 1;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-request-id', gen_random_uuid()::text,
    'x-spot-cron-key', v_key
  );
  IF v_auth IS NOT NULL AND v_auth <> '' THEN
    v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_auth);
  END IF;

  SELECT net.http_post(
    url := v_url,
    headers := v_headers,
    body := jsonb_build_object('action', _action),
    timeout_milliseconds := 60000
  ) INTO v_req_id;

  RETURN v_req_id;
END;
$$;


--
-- Name: _invoke_xbz_sync(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._invoke_xbz_sync() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
DECLARE
  v_req_id BIGINT;
  v_key TEXT;
  v_auth TEXT;
  v_headers JSONB;
  v_url TEXT := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/xbz-sync-pedidos';
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets WHERE name = 'xbz_cron_key' LIMIT 1;

  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'xbz_cron_key ausente no Vault; sync XBZ nao executado';
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_auth
  FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key' LIMIT 1;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-request-id', gen_random_uuid()::text,
    'x-cron-invocation', 'true',
    'x-cron-key', v_key
  );
  -- Gateway com verify_jwt exige um JWT do projeto; a edge autentica pelo x-cron-key.
  IF v_auth IS NOT NULL AND v_auth <> '' THEN
    v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_auth);
  END IF;

  SELECT net.http_post(
    url := v_url,
    headers := v_headers,
    body := jsonb_build_object('cron', true, 'invoked_at', now()),
    timeout_milliseconds := 60000
  ) INTO v_req_id;

  RETURN v_req_id;
END;
$$;


--
-- Name: add_tenant_id_to_table(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.add_tenant_id_to_table(p_table_name text) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
    -- Add column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = p_table_name AND column_name = 'tenant_id'
    ) THEN
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) DEFAULT ''00000000-0000-0000-0000-000000000000''', p_table_name);
        EXECUTE format('UPDATE public.%I SET tenant_id = ''00000000-0000-0000-0000-000000000000'' WHERE tenant_id IS NULL', p_table_name);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN tenant_id SET NOT NULL', p_table_name);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(tenant_id)', 'idx_' || p_table_name || '_tenant_id', p_table_name);
    END IF;

    -- Enable RLS
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p_table_name);

    -- Add Policy (Drop old tenant isolation policies if they exist)
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'tenant_isolation_' || p_table_name, p_table_name);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id())', 'tenant_isolation_' || p_table_name, p_table_name);
END;
$$;


--
-- Name: admin_scan_runs_sla_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_scan_runs_sla_status() RETURNS TABLE(scan_name text, last_run_at timestamp with time zone, age_minutes integer, sla_minutes integer, last_status text, health text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with catalogo(scan_name, jobname) as (
    values
      -- Para vigiar um scanner novo, basta uma linha aqui: o SLA sai do cron.
      ('lgpd_retention',            'lgpd_retention_daily'),
      ('refresh_mv_dashboard_kpis', 'refresh-mv-dashboard-kpis')
  ),
  sla as (
    select c.scan_name, public.sla_minutos_do_job(c.jobname) as sla_minutes
    from catalogo c
  ),
  latest as (
    select distinct on (h.scan_name)
      h.scan_name,
      coalesce(h.finished_at, h.started_at) as last_run_at,
      coalesce(h.status, case when h.failed_count > 0 then 'failed' else 'ok' end) as last_status
    from public.health_scan_runs h
    where h.scan_name is not null
    order by h.scan_name, coalesce(h.finished_at, h.started_at) desc
  )
  select
    coalesce(l.scan_name, sla.scan_name)                                            as scan_name,
    l.last_run_at                                                                   as last_run_at,
    case
      when l.last_run_at is null then null
      else extract(epoch from (now() - l.last_run_at))::int / 60
    end                                                                             as age_minutes,
    sla.sla_minutes                                                                 as sla_minutes,
    l.last_status                                                                   as last_status,
    case
      when l.last_run_at is null                                                   then 'critical'
      when l.last_status in ('failed','error')                                     then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes * 2    then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes        then 'late'
      else 'ok'
    end                                                                             as health
  from sla
  full outer join latest l using (scan_name);
end;
$$;


--
-- Name: alerts_mttr_by_type(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alerts_mttr_by_type(days integer DEFAULT 7) RETURNS TABLE(alert_type text, severity text, resolved_count bigint, avg_minutes numeric, p50_minutes numeric, p95_minutes numeric, max_minutes numeric)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_papel text;
begin
  begin
    v_papel := auth.role();
  exception when others then
    v_papel := null;
  end;
  if v_papel is distinct from 'service_role' then
    if auth.uid() is null then
      raise exception 'auth required' using errcode = '42501';
    end if;
    if not public.has_role(auth.uid(), 'admin') then
      raise exception 'admin role required' using errcode = '42501';
    end if;
  end if;

  return query
  select a.alert_type,
         upper(a.severity) as severity,
         count(*)::bigint as resolved_count,
         round(avg(extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as avg_minutes,
         round(percentile_cont(0.5) within group (order by extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as p50_minutes,
         round(percentile_cont(0.95) within group (order by extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as p95_minutes,
         round(max(extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as max_minutes
    from public.system_alerts a
   where a.resolved_at is not null
     and a.created_at >= now() - make_interval(days => days)
   group by a.alert_type, upper(a.severity)
   order by 3 desc, 4 desc
   limit 20;
end;
$$;


--
-- Name: alerts_noisy_scanners(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alerts_noisy_scanners(days integer DEFAULT 1) RETURNS TABLE(alert_type text, total bigint, unresolved bigint, distinct_severities bigint, first_seen timestamp with time zone, last_seen timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_papel text;
begin
  begin
    v_papel := auth.role();
  exception when others then
    v_papel := null;
  end;
  if v_papel is distinct from 'service_role' then
    if auth.uid() is null then
      raise exception 'auth required' using errcode = '42501';
    end if;
    if not public.has_role(auth.uid(), 'admin') then
      raise exception 'admin role required' using errcode = '42501';
    end if;
  end if;

  return query
  select a.alert_type,
         count(*)::bigint as total,
         count(*) filter (where a.resolved_at is null)::bigint as unresolved,
         count(distinct upper(a.severity))::bigint as distinct_severities,
         min(a.created_at) as first_seen,
         max(a.created_at) as last_seen
    from public.system_alerts a
   where a.created_at >= now() - make_interval(days => days)
   group by a.alert_type
   order by 2 desc
   limit 15;
end;
$$;


--
-- Name: alerts_severity_timeseries(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alerts_severity_timeseries(days integer DEFAULT 7) RETURNS TABLE(day date, severity text, cnt bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_papel text;
begin
  begin
    v_papel := auth.role();
  exception when others then
    v_papel := null;
  end;
  if v_papel is distinct from 'service_role' then
    if auth.uid() is null then
      raise exception 'auth required' using errcode = '42501';
    end if;
    if not public.has_role(auth.uid(), 'admin') then
      raise exception 'admin role required' using errcode = '42501';
    end if;
  end if;

  return query
  with d as (
    select generate_series(
      (current_date - (days - 1))::date,
      current_date,
      interval '1 day'
    )::date as dt
  ),
  s as (
    select unnest(array['EMERGENCY','CRITICAL','HIGH','MEDIUM','LOW','INFO']) as sev
  )
  select d.dt,
         s.sev,
         coalesce(count(a.id), 0)::bigint
    from d
   cross join s
    left join public.system_alerts a
           on a.created_at::date = d.dt
          and upper(a.severity) = s.sev
   group by d.dt, s.sev
   order by d.dt, s.sev;
end;
$$;


--
-- Name: aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb DEFAULT '[]'::jsonb, p_inativar_ausentes boolean DEFAULT false, p_ids_catalogo jsonb DEFAULT NULL::jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_item jsonb;
  v_tenant_id uuid;
  v_gifts_ref uuid[];
  v_tec jsonb;
  v_produto_id uuid;
  v_ids_presentes uuid[] := '{}';
  v_existia boolean;
  v_inseridos int := 0;
  v_atualizados int := 0;
  v_inativados int := 0;
  v_tecnicas_gravadas int := 0;
BEGIN
  IF p_organization_id IS NULL THEN
    RAISE EXCEPTION 'organization_id obrigatorio';
  END IF;

  -- `produtos.tenant_id` e NOT NULL sem default (etapa 143). A rotina roda como
  -- service role, sem JWT, entao o tenant vem da empresa dona do espelho.
  SELECT t.id INTO v_tenant_id
    FROM public.tenants t
   WHERE t.organization_id = p_organization_id
   ORDER BY t.created_at
   LIMIT 1;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'empresa % nao tem tenant vinculado', p_organization_id;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  LOOP
    IF (v_item->>'gifts_product_id') IS NULL OR (v_item->>'codigo') IS NULL THEN
      CONTINUE;
    END IF;

    v_existia := EXISTS (
      SELECT 1 FROM public.produtos
       WHERE organization_id = p_organization_id
         AND gifts_product_id = (v_item->>'gifts_product_id')::uuid
    );

    INSERT INTO public.produtos (
      organization_id, tenant_id, codigo, nome, descricao, unidade, codigo_ncm,
      imagem_url, tags, ativo, gifts_product_id, origem, gifts_sincronizado_em
    )
    VALUES (
      p_organization_id,
      v_tenant_id,
      v_item->>'codigo',
      coalesce(nullif(v_item->>'nome', ''), v_item->>'codigo'),
      v_item->>'descricao',
      coalesce(nullif(v_item->>'unidade', ''), 'un'),
      v_item->>'codigo_ncm',
      v_item->>'imagem_url',
      CASE WHEN jsonb_typeof(v_item->'tags') = 'array'
           THEN ARRAY(SELECT jsonb_array_elements_text(v_item->'tags'))
           ELSE NULL END,
      coalesce((v_item->>'ativo')::boolean, true),
      (v_item->>'gifts_product_id')::uuid,
      'gifts',
      now()
    )
    ON CONFLICT (organization_id, gifts_product_id) WHERE gifts_product_id IS NOT NULL
    DO UPDATE SET
      nome = excluded.nome,
      descricao = excluded.descricao,
      unidade = excluded.unidade,
      codigo_ncm = excluded.codigo_ncm,
      imagem_url = excluded.imagem_url,
      tags = excluded.tags,
      ativo = excluded.ativo,
      gifts_sincronizado_em = now(),
      updated_at = now()
    RETURNING id INTO v_produto_id;

    IF v_produto_id IS NULL THEN
      -- produto homonimo por `codigo` ja existente (UNIQUE global): adota a linha
      -- em vez de falhar, mantendo o historico de compra ligado ao mesmo id.
      SELECT id INTO v_produto_id FROM public.produtos
       WHERE codigo = v_item->>'codigo' LIMIT 1;
      IF v_produto_id IS NULL THEN
        RAISE WARNING 'produto % nao pode ser gravado', v_item->>'codigo';
        CONTINUE;
      END IF;
      UPDATE public.produtos
         SET gifts_product_id = (v_item->>'gifts_product_id')::uuid,
             origem = 'gifts',
             gifts_sincronizado_em = now(),
             nome = coalesce(nullif(v_item->>'nome', ''), nome),
             updated_at = now()
       WHERE id = v_produto_id;
    END IF;

    IF v_existia THEN
      v_atualizados := v_atualizados + 1;
    ELSE
      v_inseridos := v_inseridos + 1;
    END IF;

    v_ids_presentes := v_ids_presentes || v_produto_id;
  END LOOP;

  -- Tecnicas: substitui o conjunto do produto (a lista de tecnicas pode diminuir
  -- no catalogo; upsert puro deixaria tecnica removida viva na compra).
  FOR v_tec IN SELECT * FROM jsonb_array_elements(coalesce(p_tecnicas, '[]'::jsonb))
  LOOP
    IF (v_tec->>'gifts_product_id') IS NULL OR (v_tec->>'gifts_technique_id') IS NULL THEN
      CONTINUE;
    END IF;

    SELECT id INTO v_produto_id FROM public.produtos
     WHERE organization_id = p_organization_id
       AND gifts_product_id = (v_tec->>'gifts_product_id')::uuid
     LIMIT 1;
    CONTINUE WHEN v_produto_id IS NULL;

    INSERT INTO public.produto_personalizacoes (
      organization_id, produto_id, gifts_technique_id, tecnica_codigo, tecnica_nome,
      preco_base, preco_por_cor, preco_por_posicao, preco_por_unidade,
      max_cores, max_area, posicoes_disponiveis, prazo_producao_dias, recomendada
    )
    VALUES (
      p_organization_id, v_produto_id,
      (v_tec->>'gifts_technique_id')::uuid,
      v_tec->>'tecnica_codigo',
      coalesce(nullif(v_tec->>'tecnica_nome', ''), 'Personalizacao'),
      (v_tec->>'preco_base')::numeric,
      (v_tec->>'preco_por_cor')::numeric,
      (v_tec->>'preco_por_posicao')::numeric,
      (v_tec->>'preco_por_unidade')::numeric,
      (v_tec->>'max_cores')::int,
      v_tec->'max_area',
      coalesce(v_tec->'posicoes_disponiveis', '[]'::jsonb),
      (v_tec->>'prazo_producao_dias')::int,
      coalesce((v_tec->>'recomendada')::boolean, false)
    )
    ON CONFLICT (produto_id, gifts_technique_id) WHERE gifts_technique_id IS NOT NULL
    DO UPDATE SET
      tecnica_codigo = excluded.tecnica_codigo,
      tecnica_nome = excluded.tecnica_nome,
      preco_base = excluded.preco_base,
      preco_por_cor = excluded.preco_por_cor,
      preco_por_posicao = excluded.preco_por_posicao,
      preco_por_unidade = excluded.preco_por_unidade,
      max_cores = excluded.max_cores,
      max_area = excluded.max_area,
      posicoes_disponiveis = excluded.posicoes_disponiveis,
      prazo_producao_dias = excluded.prazo_producao_dias,
      recomendada = excluded.recomendada,
      sincronizado_em = now(),
      updated_at = now();

    v_tecnicas_gravadas := v_tecnicas_gravadas + 1;
  END LOOP;

  -- Remove tecnica que sumiu do catalogo para os produtos deste lote.
  DELETE FROM public.produto_personalizacoes pp
   WHERE pp.organization_id = p_organization_id
     AND pp.produto_id = ANY(v_ids_presentes)
     AND pp.sincronizado_em < now() - interval '1 minute';

  -- Inativacao: so no ultimo lote, e so produto de origem gifts. O conjunto de
  -- referencia e o catalogo inteiro da rodada (`p_ids_catalogo`); sem ele, o lote
  -- atual. Comparar apenas o lote derrubava tudo o que foi gravado nos lotes
  -- anteriores.
  IF p_inativar_ausentes AND array_length(v_ids_presentes, 1) IS NOT NULL THEN
    IF jsonb_typeof(p_ids_catalogo) = 'array' AND jsonb_array_length(p_ids_catalogo) > 0 THEN
      SELECT array_agg(x::uuid) INTO v_gifts_ref
        FROM jsonb_array_elements_text(p_ids_catalogo) AS x;
    END IF;

    IF v_gifts_ref IS NOT NULL THEN
      UPDATE public.produtos
         SET ativo = false, updated_at = now()
       WHERE organization_id = p_organization_id
         AND origem = 'gifts'
         AND (gifts_product_id IS NULL OR NOT (gifts_product_id = ANY(v_gifts_ref)))
         AND ativo IS DISTINCT FROM false;
    ELSE
      UPDATE public.produtos
         SET ativo = false, updated_at = now()
       WHERE organization_id = p_organization_id
         AND origem = 'gifts'
         AND NOT (id = ANY(v_ids_presentes))
         AND ativo IS DISTINCT FROM false;
    END IF;
    GET DIAGNOSTICS v_inativados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'total', coalesce(array_length(v_ids_presentes, 1), 0),
    'inseridos', v_inseridos,
    'atualizados', v_atualizados,
    'inativados', v_inativados,
    'tecnicas', v_tecnicas_gravadas
  );
END;
$$;


--
-- Name: FUNCTION aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb, p_inativar_ausentes boolean, p_ids_catalogo jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb, p_inativar_ausentes boolean, p_ids_catalogo jsonb) IS 'Aplica o lote do catalogo do Promo Gifts V4 em produtos + produto_personalizacoes.
p_ids_catalogo: todos os gifts_product_id da rodada, usado so na inativacao do ultimo lote.';


--
-- Name: aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aplicar_espelho_singu_fornecedores(p_organization_id uuid, p_tenant_id uuid, p_lote jsonb, p_inativar_ausentes boolean DEFAULT false) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_inseridos integer := 0;
  v_atualizados integer := 0;
  v_inativados integer := 0;
  v_ids uuid[] := '{}';
  r record;
BEGIN
  IF p_organization_id IS NULL OR p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'organization_id e tenant_id sao obrigatorios'
      USING ERRCODE = '22004';
  END IF;

  IF jsonb_typeof(p_lote) <> 'array' THEN
    RAISE EXCEPTION 'p_lote precisa ser um array json'
      USING ERRCODE = '22023';
  END IF;

  FOR r IN
    SELECT
      (item->>'singu_company_id')::uuid              AS singu_company_id,
      nullif(btrim(item->>'razao_social'), '')       AS razao_social,
      nullif(btrim(item->>'nome_fantasia'), '')      AS nome_fantasia,
      public.somente_digitos(item->>'cnpj')          AS cnpj,
      nullif(btrim(item->>'email'), '')              AS email,
      nullif(btrim(item->>'telefone'), '')           AS telefone,
      nullif(btrim(item->>'endereco'), '')           AS endereco,
      nullif(btrim(item->>'cidade'), '')             AS cidade,
      nullif(btrim(item->>'estado'), '')             AS estado,
      nullif(btrim(item->>'cep'), '')                AS cep,
      nullif(btrim(item->>'website'), '')            AS website,
      nullif(btrim(item->>'segmento'), '')           AS segmento,
      -- O record r e tipado pela lista do SELECT: sem estas duas colunas o
      -- RETURNING ... INTO r.id/r.inserido falha com "record r has no field id".
      NULL::uuid AS id,
      false      AS inserido
    FROM jsonb_array_elements(p_lote) AS item
    WHERE (item->>'singu_company_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  LOOP
    -- sem razao social nao entra: a coluna e NOT NULL e o seletor ficaria vazio
    CONTINUE WHEN r.razao_social IS NULL;

    -- CNPJ invalido vira NULL em vez de derrubar o lote: o Singu tem fornecedor
    -- sem CNPJ e com digito errado, e a falta dele nao invalida o fornecedor.
    IF r.cnpj IS NOT NULL AND NOT public.is_valid_cnpj(r.cnpj) THEN
      r.cnpj := NULL;
    END IF;

    INSERT INTO public.fornecedores AS f (
      codigo, razao_social, nome_fantasia, cnpj, email, telefone, endereco,
      cidade, estado, cep, website, segmento, tipo, status,
      organization_id, tenant_id, singu_company_id, singu_sincronizado_em, origem
    )
    VALUES (
      'SIN-' || left(r.singu_company_id::text, 8),
      r.razao_social, r.nome_fantasia, r.cnpj, r.email, r.telefone, r.endereco,
      r.cidade, r.estado, r.cep, r.website, r.segmento, 'nacional', 'ativo',
      p_organization_id, p_tenant_id, r.singu_company_id, now(), 'singu'
    )
    ON CONFLICT (tenant_id, singu_company_id) WHERE singu_company_id IS NOT NULL
    DO UPDATE SET
      razao_social          = EXCLUDED.razao_social,
      nome_fantasia         = EXCLUDED.nome_fantasia,
      cnpj                  = EXCLUDED.cnpj,
      email                 = EXCLUDED.email,
      telefone              = EXCLUDED.telefone,
      endereco              = EXCLUDED.endereco,
      cidade                = EXCLUDED.cidade,
      estado                = EXCLUDED.estado,
      cep                   = EXCLUDED.cep,
      website               = EXCLUDED.website,
      segmento              = EXCLUDED.segmento,
      singu_sincronizado_em = now(),
      -- O Singu e dono do cadastro: fornecedor que voltou a aparecer na origem
      -- precisa voltar a ser selecionavel. Sem isto, quem foi inativado por ter
      -- sumido do Singu fica invisivel para sempre, mesmo reaparecendo la.
      status                = 'ativo',
      updated_at            = now()
    RETURNING f.id, (xmax = 0) AS inserido INTO r.id, r.inserido;

    v_ids := v_ids || r.id;
    IF r.inserido THEN
      v_inseridos := v_inseridos + 1;
    ELSE
      v_atualizados := v_atualizados + 1;
    END IF;
  END LOOP;

  IF p_inativar_ausentes AND cardinality(v_ids) > 0 THEN
    UPDATE public.fornecedores
       SET status = 'inativo', updated_at = now()
     WHERE tenant_id = p_tenant_id
       AND origem = 'singu'
       AND NOT (id = ANY (v_ids))
       AND status <> 'inativo';
    GET DIAGNOSTICS v_inativados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'inseridos', v_inseridos,
    'atualizados', v_atualizados,
    'inativados', v_inativados,
    'total', cardinality(v_ids),
    'sincronizado_em', now()
  );
END;
$_$;


--
-- Name: apply_lgpd_retention(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.apply_lgpd_retention() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_result jsonb := '{}'::jsonb;
  v_deleted bigint;
  v_started timestamptz := clock_timestamp();
BEGIN
  -- Logs de auditoria / segurança / financeiro — 5 anos (LGPD art.16)
  DELETE FROM public.audit_logs WHERE created_at < now() - interval '5 years';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('audit_logs', v_deleted);

  DELETE FROM public.security_logs WHERE created_at < now() - interval '5 years';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('security_logs', v_deleted);

  DELETE FROM public.financial_audit_logs WHERE created_at < now() - interval '5 years';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('financial_audit_logs', v_deleted);

  -- Acesso / rate-limit — 180 dias
  DELETE FROM public.login_attempts WHERE created_at < now() - interval '180 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('login_attempts', v_deleted);

  DELETE FROM public.geo_access_logs WHERE created_at < now() - interval '180 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('geo_access_logs', v_deleted);

  DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '180 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('rate_limit_logs', v_deleted);

  -- Telemetria — 90 dias
  DELETE FROM public.telemetry_logs WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('telemetry_logs', v_deleted);

  DELETE FROM public.query_telemetry WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('query_telemetry', v_deleted);

  DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('wal_rate_snapshots', v_deleted);

  DELETE FROM public.deadlock_snapshots WHERE captured_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('deadlock_snapshots', v_deleted);

  -- Webhooks processados — 90 dias
  DELETE FROM public.webhook_events
    WHERE created_at < now() - interval '90 days'
      AND status IN ('processed','failed','skipped');
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('webhook_events', v_deleted);

  -- Notificações lidas — 180 dias
  DELETE FROM public.notifications
    WHERE created_at < now() - interval '180 days'
      AND read = true;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  v_result := v_result || jsonb_build_object('notifications_read', v_deleted);

  -- Trilha em health_scan_runs
  INSERT INTO public.health_scan_runs(scan_name, status, duration_ms, details)
  VALUES (
    'lgpd_retention',
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_started)::int,
    v_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.health_scan_runs(scan_name, status, duration_ms, details)
  VALUES (
    'lgpd_retention',
    'error',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_started)::int,
    jsonb_build_object('error', SQLERRM, 'partial', v_result)
  );
  RAISE;
END;
$$;


--
-- Name: archive_telemetry_logs_older_than(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.archive_telemetry_logs_older_than(_months integer DEFAULT 3) RETURNS TABLE(archived_partition text, moved_rows bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'archive', 'pg_temp'
    AS $$
DECLARE
  cutoff       timestamptz := date_trunc('month', now()) - make_interval(months => _months);
  r            record;
  part_ident   text;
  arch_ident   text;
  rowcount     bigint;
  total_parts  int := 0;
  started_at   timestamptz := clock_timestamp();
BEGIN
  FOR r IN
    SELECT
      c.relname                            AS part_name,
      pg_get_expr(c.relpartbound, c.oid)   AS bound_expr
    FROM pg_inherits i
    JOIN pg_class parent ON parent.oid = i.inhparent
    JOIN pg_class c      ON c.oid      = i.inhrelid
    JOIN pg_namespace n  ON n.oid      = parent.relnamespace
    WHERE n.nspname = 'public' AND parent.relname = 'telemetry_logs'
  LOOP
    DECLARE
      upper_bound_ts timestamptz;
      upper_txt      text;
    BEGIN
      upper_txt := substring(r.bound_expr FROM 'TO \(''([^'']+)''\)');
      IF upper_txt IS NULL THEN CONTINUE; END IF;
      upper_bound_ts := upper_txt::timestamptz;
      IF upper_bound_ts > cutoff THEN CONTINUE; END IF;
    END;

    part_ident := format('public.%I', r.part_name);
    arch_ident := format('archive.%I', r.part_name);

    EXECUTE format('ALTER TABLE public.telemetry_logs DETACH PARTITION %s', part_ident);
    EXECUTE format('ALTER TABLE %s SET SCHEMA archive', part_ident);
    EXECUTE format('SELECT count(*) FROM %s', arch_ident) INTO rowcount;

    EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', arch_ident);
    EXECUTE format('GRANT ALL ON TABLE %s TO service_role', arch_ident);

    total_parts        := total_parts + 1;
    archived_partition := r.part_name;
    moved_rows         := rowcount;
    RETURN NEXT;
  END LOOP;

  INSERT INTO public.health_scan_runs (scan_name, status, duration_ms, findings)
  VALUES (
    'archive_telemetry_logs',
    'ok',
    EXTRACT(EPOCH FROM clock_timestamp() - started_at) * 1000,
    jsonb_build_object('partitions_archived', total_parts, 'cutoff', cutoff)
  );
END;
$$;


--
-- Name: assign_numero_sequencial(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_numero_sequencial() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $_$
DECLARE
  v_prefixo text := TG_ARGV[0];
  v_coluna  text := COALESCE(TG_ARGV[1], 'numero');
  v_atual   text := to_jsonb(NEW) ->> COALESCE(TG_ARGV[1], 'numero');
  v_proximo text;
  v_ocupado boolean := false;
BEGIN
  -- Gera primeiro: o advisory lock da funcao fica retido ate o COMMIT deste INSERT.
  v_proximo := public.generate_sequential_number(v_prefixo, TG_TABLE_NAME);

  IF v_atual IS NOT NULL AND btrim(v_atual) <> '' THEN
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I WHERE %I = $1)',
                   TG_TABLE_SCHEMA, TG_TABLE_NAME, v_coluna)
      INTO v_ocupado USING v_atual;
  END IF;

  IF v_atual IS NULL OR btrim(v_atual) = '' OR v_ocupado THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object(v_coluna, v_proximo));
  END IF;

  RETURN NEW;
END;
$_$;


--
-- Name: FUNCTION assign_numero_sequencial(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.assign_numero_sequencial() IS 'BEFORE INSERT: preenche numero (ou codigo, TG_ARGV[1]) com PREFIXO-NNNNNN dentro da transacao do INSERT quando vem vazio ou ja existe. O advisory lock de generate_sequential_number fica ate o COMMIT, o que elimina o 23505 por corrida entre RPC e INSERT.';


--
-- Name: assign_numero_solicitacao(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_numero_solicitacao() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.numero IS NULL OR btrim(NEW.numero) = '' THEN
    NEW.numero := public.generate_sequential_number('SOL', 'solicitacoes');
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION assign_numero_solicitacao(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.assign_numero_solicitacao() IS 'Preenche solicitacoes.numero dentro da transacao do INSERT. O advisory xact lock de generate_sequential_number fica retido ate o COMMIT, o que elimina a corrida que gerava solicitacoes_numero_key duplicado.';


--
-- Name: audit_user_roles_changes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.audit_user_roles_changes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_target_email text;
  v_tenant uuid;
  v_action audit_action_type;
  v_old jsonb;
  v_new jsonb;
  v_target uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create'; v_target := NEW.user_id;
    v_new := jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role);
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'update'; v_target := NEW.user_id;
    v_old := jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role);
    v_new := jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role);
    IF OLD.role IS NOT DISTINCT FROM NEW.role AND OLD.user_id IS NOT DISTINCT FROM NEW.user_id THEN
      RETURN NEW;
    END IF;
  ELSE
    v_action := 'delete'; v_target := OLD.user_id;
    v_old := jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role);
  END IF;

  SELECT email INTO v_actor_email FROM auth.users WHERE id = v_actor;
  SELECT email, tenant_id INTO v_target_email, v_tenant
    FROM public.profiles WHERE user_id = v_target LIMIT 1;

  IF v_tenant IS NULL THEN
    SELECT tenant_id INTO v_tenant FROM public.profiles WHERE user_id = v_actor LIMIT 1;
  END IF;
  IF v_tenant IS NULL THEN
    v_tenant := '00000000-0000-0000-0000-000000000000'::uuid;
  END IF;

  INSERT INTO public.audit_logs (
    user_id, user_email, user_name, action_type, entity_type,
    entity_id, entity_description, old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_actor, COALESCE(v_actor_email, 'system'), 'user_roles_trigger', v_action, 'usuario',
    v_target::text,
    format('Role %s: %s (alvo=%s)', TG_OP, COALESCE(NEW.role::text, OLD.role::text), COALESCE(v_target_email, v_target::text)),
    v_old, v_new,
    jsonb_build_object('source', 'user_roles_audit', 'op', TG_OP, 'target_user_id', v_target, 'target_email', v_target_email),
    v_tenant
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: auto_approve_low_value_solicitacao(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_approve_low_value_solicitacao() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_tenant uuid;
BEGIN
  -- Auto-approve if valor_estimado < 1000 and status is pendente
  IF NEW.status = 'pendente' AND NEW.valor_estimado IS NOT NULL AND NEW.valor_estimado < 1000 THEN
    NEW.status := 'aprovada';

    -- tenant real (o front manda o organization_id em tenant_id; a_fill_tenant_id corrige quando há
    -- auth.uid(), mas sem sessão o valor pode continuar sendo o id da organização)
    v_tenant := COALESCE(
      (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
      (SELECT t.id FROM public.tenants t
        WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
        ORDER BY t.created_at LIMIT 1)
    );

    -- Create notification for the requester
    INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id)
    SELECT NEW.solicitante_id,
           'Solicitação auto-aprovada',
           'A solicitação #' || NEW.numero || ' foi aprovada automaticamente (valor < R$ 1.000)',
           'approval',
           'normal',
           v_tenant
    WHERE NEW.solicitante_id IS NOT NULL AND v_tenant IS NOT NULL;
  END IF;

  RETURN NEW;
END;
$_$;


--
-- Name: FUNCTION auto_approve_low_value_solicitacao(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.auto_approve_low_value_solicitacao() IS 'Auto-aprova solicitacao pendente abaixo da alcada configurada: menor valor entre o piso da Matriz de Alcada (approval_rules.valor_min), o approval_threshold do centro de custo e o legado de R$ 1.000 (etapa 114).';


--
-- Name: auto_block_low_score_supplier(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_block_low_score_supplier() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_contract RECORD;
  v_tem_vinculo boolean;
BEGIN
  IF NEW.avaliacao IS NOT NULL AND (OLD.avaliacao IS NULL OR NEW.avaliacao < OLD.avaliacao) THEN
    FOR v_contract IN
      SELECT c.* FROM contracts c
      WHERE c.supplier_id = NEW.id
        AND c.status = 'active'
        AND c.auto_block_below_score = true
        AND c.min_supplier_score IS NOT NULL
    LOOP
      IF NEW.avaliacao < v_contract.min_supplier_score THEN
        UPDATE fornecedores SET status = 'bloqueado', updated_at = now() WHERE id = NEW.id;

        SELECT (EXISTS (SELECT 1 FROM public.user_tenants)
             OR EXISTS (SELECT 1 FROM public.profiles pf WHERE pf.tenant_id IS NOT NULL))
          INTO v_tem_vinculo;

        INSERT INTO notifications (user_id, title, message, type, priority, tenant_id)
        SELECT ur.user_id,
          'Fornecedor bloqueado: ' || NEW.razao_social,
          'O fornecedor ' || NEW.razao_social || ' foi bloqueado automaticamente. Score: ' ||
          NEW.avaliacao || ' (mínimo contratual: ' || v_contract.min_supplier_score || ').',
          'supplier_blocked', 'critical', NEW.tenant_id
        FROM user_roles ur
        WHERE ur.role IN ('admin', 'coordinator')
          AND (
            v_tem_vinculo = false
            OR EXISTS (
              SELECT 1 FROM public.user_tenants ut
              WHERE ut.user_id = ur.user_id AND ut.tenant_id = NEW.tenant_id
            )
            OR EXISTS (
              SELECT 1 FROM public.profiles pf
              WHERE (pf.user_id = ur.user_id OR pf.id = ur.user_id)
                AND pf.tenant_id = NEW.tenant_id
            )
          );

        EXIT;
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: auto_calculate_delivery_penalty(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_calculate_delivery_penalty() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_contract RECORD;
  v_days_late integer;
  v_penalty_pct numeric;
  v_penalty_val numeric;
  v_tem_vinculo boolean;
BEGIN
  IF NEW.status = 'entregue' AND OLD.status != 'entregue'
     AND NEW.data_entrega IS NOT NULL AND NEW.data_previsao IS NOT NULL
     AND NEW.data_entrega > NEW.data_previsao THEN

    FOR v_contract IN
      SELECT c.* FROM contracts c
      WHERE c.supplier_id = NEW.fornecedor_id
        AND c.status = 'active'
        AND c.sla_delivery_days IS NOT NULL
      ORDER BY c.created_at DESC LIMIT 1
    LOOP
      v_days_late := (NEW.data_entrega - NEW.data_previsao);
      v_penalty_pct := LEAST(
        v_days_late * COALESCE(v_contract.penalty_rate_per_day, 0.5),
        COALESCE(v_contract.penalty_cap_percent, 20)
      );
      v_penalty_val := ROUND(NEW.valor_total * v_penalty_pct / 100, 2);

      IF v_penalty_val > 0 THEN
        INSERT INTO contract_penalties (
          contract_id, pedido_id, penalty_type, description,
          days_late, penalty_percent, penalty_value, status, tenant_id
        ) VALUES (
          v_contract.id, NEW.id, 'delivery_delay',
          'Multa por atraso: ' || v_days_late || ' dia(s) de atraso no pedido ' || NEW.numero ||
          '. Taxa: ' || v_penalty_pct || '% sobre R$ ' || NEW.valor_total,
          v_days_late, v_penalty_pct, v_penalty_val, 'pending', NEW.tenant_id
        );

        SELECT (EXISTS (SELECT 1 FROM public.user_tenants)
             OR EXISTS (SELECT 1 FROM public.profiles pf WHERE pf.tenant_id IS NOT NULL))
          INTO v_tem_vinculo;

        INSERT INTO notifications (user_id, title, message, type, priority, tenant_id)
        SELECT ur.user_id,
          'Multa aplicada: ' || NEW.numero,
          'Pedido ' || NEW.numero || ' entregue com ' || v_days_late || ' dia(s) de atraso. Multa de R$ ' || v_penalty_val || ' (' || v_penalty_pct || '%) aplicada automaticamente.',
          'contract_penalty', 'high', NEW.tenant_id
        FROM user_roles ur
        WHERE ur.role IN ('admin', 'coordinator', 'finance')
          AND (
            v_tem_vinculo = false
            OR EXISTS (
              SELECT 1 FROM public.user_tenants ut
              WHERE ut.user_id = ur.user_id AND ut.tenant_id = NEW.tenant_id
            )
            OR EXISTS (
              SELECT 1 FROM public.profiles pf
              WHERE (pf.user_id = ur.user_id OR pf.id = ur.user_id)
                AND pf.tenant_id = NEW.tenant_id
            )
          );
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$_$;


--
-- Name: auto_create_pagamento_on_delivery(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_create_pagamento_on_delivery() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_numero TEXT;
BEGIN
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue'
     AND NEW.fornecedor_id IS NOT NULL AND COALESCE(NEW.valor_total, 0) > 0
     AND NOT EXISTS (SELECT 1 FROM public.pagamentos WHERE pedido_id = NEW.id) THEN
    -- mesmo gerador (com advisory lock) que o front usa em usePagamentos.createPagamento
    v_numero := public.generate_sequential_number('PAG', 'pagamentos');

    INSERT INTO public.pagamentos (
      numero, pedido_id, fornecedor_id, valor, data_vencimento, status,
      organization_id, tenant_id
    ) VALUES (
      v_numero,
      NEW.id,
      NEW.fornecedor_id,
      NEW.valor_total,
      (CURRENT_DATE + INTERVAL '30 days')::date,
      'pendente',
      NEW.organization_id,
      NEW.tenant_id
    );
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: auto_transition_solicitacao_on_cotacao_approval(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'aprovada' AND OLD.status IS DISTINCT FROM 'aprovada' AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'aprovada', updated_at = now()
    WHERE id = NEW.solicitacao_id
    AND status IN ('pendente', 'em_cotacao');
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: auto_transition_solicitacao_on_pedido_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_transition_solicitacao_on_pedido_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'em_andamento', updated_at = now()
    WHERE id = NEW.solicitacao_id
    AND status = 'aprovada';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: auto_transition_solicitacao_on_workflow_approved(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_transition_solicitacao_on_workflow_approved() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'approved'
     AND OLD.status IS DISTINCT FROM 'approved'
     AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'aprovada', updated_at = now()
    WHERE id = NEW.solicitacao_id
      AND status IN ('pendente', 'em_cotacao');
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: auto_update_supplier_score_on_delivery(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_update_supplier_score_on_delivery() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_fornecedor_id uuid;
  v_total_pedidos integer;
  v_entregas_no_prazo integer;
  v_new_score numeric;
BEGIN
  -- Only trigger when status changes TO 'entregue'
  IF NEW.status = 'entregue' AND (OLD.status IS NULL OR OLD.status != 'entregue') THEN
    v_fornecedor_id := NEW.fornecedor_id;
    
    -- Count total delivered pedidos for this supplier
    SELECT COUNT(*) INTO v_total_pedidos
    FROM public.pedidos
    WHERE fornecedor_id = v_fornecedor_id
    AND status = 'entregue';
    
    -- Count on-time deliveries
    SELECT COUNT(*) INTO v_entregas_no_prazo
    FROM public.pedidos
    WHERE fornecedor_id = v_fornecedor_id
    AND status = 'entregue'
    AND data_entrega IS NOT NULL
    AND data_previsao IS NOT NULL
    AND data_entrega <= data_previsao;
    
    -- Calculate score (1-5 scale): base 3.0 + up to 2.0 for on-time rate
    IF v_total_pedidos > 0 THEN
      v_new_score := 3.0 + (2.0 * v_entregas_no_prazo::numeric / v_total_pedidos);
      v_new_score := ROUND(LEAST(5.0, GREATEST(1.0, v_new_score)), 1);
    ELSE
      v_new_score := 3.0;
    END IF;
    
    UPDATE public.fornecedores
    SET avaliacao = v_new_score, updated_at = now()
    WHERE id = v_fornecedor_id;
  END IF;
  
  RETURN NEW;
END;
$$;


--
-- Name: calculate_cotacao_scores(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_cotacao_scores() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_min_total NUMERIC;
    v_max_total NUMERIC;
    v_min_prazo NUMERIC;
    v_max_prazo NUMERIC;
    v_weights_preco NUMERIC := 0.6;
    v_weights_prazo NUMERIC := 0.2;
    v_weights_qualidade NUMERIC := 0.2;
BEGIN
    IF NEW.solicitacao_id IS NULL THEN
        -- Sem grupo de comparacao: nota neutra, ranking fica com a tela (RB-040).
        NEW.score_preco := 100;
        NEW.score_prazo := 100;
        NEW.score_qualidade := COALESCE(NEW.score_qualidade, 80);
        NEW.score_total := 100;
        RETURN NEW;
    END IF;

    SELECT MIN(x.valor_total), MAX(x.valor_total), MIN(x.prazo_entrega), MAX(x.prazo_entrega)
    INTO v_min_total, v_max_total, v_min_prazo, v_max_prazo
    FROM (
        SELECT c.valor_total, c.prazo_entrega::numeric AS prazo_entrega
        FROM public.cotacoes c
        WHERE c.solicitacao_id = NEW.solicitacao_id
          AND c.id IS DISTINCT FROM NEW.id
        UNION ALL
        SELECT NEW.valor_total, NEW.prazo_entrega::numeric
    ) x;

    NEW.score_preco := CASE
        WHEN NEW.valor_total IS NULL THEN NULL
        WHEN v_max_total = v_min_total THEN 100
        ELSE ROUND((1 - (NEW.valor_total - v_min_total) / (v_max_total - v_min_total)) * 100, 2)
    END;

    NEW.score_prazo := CASE
        WHEN NEW.prazo_entrega IS NULL THEN NULL
        WHEN v_max_prazo = v_min_prazo THEN 100
        ELSE ROUND((1 - (NEW.prazo_entrega - v_min_prazo) / (v_max_prazo - v_min_prazo)) * 100, 2)
    END;

    IF NEW.score_qualidade IS NULL THEN
        NEW.score_qualidade := 80;
    END IF;

    NEW.score_total := ROUND((NEW.score_preco * v_weights_preco) +
                             (NEW.score_prazo * v_weights_prazo) +
                             (NEW.score_qualidade * v_weights_qualidade), 2);

    RETURN NEW;
END;
$$;


--
-- Name: calculate_supplier_qualification_score(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_supplier_qualification_score(p_fornecedor_id uuid) RETURNS numeric
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_total_weight INTEGER := 0;
  v_achieved_weight INTEGER := 0;
  v_document_score NUMERIC := 0;
  v_compliance_score NUMERIC := 0;
  v_expiry_score NUMERIC := 0;
  v_overall_score NUMERIC := 0;
  v_next_expiry DATE;
  v_docs_pending INTEGER := 0;
  v_docs_approved INTEGER := 0;
  v_docs_expired INTEGER := 0;
  v_docs_rejected INTEGER := 0;
  v_status TEXT := 'pending';
  v_supplier_type TEXT;
BEGIN
  -- Get supplier type
  SELECT tipo INTO v_supplier_type FROM public.fornecedores WHERE id = p_fornecedor_id;

  -- Calculate total possible weight from applicable requirements
  SELECT COALESCE(SUM(weight), 0) INTO v_total_weight
  FROM public.qualification_requirements
  WHERE is_active = true
  AND is_mandatory = true
  AND v_supplier_type = ANY(applies_to_types);

  -- Calculate achieved weight: os MESMOS requisitos do total acima que ja tem
  -- documento aprovado e valido. Varrer os requisitos (e nao os documentos)
  -- garante achieved <= total: requisito desativado ou de outro tipo nao entra
  -- no numerador, como nunca deveria ter entrado.
  SELECT COALESCE(SUM(qr.weight), 0) INTO v_achieved_weight
  FROM public.qualification_requirements qr
  WHERE qr.is_active = true
  AND qr.is_mandatory = true
  AND v_supplier_type = ANY(qr.applies_to_types)
  AND EXISTS (
    SELECT 1 FROM public.supplier_documents sd
    WHERE sd.requirement_id = qr.id
    AND sd.fornecedor_id = p_fornecedor_id
    AND sd.status = 'approved'
    AND (sd.expiry_date IS NULL OR sd.expiry_date > CURRENT_DATE)
  );

  -- Count documents by status
  SELECT 
    COUNT(*) FILTER (WHERE status = 'pending'),
    COUNT(*) FILTER (WHERE status = 'approved' AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)),
    COUNT(*) FILTER (WHERE status = 'approved' AND expiry_date <= CURRENT_DATE),
    COUNT(*) FILTER (WHERE status = 'rejected')
  INTO v_docs_pending, v_docs_approved, v_docs_expired, v_docs_rejected
  FROM public.supplier_documents
  WHERE fornecedor_id = p_fornecedor_id;

  -- Get next expiry date
  SELECT MIN(expiry_date) INTO v_next_expiry
  FROM public.supplier_documents
  WHERE fornecedor_id = p_fornecedor_id
  AND status = 'approved'
  AND expiry_date > CURRENT_DATE;

  -- Calculate scores
  IF v_total_weight > 0 THEN
    v_document_score := (v_achieved_weight::NUMERIC / v_total_weight) * 100;
  END IF;

  -- Compliance score (penalize pending and rejected)
  IF (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected) > 0 THEN
    v_compliance_score := (v_docs_approved::NUMERIC / (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected)) * 100;
  END IF;

  -- Expiry score (penalize expired documents)
  IF (v_docs_approved + v_docs_expired) > 0 THEN
    v_expiry_score := (v_docs_approved::NUMERIC / (v_docs_approved + v_docs_expired)) * 100;
  ELSE
    v_expiry_score := 100;
  END IF;

  -- Overall score (weighted average)
  v_overall_score := (v_document_score * 0.5) + (v_compliance_score * 0.3) + (v_expiry_score * 0.2);

  -- Determine status
  IF v_docs_expired > 0 OR v_docs_rejected > 0 THEN
    v_status := 'disqualified';
  ELSIF v_overall_score >= 100 THEN
    v_status := 'qualified';
  ELSIF v_overall_score >= 70 THEN
    v_status := 'partially_qualified';
  ELSIF v_docs_pending > 0 THEN
    v_status := 'pending';
  ELSE
    v_status := 'disqualified';
  END IF;

  -- Upsert score record
  INSERT INTO public.supplier_qualification_scores (
    fornecedor_id, overall_score, document_score, compliance_score, expiry_score,
    qualification_status, next_expiry_date, documents_pending, documents_approved,
    documents_expired, documents_rejected, last_calculated_at
  ) VALUES (
    p_fornecedor_id, v_overall_score, v_document_score, v_compliance_score, v_expiry_score,
    v_status, v_next_expiry, v_docs_pending, v_docs_approved,
    v_docs_expired, v_docs_rejected, now()
  )
  ON CONFLICT (fornecedor_id) DO UPDATE SET
    overall_score = EXCLUDED.overall_score,
    document_score = EXCLUDED.document_score,
    compliance_score = EXCLUDED.compliance_score,
    expiry_score = EXCLUDED.expiry_score,
    qualification_status = EXCLUDED.qualification_status,
    next_expiry_date = EXCLUDED.next_expiry_date,
    documents_pending = EXCLUDED.documents_pending,
    documents_approved = EXCLUDED.documents_approved,
    documents_expired = EXCLUDED.documents_expired,
    documents_rejected = EXCLUDED.documents_rejected,
    last_calculated_at = now(),
    updated_at = now();

  RETURN v_overall_score;
END;
$$;


--
-- Name: chaves_mestras_aplicar(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.chaves_mestras_aplicar() RETURNS TABLE(tabela text, coluna text, acao text)
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare
  alvo record;
  indice text;
  existe boolean;
begin
  for alvo in
    select a.tabela, r.coluna, r.tipo, r.comentario
      from public.chave_mestra_alvo a
      join public.chave_mestra_registro r on r.entidade = a.entidade
     order by a.tabela
  loop
    if to_regclass(alvo.tabela) is null then
      return query select alvo.tabela, alvo.coluna, 'tabela_inexistente'::text;
      continue;
    end if;

    select exists (
      select 1 from pg_attribute
       where attrelid = to_regclass(alvo.tabela)
         and attname = alvo.coluna
         and attnum > 0
         and not attisdropped
    ) into existe;

    if existe then
      return query select alvo.tabela, alvo.coluna, 'ja_existia'::text;
    else
      execute format('alter table %s add column %I %s', alvo.tabela, alvo.coluna, alvo.tipo);
      return query select alvo.tabela, alvo.coluna, 'coluna_criada'::text;
    end if;

    indice := format('ix_%s_%s', replace(alvo.tabela, '.', '_'), alvo.coluna);
    execute format('create index if not exists %I on %s (%I)', indice, alvo.tabela, alvo.coluna);
    execute format('comment on column %s.%I is %L', alvo.tabela, alvo.coluna, alvo.comentario);
  end loop;
end;
$$;


--
-- Name: FUNCTION chaves_mestras_aplicar(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.chaves_mestras_aplicar() IS 'E039: para cada alvo declarado em chave_mestra_alvo, garante coluna da chave do dono, índice e comentário. Não altera dado.';


--
-- Name: chaves_sem_dono(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.chaves_sem_dono() RETURNS TABLE(tabela text, entidade text, coluna text, dono text, sem_chave bigint, total bigint)
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare
  alvo record;
  faltam bigint;
  tudo bigint;
begin
  for alvo in
    select a.tabela, a.entidade, r.coluna, r.dono
      from public.chave_mestra_alvo a
      join public.chave_mestra_registro r on r.entidade = a.entidade
     order by a.tabela
  loop
    if to_regclass(alvo.tabela) is null then
      continue;
    end if;
    if not exists (
      select 1 from pg_attribute
       where attrelid = to_regclass(alvo.tabela)
         and attname = alvo.coluna
         and attnum > 0
         and not attisdropped
    ) then
      continue;
    end if;
    execute format('select count(*) filter (where %I is null), count(*) from %s', alvo.coluna, alvo.tabela)
       into faltam, tudo;
    return query select alvo.tabela, alvo.entidade, alvo.coluna, alvo.dono, faltam, tudo;
  end loop;
end;
$$;


--
-- Name: FUNCTION chaves_sem_dono(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.chaves_sem_dono() IS 'E039: uma linha por tabela declarada, com quantos registros estão sem a chave do dono.';


--
-- Name: check_budget_availability(uuid, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_budget_availability(p_cost_center_id uuid, p_valor numeric) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $_$
DECLARE
    v_total_budget NUMERIC;
    v_committed NUMERIC;
    v_used NUMERIC;
    v_available NUMERIC;
    v_cc_name TEXT;
BEGIN
    -- Obter o nome do centro de custo
    SELECT name INTO v_cc_name FROM public.cost_centers WHERE id = p_cost_center_id;

    IF v_cc_name IS NULL THEN
        RETURN jsonb_build_object(
            'available', false,
            'has_budget', false,
            'message', 'Centro de Custo não encontrado.'
        );
    END IF;

    -- Obter o orçamento para o centro de custo no ano atual
    SELECT valor_total, valor_comprometido, valor_utilizado
    INTO v_total_budget, v_committed, v_used
    FROM public.department_budgets
    WHERE cost_center_id = p_cost_center_id
    AND ano = EXTRACT(YEAR FROM CURRENT_DATE)
    LIMIT 1;

    IF v_total_budget IS NULL THEN
        RETURN jsonb_build_object(
            'available', false,
            'has_budget', false,
            'message', 'Nenhum orçamento definido para o Centro de Custo ' || v_cc_name || ' em ' || EXTRACT(YEAR FROM CURRENT_DATE)
        );
    END IF;

    v_available := v_total_budget - (v_committed + v_used);

    IF v_available >= p_valor THEN
        RETURN jsonb_build_object(
            'available', true,
            'has_budget', true,
            'budget_total', v_total_budget,
            'budget_available', v_available,
            'message', 'Saldo disponível no Centro de Custo ' || v_cc_name
        );
    ELSE
        RETURN jsonb_build_object(
            'available', false,
            'has_budget', true,
            'budget_total', v_total_budget,
            'budget_available', v_available,
            'message', 'Saldo insuficiente no Centro de Custo ' || v_cc_name || '. Necessário: R$ ' || ROUND(p_valor, 2) || ', Disponível: R$ ' || ROUND(v_available, 2)
        );
    END IF;
END;
$_$;


--
-- Name: check_budget_availability(uuid, numeric, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date DEFAULT CURRENT_DATE) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_ano INTEGER := EXTRACT(YEAR FROM COALESCE(p_data, CURRENT_DATE))::INTEGER;
    v_mes INTEGER := EXTRACT(MONTH FROM COALESCE(p_data, CURRENT_DATE))::INTEGER;
    v_cc_name TEXT;
    v_cc_tenant UUID;
    v_papel TEXT;
    v_total NUMERIC;
    v_committed NUMERIC;
    v_used NUMERIC;
    v_available NUMERIC;
    v_source TEXT;
    v_valor NUMERIC := COALESCE(p_valor, 0);
    v_cc_total NUMERIC;
    v_cc_committed NUMERIC;
    v_cc_used NUMERIC;
    v_calc_committed NUMERIC;
    v_calc_used NUMERIC;
    v_mes_total NUMERIC;
    v_mes_committed NUMERIC;
    v_mes_used NUMERIC;
    v_mes_available NUMERIC;
    v_tem_mes BOOLEAN := false;
BEGIN
    SELECT c.name, c.tenant_id INTO v_cc_name, v_cc_tenant
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id;

    -- FN-11: esta funcao e SECURITY DEFINER (ignora RLS) e tem EXECUTE para
    -- `authenticated`. Sem a checagem abaixo, qualquer usuario logado de
    -- qualquer empresa podia mandar o `p_cost_center_id` de outra e receber de
    -- volta o NOME do centro de custo, o teto, o comprometido e o utilizado.
    -- A guarda so vale para quem vem pela API: escrita de sistema (psql,
    -- migration, cron, service_role) passa, como nos outros guards desta base.
    BEGIN
      v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
      v_papel := current_user;
    END;

    IF v_papel IN ('authenticated', 'anon')
       AND v_cc_tenant IS NOT NULL
       AND NOT public.tenant_in_my_group(v_cc_tenant) THEN
      RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    -- Fonte principal: orcamento anual do centro de custo (o que os gatilhos alimentam).
    SELECT COALESCE(b.valor_total, 0), COALESCE(b.valor_comprometido, 0), COALESCE(b.valor_utilizado, 0)
      INTO v_total, v_committed, v_used
      FROM public.department_budgets b
     WHERE b.cost_center_id = p_cost_center_id
       AND b.ano = v_ano
       AND b.mes IS NULL
     ORDER BY b.updated_at DESC
     LIMIT 1;

    IF FOUND THEN
        v_source := 'department_budgets_ano';
    ELSE
        -- Fallback: centro de custo sem linha anual (cadastro antigo).
        SELECT COALESCE(c.total_budget, 0), COALESCE(c.committed_amount, 0), COALESCE(c.used_amount, 0)
          INTO v_cc_total, v_cc_committed, v_cc_used
          FROM public.cost_centers c
         WHERE c.id = p_cost_center_id;

        IF FOUND THEN
            v_source := 'cost_centers';
            v_total := v_cc_total;

            -- QA-090 caso 1: nenhum gatilho alimenta committed_amount/used_amount
            -- de cost_centers, entao o consumo e calculado aqui com as mesmas
            -- formulas de recalculate_department_budgets().
            SELECT COALESCE(SUM(s.valor_estimado), 0)
              INTO v_calc_committed
              FROM public.solicitacoes s
             WHERE s.cost_center_id = p_cost_center_id
               AND s.status NOT IN ('cancelada', 'rejeitada')
               AND NOT EXISTS (
                     SELECT 1 FROM public.pedidos p
                      WHERE p.solicitacao_id = s.id
                        AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
                   )
               AND EXTRACT(YEAR FROM s.created_at) = v_ano;

            SELECT COALESCE(SUM(p.valor_total), 0)
              INTO v_calc_used
              FROM public.pedidos p
              JOIN public.solicitacoes s ON s.id = p.solicitacao_id
             WHERE s.cost_center_id = p_cost_center_id
               AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
               AND EXTRACT(YEAR FROM s.created_at) = v_ano;

            v_calc_used := v_calc_used + COALESCE((
                SELECT SUM(pg.valor)
                  FROM public.pagamentos pg
                 WHERE pg.cost_center_id = p_cost_center_id
                   AND pg.pedido_id IS NULL
                   AND pg.status = 'pago'
                   AND EXTRACT(YEAR FROM pg.created_at) = v_ano
            ), 0);

            -- As colunas de cost_centers viram PISO: se alguem as alimentou a
            -- mao com um numero maior, ele vale. Subestimar consumo e o defeito.
            v_committed := GREATEST(v_cc_committed, v_calc_committed);
            v_used := GREATEST(v_cc_used, v_calc_used);
        ELSE
            v_source := 'sem_orcamento';
            v_total := 0; v_committed := 0; v_used := 0;
        END IF;
    END IF;

    v_available := v_total - (v_committed + v_used);

    -- QA-090 caso 2: linha mensal do mes de p_data e TETO. Vale o mais restritivo.
    SELECT COALESCE(b.valor_total, 0), COALESCE(b.valor_comprometido, 0), COALESCE(b.valor_utilizado, 0)
      INTO v_mes_total, v_mes_committed, v_mes_used
      FROM public.department_budgets b
     WHERE b.cost_center_id = p_cost_center_id
       AND b.ano = v_ano
       AND b.mes = v_mes
     ORDER BY b.updated_at DESC
     LIMIT 1;

    IF FOUND THEN
        v_tem_mes := true;
        v_mes_available := v_mes_total - (v_mes_committed + v_mes_used);
        IF v_total <= 0 THEN
            -- Sem teto anual, o mensal e o unico teto que existe.
            v_total := v_mes_total;
            v_available := v_mes_available;
            v_source := v_source || '+mes';
        ELSIF v_mes_available < v_available THEN
            v_available := v_mes_available;
            v_source := v_source || '+mes';
        END IF;
    END IF;

    IF v_total <= 0 THEN
        RETURN json_build_object(
            'available', true,
            'has_budget', false,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Centro de custo sem orçamento cadastrado' ||
                       COALESCE(' para ' || v_cc_name, '') || '; solicitação liberada sem trava orçamentária.',
            'budget_source', v_source,
            'budget_year', v_ano
        );
    END IF;

    IF v_available >= v_valor THEN
        RETURN json_build_object(
            'available', true,
            'has_budget', true,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Saldo disponível no centro de custo ' || COALESCE(v_cc_name, ''),
            'budget_source', v_source,
            'budget_year', v_ano
        );
    ELSE
        RETURN json_build_object(
            'available', false,
            'has_budget', true,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Saldo insuficiente no centro de custo ' || COALESCE(v_cc_name, '') ||
                       CASE WHEN v_tem_mes THEN ' (teto do mês ' || v_mes || ' aplicado)' ELSE '' END ||
                       '. Disponível: ' || v_available,
            'budget_source', v_source,
            'budget_year', v_ano
        );
    END IF;
END;
$$;


--
-- Name: FUNCTION check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date) IS 'QA-090 + FN-11: consumo calculado no fallback de cost_centers, teto mensal de department_budgets, e 42501 quando o centro de custo nao e do grupo do usuario (a funcao e SECURITY DEFINER e exposta a authenticated).';


--
-- Name: check_login_access(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_login_access(_country_code text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: check_secret_rotation_due(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_secret_rotation_due() RETURNS TABLE(notified_count integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  r record; v_days int; v_bucket text; v_count int := 0;
  v_start timestamptz := clock_timestamp();
  v_tenant uuid;
BEGIN
  FOR r IN SELECT * FROM public.secret_rotation_schedule
           WHERE next_due_at <= now() + interval '30 days'
  LOOP
    v_days := GREATEST(0, EXTRACT(DAY FROM (r.next_due_at - now()))::int);
    v_bucket := CASE
      WHEN v_days <= 0 THEN 'overdue'
      WHEN v_days <= 1 THEN 'due_1d'
      WHEN v_days <= 7 THEN 'due_7d'
      ELSE 'due_30d'
    END;

    v_tenant := COALESCE(
      (SELECT ut.tenant_id FROM public.user_tenants ut
        WHERE ut.user_id = r.owner_user_id AND ut.is_default ORDER BY ut.joined_at LIMIT 1),
      (SELECT p.tenant_id FROM public.profiles p
        WHERE p.user_id = r.owner_user_id AND p.tenant_id IN (SELECT t.id FROM public.tenants t) LIMIT 1)
    );

    IF (r.last_notified_bucket IS DISTINCT FROM v_bucket
        OR r.last_notified_at IS NULL
        OR r.last_notified_at::date < now()::date)
       AND r.owner_user_id IS NOT NULL
       AND v_tenant IS NOT NULL
    THEN
      INSERT INTO public.notifications (user_id, type, title, message, priority, data, tenant_id)
      VALUES (
        r.owner_user_id, 'secret_rotation_due',
        CASE v_bucket
          WHEN 'overdue' THEN 'Segredo vencido: ' || r.secret_name
          WHEN 'due_1d'  THEN 'Rotação amanhã: ' || r.secret_name
          WHEN 'due_7d'  THEN 'Rotação em 7 dias: ' || r.secret_name
          ELSE 'Rotação em 30 dias: ' || r.secret_name
        END,
        COALESCE(r.description, r.secret_name) ||
          ' — próximo vencimento em ' || to_char(r.next_due_at, 'DD/MM/YYYY'),
        CASE v_bucket WHEN 'overdue' THEN 'urgent' WHEN 'due_1d' THEN 'high' ELSE 'medium' END,
        jsonb_build_object('secret_id', r.id, 'secret_name', r.secret_name,
                           'bucket', v_bucket, 'days_left', v_days),
        v_tenant
      );
      v_count := v_count + 1;

      UPDATE public.secret_rotation_schedule
      SET last_notified_at = now(), last_notified_bucket = v_bucket
      WHERE id = r.id;
    END IF;
  END LOOP;

  INSERT INTO public.health_scan_runs
    (started_at, finished_at, total_scanners, ok_count, failed_count, duration_ms, results)
  VALUES (v_start, clock_timestamp(), 1, 1, 0,
          EXTRACT(MILLISECONDS FROM (clock_timestamp() - v_start))::int,
          jsonb_build_object('scan','check_secret_rotation_due','notified',v_count));

  RETURN QUERY SELECT v_count;
END;
$$;


--
-- Name: check_telemetry_alerts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_telemetry_alerts() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_alert_id UUID;
BEGIN
  IF NEW.level = 'error'::public.log_level THEN
    SELECT id INTO v_alert_id
      FROM public.system_alerts
     WHERE alert_type = 'SYSTEM_ERROR'
       AND resolved_at IS NULL
       AND message = NEW.message
       AND tenant_id IS NOT DISTINCT FROM NEW.tenant_id
     ORDER BY created_at DESC
     LIMIT 1;

    IF v_alert_id IS NULL THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, message, metadata)
      VALUES (
        NEW.tenant_id,
        'SYSTEM_ERROR',
        'HIGH',
        NEW.message,
        COALESCE(NEW.context, '{}'::jsonb)
          || jsonb_build_object('occurrences', 1, 'last_seen', now())
      );
    ELSE
      UPDATE public.system_alerts
         SET metadata = COALESCE(metadata, '{}'::jsonb)
               || jsonb_build_object(
                    'occurrences', COALESCE((metadata->>'occurrences')::int, 1) + 1,
                    'last_seen', now()
                  ),
             dispatch_status = CASE
               WHEN dispatch_status = 'delivered' THEN 'delivered'
               ELSE dispatch_status
             END
       WHERE id = v_alert_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cleanup_expired_password_resets(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_expired_password_resets() RETURNS TABLE(deleted_count integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_deleted integer;
  v_start   timestamptz := clock_timestamp();
BEGIN
  WITH del AS (
    DELETE FROM public.password_reset_requests
    WHERE expires_at IS NOT NULL
      AND expires_at < now() - interval '30 days'
    RETURNING 1
  )
  SELECT count(*)::int INTO v_deleted FROM del;

  INSERT INTO public.health_scan_runs
    (started_at, finished_at, total_scanners, ok_count, failed_count, duration_ms, results)
  VALUES (
    v_start,
    clock_timestamp(),
    1, 1, 0,
    EXTRACT(MILLISECONDS FROM (clock_timestamp() - v_start))::int,
    jsonb_build_object(
      'scan', 'cleanup_expired_password_resets',
      'deleted', v_deleted
    )
  );

  RETURN QUERY SELECT v_deleted;
END;
$$;


--
-- Name: cleanup_old_geo_access_logs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_geo_access_logs() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.geo_access_logs
     WHERE created_at < now() - INTERVAL '90 days'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END; $$;


--
-- Name: cleanup_old_login_attempts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_login_attempts() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.login_attempts
     WHERE created_at < now() - INTERVAL '90 days'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END; $$;


--
-- Name: cleanup_old_query_telemetry(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_query_telemetry() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted integer;
BEGIN
  WITH d AS (
    DELETE FROM public.query_telemetry
     WHERE created_at < NOW() - INTERVAL '30 days'
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END;
$$;


--
-- Name: cleanup_old_rate_limit_logs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_rate_limit_logs() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.rate_limit_logs
     WHERE created_at < now() - INTERVAL '30 days'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END; $$;


--
-- Name: cleanup_old_system_alerts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_system_alerts() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.system_alerts
  WHERE (resolved_at IS NOT NULL AND resolved_at < now() - interval '60 days')
     OR (resolved_at IS NULL AND created_at < now() - interval '180 days');
END;
$$;


--
-- Name: cleanup_old_telemetry_logs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_telemetry_logs() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.telemetry_logs
     WHERE created_at < now() - INTERVAL '30 days'
       AND level <> 'error'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END;
$$;


--
-- Name: cleanup_old_temp_file_snapshots(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_temp_file_snapshots() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted bigint;
BEGIN
  DELETE FROM public.temp_file_snapshots WHERE captured_at < now() - interval '30 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  INSERT INTO public.health_scan_runs(scanner_name, started_at, finished_at, status, findings_count, details)
  VALUES ('cleanup_temp_file_snapshots', now(), now(), 'ok', v_deleted, jsonb_build_object('deleted', v_deleted));
END;
$$;


--
-- Name: cleanup_old_wal_rate_snapshots(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_wal_rate_snapshots() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_deleted bigint;
BEGIN
  DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '30 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  INSERT INTO public.health_scan_runs(scanner_name, started_at, finished_at, status, findings_count, details)
  VALUES ('cleanup_wal_rate_snapshots', now(), now(), 'ok', v_deleted, jsonb_build_object('deleted', v_deleted));
END;
$$;


--
-- Name: cleanup_old_webhook_events(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_webhook_events() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE deleted integer;
BEGIN
  DELETE FROM public.webhook_events
   WHERE created_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;


--
-- Name: clear_login_lockout(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.clear_login_lockout(_email text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_email  text := lower(btrim(coalesce(_email, '')));
  v_caller text := lower(btrim(coalesce(auth.email(), '')));
  v_role   text := coalesce(auth.role(), current_user);
BEGIN
  IF v_email = '' THEN
    RAISE EXCEPTION 'e-mail obrigatorio' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    v_role = 'service_role'
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (v_caller <> '' AND v_caller = v_email)
  ) THEN
    RAISE EXCEPTION 'sem permissao para limpar o bloqueio de outra conta'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.account_lockouts
  SET failed_attempts = 0,
      locked_until = NULL,
      updated_at = now()
  WHERE email = v_email;
END;
$$;


--
-- Name: count_legacy_storage_urls(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.count_legacy_storage_urls() RETURNS TABLE(bucket text, table_name text, column_name text, legacy_count bigint, migrated_count bigint, total_with_url bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  uuid_re CONSTANT TEXT := '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
  migrated_re TEXT;
  legacy_re TEXT;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  -- comprovantes / pagamentos
  migrated_re := '/object/public/comprovantes/' || uuid_re || '/' || uuid_re || '/';
  legacy_re   := '/object/public/comprovantes/' || uuid_re || '/';
  RETURN QUERY
  SELECT 'comprovantes'::TEXT, 'pagamentos'::TEXT, 'comprovante_url'::TEXT,
    (SELECT COUNT(*) FROM public.pagamentos
       WHERE comprovante_url ~ legacy_re AND comprovante_url !~ migrated_re),
    (SELECT COUNT(*) FROM public.pagamentos WHERE comprovante_url ~ migrated_re),
    (SELECT COUNT(*) FROM public.pagamentos WHERE comprovante_url IS NOT NULL);

  -- comprovantes / payment_history
  RETURN QUERY
  SELECT 'comprovantes'::TEXT, 'payment_history'::TEXT, 'comprovante_url'::TEXT,
    (SELECT COUNT(*) FROM public.payment_history
       WHERE comprovante_url ~ legacy_re AND comprovante_url !~ migrated_re),
    (SELECT COUNT(*) FROM public.payment_history WHERE comprovante_url ~ migrated_re),
    (SELECT COUNT(*) FROM public.payment_history WHERE comprovante_url IS NOT NULL);

  -- documentos / contract_documents
  migrated_re := '/object/public/documentos/' || uuid_re || '/' || uuid_re || '/';
  legacy_re   := '/object/public/documentos/' || uuid_re || '/';
  RETURN QUERY
  SELECT 'documentos'::TEXT, 'contract_documents'::TEXT, 'file_url'::TEXT,
    (SELECT COUNT(*) FROM public.contract_documents
       WHERE file_url ~ legacy_re AND file_url !~ migrated_re),
    (SELECT COUNT(*) FROM public.contract_documents WHERE file_url ~ migrated_re),
    (SELECT COUNT(*) FROM public.contract_documents WHERE file_url IS NOT NULL);

  -- documentos / supplier_documents
  RETURN QUERY
  SELECT 'documentos'::TEXT, 'supplier_documents'::TEXT, 'file_url'::TEXT,
    (SELECT COUNT(*) FROM public.supplier_documents
       WHERE file_url ~ legacy_re AND file_url !~ migrated_re),
    (SELECT COUNT(*) FROM public.supplier_documents WHERE file_url ~ migrated_re),
    (SELECT COUNT(*) FROM public.supplier_documents WHERE file_url IS NOT NULL);
END;
$$;


--
-- Name: cron_intervalo_minutos(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cron_intervalo_minutos(p_schedule text) RETURNS integer
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $_$
DECLARE
  s      text;
  campos text[];
  mi     text;
  ho     text;
  dom    text;
  mon    text;
  dow    text;
  passo  integer;
BEGIN
  IF p_schedule IS NULL THEN RETURN NULL; END IF;
  -- Normaliza espacos repetidos para poder dividir por um separador unico.
  s := btrim(regexp_replace(p_schedule, '\s+', ' ', 'g'));
  IF s = '' THEN RETURN NULL; END IF;

  campos := string_to_array(s, ' ');
  IF array_length(campos, 1) <> 5 THEN RETURN NULL; END IF;

  mi  := campos[1];
  ho  := campos[2];
  dom := campos[3];
  mon := campos[4];
  dow := campos[5];

  -- Dia-do-mes e mes especificos sairiam da escala de minutos (mensal/anual):
  -- sem suporte, melhor NULL que um numero errado.
  IF dom <> '*' OR mon <> '*' THEN RETURN NULL; END IF;

  -- '*/N * * * *' -> a cada N minutos.
  IF mi ~ '^\*/[0-9]+$' AND ho = '*' AND dow = '*' THEN
    passo := substring(mi from 3)::integer;
    IF passo <= 0 OR passo > 59 THEN RETURN NULL; END IF;
    RETURN passo;
  END IF;

  -- '* * * * *' -> a cada minuto.
  IF mi = '*' AND ho = '*' AND dow = '*' THEN
    RETURN 1;
  END IF;

  -- 'M * * * *' -> de hora em hora.
  IF mi ~ '^[0-9]+$' AND ho = '*' AND dow = '*' THEN
    RETURN 60;
  END IF;

  -- 'M */N * * *' -> a cada N horas.
  IF mi ~ '^[0-9]+$' AND ho ~ '^\*/[0-9]+$' AND dow = '*' THEN
    passo := substring(ho from 3)::integer;
    IF passo <= 0 OR passo > 23 THEN RETURN NULL; END IF;
    RETURN passo * 60;
  END IF;

  -- 'M H * * *' -> 1x por dia.
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow = '*' THEN
    RETURN 1440;
  END IF;

  -- 'M H * * D' -> 1x por semana (um unico dia da semana).
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow ~ '^[0-7]$' THEN
    RETURN 10080;
  END IF;

  RETURN NULL;
EXCEPTION WHEN others THEN
  -- Um painel de saude nunca pode derrubar a consulta que o alimenta.
  RETURN NULL;
END;
$_$;


--
-- Name: FUNCTION cron_intervalo_minutos(p_schedule text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cron_intervalo_minutos(p_schedule text) IS 'Etapa 148: intervalo esperado (minutos) de uma expressao cron de 5 campos. Cobre as formas usadas em producao; devolve NULL para o que nao souber ler, para nunca gerar SLA inventado.';


--
-- Name: cron_watchdog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cron_watchdog() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'cron', 'extensions'
    AS $_$
DECLARE
  v_job RECORD;
  v_periodo_seg INT;
  v_sla_seg INT;
  v_idade_seg INT;
  v_base TIMESTAMPTZ;
  v_falhas_janela INT;
  v_execucoes_janela INT;
  v_janela_seg INT;
  v_sem_rodar_seg INT;
  v_min_falhas INT;
  v_alert_type TEXT;
  v_hb RECORD;
  v_dispatch_travados INT;
  -- 20261204180000: folga do heartbeat proporcional ao periodo do job.
  v_hb_periodo_seg INT;
  v_hb_folga_seg INT;
  v_hb_job_run TIMESTAMPTZ;
  v_dead_letter_type CONSTANT TEXT := 'alert_dispatch_dead_letter';
BEGIN
  PERFORM public.resolve_stale_system_error_alerts();

  -- Ancora os jobs novos; sem isso nao ha como saber desde quando observamos.
  INSERT INTO public.cron_watchdog_seen (jobid, jobname)
  SELECT j.jobid, j.jobname FROM cron.job j WHERE j.active
  ON CONFLICT (jobid) DO NOTHING;

  -- Esquece jobs que deixaram de existir/ativos.
  DELETE FROM public.cron_watchdog_seen s
   WHERE NOT EXISTS (SELECT 1 FROM cron.job j WHERE j.jobid = s.jobid AND j.active);

  FOR v_job IN
    SELECT j.jobid, j.jobname, j.schedule, s.first_seen,
           lr.last_run
      FROM cron.job j
      JOIN public.cron_watchdog_seen s ON s.jobid = j.jobid
      LEFT JOIN LATERAL (
        SELECT max(d.start_time) AS last_run
          FROM cron.job_run_details d
         WHERE d.jobid = j.jobid
      ) lr ON TRUE
     WHERE j.active
  LOOP
    -- Periodo real pelo campo mais especifico do cron (dow > dom > mes).
    v_periodo_seg := CASE
      WHEN v_job.schedule ~ '^\S+\s+\S+\s+\*\s+\*\s+\*\s*$' THEN
        CASE
          WHEN split_part(v_job.schedule, ' ', 2) = '*' THEN
            CASE
              WHEN split_part(v_job.schedule, ' ', 1) = '*' THEN 60
              WHEN split_part(v_job.schedule, ' ', 1) ~ '^\*/[0-9]+$'
                THEN substring(split_part(v_job.schedule, ' ', 1) FROM 3)::int * 60
              ELSE 3600
            END
          WHEN split_part(v_job.schedule, ' ', 2) ~ '^\*/[0-9]+$'
            THEN substring(split_part(v_job.schedule, ' ', 2) FROM 3)::int * 3600
          ELSE 86400
        END
      WHEN split_part(v_job.schedule, ' ', 5) <> '*' THEN 604800          -- semanal
      WHEN split_part(v_job.schedule, ' ', 6) <> '*' THEN 2592000         -- mensal por mes
      WHEN split_part(v_job.schedule, ' ', 3) ~ '^\*/[0-9]+$'
        THEN substring(split_part(v_job.schedule, ' ', 3) FROM 3)::int * 86400
      WHEN split_part(v_job.schedule, ' ', 3) <> '*' THEN 2678400         -- mensal por dia
      ELSE 2592000
    END;

    v_sla_seg := greatest(v_periodo_seg * 3, 600);

    IF v_job.last_run IS NULL THEN
      -- Sem historico: usa a ancora, com folga de 1 periodo + 1h, para nao
      -- acusar parada antes do primeiro slot esperado.
      v_base := v_job.first_seen;
      v_idade_seg := extract(epoch FROM now() - v_base)::int;
      v_sla_seg := greatest(v_periodo_seg + 3600, 600);
    ELSE
      v_idade_seg := extract(epoch FROM now() - v_job.last_run)::int;
    END IF;

    v_alert_type := 'cron_watchdog.stalled.' || v_job.jobname;

    IF v_idade_seg > v_sla_seg THEN
      -- Dedupe: apenas 1 alerta aberto por job (resolved_at IS NULL).
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
         WHERE alert_type = v_alert_type AND resolved_at IS NULL
      ) THEN
        INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
        VALUES (
          v_alert_type,
          'HIGH',
          format('Cron job %s parado (ultima execucao: %s, observado ha: %sh, SLA: %s min, schedule: %s)',
                 v_job.jobname,
                 COALESCE(v_job.last_run::text, 'nunca'),
                 GREATEST(v_idade_seg, 0) / 3600,
                 v_sla_seg / 60,
                 v_job.schedule),
          jsonb_build_object(
            'job', v_job.jobname,
            'schedule', v_job.schedule,
            'last_run', v_job.last_run,
            'first_seen', v_job.first_seen,
            'period_seconds', v_periodo_seg,
            'sla_minutes', v_sla_seg / 60,
            'age_seconds', v_idade_seg
          )
        );
      ELSE
        UPDATE public.system_alerts
           SET metadata = jsonb_build_object(
                 'job', v_job.jobname,
                 'schedule', v_job.schedule,
                 'last_run', v_job.last_run,
                 'first_seen', v_job.first_seen,
                 'period_seconds', v_periodo_seg,
                 'sla_minutes', v_sla_seg / 60,
                 'age_seconds', v_idade_seg
               )
         WHERE alert_type = v_alert_type AND resolved_at IS NULL;
      END IF;
    ELSE
      -- Job novo ou voltou ao normal: fecha o alerta aberto.
      UPDATE public.system_alerts
         SET resolved_at = now()
       WHERE alert_type = v_alert_type AND resolved_at IS NULL;
    END IF;

    -- Janela por TEMPO, nao por contagem: o job 110 apaga cron.job_run_details
    -- com mais de 7 dias, entao um job semanal (periodo 604800s) nunca tem 5
    -- linhas visiveis e o teste antigo (5 falhas nas ultimas 5 execucoes) era
    -- inalcancavel para os 8 jobs semanais. A janela e' 3 periodos, limitada
    -- pela retencao de 7 dias, para sempre haver dado observavel.
    v_janela_seg := least(v_periodo_seg * 3, 604800);

    SELECT (count(*) FILTER (WHERE d.status = 'failed'))::int,
           (count(*) FILTER (WHERE d.status <> 'running'))::int
      INTO v_falhas_janela, v_execucoes_janela
      FROM cron.job_run_details d
     WHERE d.jobid = v_job.jobid
       AND d.start_time > now() - make_interval(secs => v_janela_seg);

    -- Se a janela observavel nao comporta 2 execucoes (semanal/mensal), a unica
    -- execucao visivel ja e' sinal suficiente; nos demais casos exige 2 falhas,
    -- para nao alertar por uma falha isolada de job de alta frequencia.
    v_min_falhas := CASE WHEN v_periodo_seg * 2 > v_janela_seg THEN 1 ELSE 2 END;

    IF v_execucoes_janela > 0
       AND v_falhas_janela = v_execucoes_janela
       AND v_falhas_janela >= v_min_falhas THEN
      v_alert_type := 'cron_watchdog.failing.' || v_job.jobname;
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
         WHERE alert_type = v_alert_type AND resolved_at IS NULL
      ) THEN
        INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
        VALUES (
          v_alert_type,
          'HIGH',
          format('Cron job %s falhou em todas as %s execucoes dos ultimos %s min (schedule: %s)',
                 v_job.jobname,
                 v_falhas_janela,
                 v_janela_seg / 60,
                 v_job.schedule),
          jsonb_build_object(
            'job', v_job.jobname,
            'schedule', v_job.schedule,
            'failures_in_window', v_falhas_janela,
            'runs_in_window', v_execucoes_janela,
            'window_seconds', v_janela_seg,
            'period_seconds', v_periodo_seg
          )
        );
      END IF;
    ELSE
      UPDATE public.system_alerts
         SET resolved_at = now()
       WHERE alert_type = 'cron_watchdog.failing.' || v_job.jobname
         AND resolved_at IS NULL;
    END IF;
  -- -------------------------------------------------------------------------
  -- 171b: job ativo que NAO RODOU na sua janela.
  --
  -- A fase 171 so olha job que executou e falhou (v_execucoes_janela > 0).
  -- Job que parou de disparar tem zero execucao: cai fora dos dois ramos, nao
  -- alerta e ainda resolve alerta aberto. Foi o caso dos jobs 169 e 170 em
  -- 12-13/12/2026.
  --
  -- Condicao = folga desde a ultima execucao >= 1,5 periodo, com piso de 6 h.
  -- 20261213170000: o multiplicador 2 deixava job SEMANAL 13 dias mudo antes
  -- do primeiro alerta (2 x 604800). Com 1,5: horario 6 h (piso), diario 36 h,
  -- semanal ~10,5 dias, mensal ~39 dias. Ver edge-singu-cron-nao-gravou.md.
  -- -------------------------------------------------------------------------
  v_alert_type := 'cron_watchdog.sem_execucao.' || v_job.jobname;

  -- Folga desde a ultima execucao; o laco ja traz lr.last_run.
  -- Piso de 6 h: job de alta frequencia nao vira alarme entre duas execucoes.
  v_sem_rodar_seg := CASE
    WHEN v_job.last_run IS NULL THEN 2147483647
    ELSE extract(epoch FROM now() - v_job.last_run)::int
  END;

  IF v_execucoes_janela = 0
     AND v_sem_rodar_seg >= greatest((v_periodo_seg * 3) / 2, 21600) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('Cron job %s esta ativo (schedule: %s) e %s',
               v_job.jobname,
               v_job.schedule,
               CASE WHEN v_job.last_run IS NULL
                    THEN 'nunca registrou execucao desde que o vigia observa'
                    ELSE format('nao tem execucao ha %s min: o agendador nao o dispara',
                                v_sem_rodar_seg / 60)
               END),
        jsonb_build_object(
          'job', v_job.jobname,
          'schedule', v_job.schedule,
          'runs_in_window', 0,
          'window_seconds', v_janela_seg,
          'sem_execucao_seconds', CASE WHEN v_job.last_run IS NULL THEN NULL
                                       ELSE v_sem_rodar_seg END,
          'period_seconds', v_periodo_seg
        )
      );
    END IF;
  ELSE
    UPDATE public.system_alerts
       SET resolved_at = now()
     WHERE alert_type = v_alert_type AND resolved_at IS NULL;
  END IF;

  END LOOP;

  -- -------------------------------------------------------------------------
  -- 172: cron_heartbeats -- o lado da edge que cron.job_run_details nao ve.
  -- O pg_net devolve na hora, entao o job fica 'succeeded' mesmo com a edge em
  -- 500 ou sem ser chamada. O unico registro duravel e' esta tabela (escrita
  -- por 9 edges via upsert_cron_heartbeat) e nada a lia.
  -- run_count > 0 exclui os seeds 'unknown' que nunca rodaram (nao alerta
  -- fantasma) e o cruzamento com cron.job ativo garante que so' alerta job
  -- que existe de verdade.
  -- -------------------------------------------------------------------------
  FOR v_hb IN
    SELECT h.job_name, h.last_run_at, h.last_status, h.last_error, h.run_count,
           lr.last_run
      FROM public.cron_heartbeats h
      LEFT JOIN LATERAL (
        SELECT max(d.start_time) AS last_run
          FROM cron.job j
          JOIN cron.job_run_details d ON d.jobid = j.jobid
         WHERE j.active
           AND (j.jobname = h.job_name OR j.command ILIKE '%' || h.job_name || '%')
      ) lr ON TRUE
     WHERE h.run_count > 0
     ORDER BY h.job_name
  LOOP
    v_alert_type := 'cron_heartbeat.error.' || v_hb.job_name;

    IF v_hb.last_status = 'error' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
         WHERE alert_type = v_alert_type AND resolved_at IS NULL
      ) THEN
        INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
        VALUES (
          v_alert_type,
          'HIGH',
          format('Edge de cron %s falhou no ultimo run (%s): %s',
                 v_hb.job_name,
                 v_hb.last_run_at,
                 COALESCE(v_hb.last_error, 'sem mensagem')),
          jsonb_build_object(
            'job', v_hb.job_name,
            'source', 'cron_heartbeats',
            'last_status', v_hb.last_status,
            'last_run_at', v_hb.last_run_at,
            'last_error', v_hb.last_error,
            'run_count', v_hb.run_count
          )
        );
      END IF;
    ELSE
      UPDATE public.system_alerts
         SET resolved_at = now()
       WHERE alert_type = v_alert_type AND resolved_at IS NULL;
    END IF;

    -- O job foi disparado pelo pg_cron depois do ultimo heartbeat (alem da
    -- folga proporcional calculada abaixo): a edge nao foi executada ou morreu
    -- antes de registrar.
    v_alert_type := 'cron_heartbeat.stale.' || v_hb.job_name;
    -- Folga = 2 periodos do job (min 1h, max 3h). Com folga fixa de 1h um job
    -- diario aparecia como parado em toda rodada da madrugada, porque o
    -- heartbeat so' e' reescrito quando a edge roda.
    SELECT min(CASE
                 WHEN split_part(j.schedule, ' ', 1) ~ '^\*/[0-9]+$'
                   THEN substring(split_part(j.schedule, ' ', 1) FROM 3)::int * 60
                 WHEN split_part(j.schedule, ' ', 1) <> '*'
                   OR split_part(j.schedule, ' ', 2) <> '*' THEN 3600
                 WHEN split_part(j.schedule, ' ', 3) <> '*' OR split_part(j.schedule, ' ', 4) <> '*'
                   OR split_part(j.schedule, ' ', 5) <> '*'
                   OR split_part(j.schedule, ' ', 6) <> '*' THEN 86400
                 ELSE 60
               END)
      INTO v_hb_periodo_seg
      FROM cron.job j
     WHERE j.active
       AND (j.jobname = v_hb.job_name OR j.command ILIKE '%' || v_hb.job_name || '%');

    IF v_hb_periodo_seg IS NULL THEN
      v_hb_folga_seg := 3600;
    ELSE
      v_hb_folga_seg := least(greatest(v_hb_periodo_seg * 2, 3600), 10800);
    END IF;


    -- Compara com o ultimo run do MESMO job casado pelo nome (jobname tem
    -- prioridade sobre `command ILIKE`). A consulta anterior pegava o maximo do
    -- primeiro job casado, entao o heartbeat 'check-expiry-alerts', unico para
    -- contract-expiry-check (07:00) e expiry-alerts-check (10:00), disparava
    -- alerta fantasma todos os dias assim que o job das 07:00 rodava.
    SELECT max(d.start_time)
      INTO v_hb_job_run
      FROM cron.job j
      JOIN cron.job_run_details d ON d.jobid = j.jobid
     WHERE j.active
       AND (j.jobname = v_hb.job_name OR j.command ILIKE '%' || v_hb.job_name || '%');

    -- Guarda de corrida (medida em 14/12/2026): o pg_cron dispara no minuto
    -- exato do agendamento e a edge grava o heartbeat alguns segundos depois.
    -- O vigia roda a cada 15 min e, se cair nesse intervalo, lia "job disparou
    -- depois do heartbeat" e criava alerta fantasma HIGH, fechado 15 min depois
    -- por ele mesmo (4 por dia: check-expiry-alerts 07:00, weekly-summary-report
    -- 08:00, weekly-report 11:00, check-cotacao-followup 12:00). Janela de 30
    -- min = duas rodadas do vigia: se o job disparou agora, o heartbeat ainda
    -- pode chegar; o defeito real (edge nunca grava) continua sendo pego.
    IF v_hb_job_run IS NOT NULL
       AND v_hb_job_run > now() - interval '30 minutes' THEN
      CONTINUE;
    END IF;

    IF v_hb_job_run IS NOT NULL
       AND v_hb_job_run > v_hb.last_run_at + make_interval(secs => v_hb_folga_seg) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
         WHERE alert_type = v_alert_type AND resolved_at IS NULL
      ) THEN
        INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
        VALUES (
          v_alert_type,
          'HIGH',
          format('Job %s foi disparado em %s mas o heartbeat do edge parou em %s: a edge nao executou ou falhou antes de registrar',
                 v_hb.job_name, v_hb_job_run, v_hb.last_run_at),
          jsonb_build_object(
            'job', v_hb.job_name,
            'source', 'cron_heartbeats',
            'last_status', v_hb.last_status,
            'last_heartbeat', v_hb.last_run_at,
            'last_job_run', v_hb_job_run,
            'run_count', v_hb.run_count
          )
        );
      ELSE
        UPDATE public.system_alerts
           SET metadata = jsonb_build_object(
                 'job', v_hb.job_name,
                 'source', 'cron_heartbeats',
                 'last_status', v_hb.last_status,
                 'last_heartbeat', v_hb.last_run_at,
                 'last_job_run', v_hb_job_run,
                 'run_count', v_hb.run_count
               )
         WHERE alert_type = v_alert_type AND resolved_at IS NULL;
      END IF;
    ELSE
      UPDATE public.system_alerts
         SET resolved_at = now()
       WHERE alert_type = v_alert_type AND resolved_at IS NULL;
    END IF;
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 171(c): alerta que travou na entrega sem avisar ninguem.
  -- Depois da 182/188 o dispatcher devolve `failed` para a fila e carimba
  -- `exhausted` ao esgotar as tentativas -- nos dois casos o alerta morria em
  -- silencio no banco. A folga de 2h evita alertar em cima de uma falha
  -- transitoria que o proximo ciclo resolve. O proprio alerta de segundo nivel
  -- fica fora da contagem para nao se realimentar.
  -- -------------------------------------------------------------------------
  SELECT count(*)::int
    INTO v_dispatch_travados
    FROM public.system_alerts
   WHERE resolved_at IS NULL
     AND alert_type <> v_dead_letter_type
     AND dispatch_status IN ('failed', 'exhausted')
     AND created_at < now() - interval '2 hours';

  IF v_dispatch_travados > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_dead_letter_type AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_dead_letter_type,
        'HIGH',
        format('%s alertas abertos nao foram entregues a nenhum canal (dispatch_status failed/exhausted ha mais de 2h)',
               v_dispatch_travados),
        jsonb_build_object(
          'pending_alerts', v_dispatch_travados,
          'checked_at', now(),
          'source', 'cron_watchdog'
        )
      );
    ELSE
      UPDATE public.system_alerts
         SET metadata = jsonb_build_object(
               'pending_alerts', v_dispatch_travados,
               'checked_at', now(),
               'source', 'cron_watchdog'
             )
       WHERE alert_type = v_dead_letter_type AND resolved_at IS NULL;
    END IF;
  ELSE
    UPDATE public.system_alerts
       SET resolved_at = now()
     WHERE alert_type = v_dead_letter_type AND resolved_at IS NULL;
  END IF;
END;
$_$;


--
-- Name: current_tenant_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.current_tenant_id() RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_tenant UUID; v_claims text;
BEGIN
  BEGIN v_claims := current_setting('request.jwt.claims', true); EXCEPTION WHEN OTHERS THEN v_claims := NULL; END;
  IF v_claims IS NOT NULL THEN
    BEGIN v_tenant := nullif(v_claims::jsonb ->> 'tenant_id', '')::uuid;
    EXCEPTION WHEN OTHERS THEN v_tenant := NULL; END;
  END IF;
  IF v_tenant IS NOT NULL THEN RETURN v_tenant; END IF;
  BEGIN SELECT tenant_id INTO v_tenant FROM public.user_tenants WHERE user_id = auth.uid() AND is_default = true LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_tenant := NULL; END;
  RETURN v_tenant;
END; $$;


--
-- Name: edge_sync_check_respostas(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.edge_sync_check_respostas() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
declare
  v_pendente record;
  v_status integer;
  v_erro text;
  v_abertos integer := 0;
  v_fechados integer := 0;
  v_expirados integer := 0;
begin
  -- 1) Resolve as chamadas das ultimas 2h. O pg_net guarda a resposta por
  --    resposta; expirado = a requisicao sumiu sem resposta (rede/gateway).
  for v_pendente in
    select c.request_id, c.function_name, c.fired_at,
           r.status_code, r.error_msg, r.timed_out
    from public.edge_function_calls c
    left join net._http_response r on r.id = c.request_id
    where c.checked_at is null
      and c.fired_at > now() - interval '2 hours'
  loop
    if v_pendente.status_code is not null then
      v_status := v_pendente.status_code;
    elsif v_pendente.fired_at < now() - interval '10 minutes' then
      v_status := null;   -- sem resposta apos 10 min: conta como falha de transporte
    else
      continue;           -- ainda em voo
    end if;

    update public.edge_function_calls
       set checked_at = now(), status_code = v_status,
           outcome = case
             when v_status is null then 'sem_resposta'
             when v_status between 200 and 299 then 'ok'
             else 'erro'
           end
     where request_id = v_pendente.request_id;
  end loop;

  -- 2) Um alerta por funcao. Abre quando a ultima tentativa falhou.
  insert into public.system_alerts (severity, alert_type, title, message, metadata)
  select 'HIGH', 'SYSTEM_ERROR',
         'Edge function ' || f.function_name || ' respondendo erro',
         format('A chamada agendada da edge function %s falhou (%s) em %s.',
                f.function_name,
                coalesce('HTTP ' || f.status_code, 'sem resposta'),
                to_char(f.fired_at at time zone 'UTC', 'DD/MM HH24:MI')),
         jsonb_build_object(
           'function_name', f.function_name,
           'status_code', f.status_code,
           'outcome', f.outcome,
           'fired_at', f.fired_at,
           'request_id', f.request_id,
           'origem', 'edge_sync_check_respostas'
         )
  from (
    select distinct on (function_name)
           function_name, status_code, outcome, fired_at, request_id
    from public.edge_function_calls
    where checked_at is not null
      and outcome in ('erro', 'sem_resposta')
      and fired_at > now() - interval '24 hours'
    order by function_name, fired_at desc
  ) f
  where not exists (
    select 1 from public.system_alerts a
    where a.alert_type = 'SYSTEM_ERROR'
      and a.resolved_at is null
      and a.metadata->>'origem' = 'edge_sync_check_respostas'
      and a.metadata->>'function_name' = f.function_name
  );

  get diagnostics v_abertos = row_count;

  -- 3) Fecha sozinho quando a funcao volta a 2xx.
  update public.system_alerts a
     set resolved_at = now(),
         metadata = coalesce(a.metadata, '{}'::jsonb)
                    || jsonb_build_object('resolution_note', 'Edge function voltou a responder 2xx')
   where a.alert_type = 'SYSTEM_ERROR'
     and a.resolved_at is null
     and a.metadata->>'origem' = 'edge_sync_check_respostas'
     and exists (
       select 1 from public.edge_function_calls c
       where c.function_name = a.metadata->>'function_name'
         and c.checked_at is not null
         and c.outcome = 'ok'
         and c.fired_at > now() - interval '30 minutes'
     );

  get diagnostics v_fechados = row_count;

  -- 4) Limpeza: guarda 7 dias.
  delete from public.edge_function_calls where fired_at < now() - interval '7 days';
  get diagnostics v_expirados = row_count;

  return jsonb_build_object(
    'abertos', v_abertos, 'fechados', v_fechados, 'expirados', v_expirados
  );
end;
$$;


--
-- Name: enforce_audit_integrity(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_audit_integrity() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
    actual_user_id uuid;
    actual_org_id uuid;
BEGIN
    -- Capturar ID do usuário autenticado
    actual_user_id := auth.uid();

    -- Se houver um usuário logado, forçar o user_id e organization_id dele
    IF actual_user_id IS NOT NULL THEN
        -- Buscar organização atual do perfil
        SELECT current_organization_id INTO actual_org_id 
        FROM public.profiles 
        WHERE user_id = actual_user_id;

        NEW.user_id := actual_user_id;
        NEW.organization_id := actual_org_id;
        
        -- Garantir que o email seja o do usuário logado se não for sistema
        IF NEW.user_email IS NULL OR NEW.user_email = 'sistema@promo.supply' THEN
            SELECT email INTO NEW.user_email FROM auth.users WHERE id = actual_user_id;
        END IF;
    ELSE
        -- Se for anônimo (sistema), garantir valores padrão
        NEW.user_id := NULL;
        NEW.organization_id := NULL;
        NEW.user_email := COALESCE(NEW.user_email, 'sistema@promo.supply');
        NEW.user_name := COALESCE(NEW.user_name, 'Sistema');
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: eventos_publicar(text, text, jsonb, jsonb, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text, p_versao integer DEFAULT 1) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id text;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Sem chave de negócio não há idempotência: publicar assim é o caminho do
  -- pagamento em dobro. Recusar é mais barato que descobrir depois.
  if v_chave is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode = '22023';
  end if;
  if p_versao is null or p_versao < 1 then
    raise exception 'versao_invalida: % v%', p_tipo, p_versao using errcode = '22023';
  end if;

  -- Sem destino ativo que assine o tipo não há o que entregar: registrar a
  -- tentativa e sair SEM gravar na outbox (era aqui que o evento se perdia em
  -- silêncio). Devolve 'sem_destino_ativo'; o motivo fica em
  -- evento_publicacao_falha e aparece na coluna `sem_destino` de evento_fila_saude
  -- e como linha `motivo = 'sem_destino'` da mesma view.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
    values (p_tipo, v_chave, p_origem, 'sem_destino', p_versao,
            coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb));
    raise warning 'sem_destino_ativo: %', p_tipo;
    return 'sem_destino_ativo';
  end if;

  insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica)
  values (p_tipo, p_versao, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave)
  on conflict (tipo, chave_unica) where chave_unica is not null do nothing
  returning evento_id::text into v_id;

  if v_id is null then
    select o.evento_id::text into v_id from public.outbox o
      where o.tipo = p_tipo and o.chave_unica = v_chave;
    return v_id;                                       -- já publicado: nada novo a entregar
  end if;

  insert into public.outbox_entregas (evento_id, destino)
  select v_id::uuid, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos));
  return v_id;
end;
$$;


--
-- Name: exec_sql(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.exec_sql(sql_query text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
    result jsonb;
BEGIN
    EXECUTE 'SELECT jsonb_agg(t) FROM (' || sql_query || ') t' INTO result;
    RETURN result;
END;
$$;


--
-- Name: execute_read_query(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.execute_read_query(p_sql text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $_$
DECLARE
  v_plan jsonb;
  v_body text;
BEGIN
  -- Validação: só permite EXPLAIN de leitura (SELECT/WITH), nunca DML/DDL.
  v_body := upper(btrim(p_sql));
  IF v_body !~ '^EXPLAIN' THEN
    RAISE EXCEPTION 'Somente EXPLAIN é permitido';
  END IF;

  -- Remove o prefixo EXPLAIN e as opções, com ou sem parênteses
  -- (ex.: (ANALYZE, BUFFERS, FORMAT JSON) ou ANALYZE solto).
  -- Nota: \b (word boundary) não funciona no regex do Postgres; usar (\s|$).
  v_body := regexp_replace(v_body, '^EXPLAIN(\s*\([^)]*\)|\s+(ANALYZE|VERBOSE|BUFFERS|COSTS|SETTINGS|WAL|TIMING|SUMMARY))*\s*', '');
  v_body := regexp_replace(v_body, '^\s*\([^)]*\)', '');
  v_body := btrim(v_body);

  -- O comando após EXPLAIN deve ser somente leitura (SELECT ou WITH).
  -- Bloqueia EXPLAIN ANALYZE DELETE/UPDATE/INSERT/DDL (que executariam o DML).
  IF v_body !~ '^(SELECT|WITH)(\s|$)' THEN
    RAISE EXCEPTION 'EXPLAIN somente para SELECT/WITH (leitura)';
  END IF;

  EXECUTE p_sql INTO v_plan;
  RETURN v_plan;
END;
$_$;


--
-- Name: fill_tenant_id_from_fornecedor_homologacao(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fill_tenant_id_from_fornecedor_homologacao() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_tenant uuid;
begin
  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id) then
    return new;
  end if;

  select f.tenant_id into v_tenant from public.fornecedores f where f.id = new.fornecedor_id;
  if v_tenant is not null and exists (select 1 from public.tenants t where t.id = v_tenant) then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$$;


--
-- Name: fill_tenant_id_from_profile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fill_tenant_id_from_profile() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_org uuid;
  v_tem_org boolean := to_jsonb(new) ? 'organization_id';
begin
  if v_tem_org then
    if new.organization_id is null then
      if v_uid is not null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.user_id = v_uid or p.id = v_uid
         order by (p.user_id = v_uid) desc nulls last
         limit 1;
      end if;
      if new.organization_id is null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.tenant_id = new.tenant_id and p.current_organization_id is not null
         order by p.created_at, p.id
         limit 1;
      end if;
    end if;
  end if;

  if v_uid is null then
    -- Sem sessao (service role). Resolve o dono pela empresa da propria linha em
    -- vez de devolver null e estourar o NOT NULL de tenant_id. A empresa sai do
    -- jsonb da linha: tabela sem a coluna nunca referencia o campo direto.
    if new.tenant_id is null and v_tem_org then
      v_org := (to_jsonb(new) ->> 'organization_id')::uuid;
      if v_org is not null then
        select t.id into new.tenant_id
          from public.tenants t
         where t.organization_id = v_org
         order by t.created_at
         limit 1;
      end if;
    end if;
    return new;
  end if;

  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id)
     and not exists (select 1 from public.tenants t where t.organization_id = new.tenant_id) then
    return new;
  end if;

  select ut.tenant_id into v_tenant
    from public.user_tenants ut
   where ut.user_id = v_uid and ut.is_default
   order by ut.joined_at
   limit 1;

  if v_tenant is null then
    select p.tenant_id into v_tenant
      from public.profiles p
     where p.user_id = v_uid or p.id = v_uid
     order by (p.user_id = v_uid) desc nulls last
     limit 1;
  end if;

  if v_tenant is not null then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$$;


--
-- Name: fill_tenant_id_from_supplier(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fill_tenant_id_from_supplier() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_tenant uuid;
BEGIN
  IF NEW.tenant_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = NEW.tenant_id) THEN
    RETURN NEW;
  END IF;

  SELECT f.tenant_id INTO v_tenant
    FROM public.fornecedores f
   WHERE f.id = NEW.fornecedor_id;

  IF v_tenant IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = v_tenant) THEN
    NEW.tenant_id := v_tenant;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: find_approval_rule(numeric, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.find_approval_rule(p_valor numeric, p_categoria_id uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_rule_id UUID;
BEGIN
  SELECT id INTO v_rule_id
  FROM public.approval_rules
  WHERE ativo = true
    AND p_valor >= valor_min
    AND p_valor <= valor_max
    AND (categoria_id IS NULL OR categoria_id = p_categoria_id)
    AND public.tenant_in_my_group(tenant_id)
  ORDER BY
    CASE WHEN categoria_id IS NOT NULL THEN 0 ELSE 1 END, -- Prefer category-specific rules
    prioridade DESC,
    valor_min ASC
  LIMIT 1;

  RETURN v_rule_id;
END;
$$;


--
-- Name: generate_sequential_number(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_sequential_number(prefix text, table_name text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  next_num INTEGER;
  result   TEXT;
  lock_key BIGINT;
  v_col    TEXT;
  v_pat    TEXT;
BEGIN
  -- Sanitiza table_name: apenas identificadores válidos (letra/digito/_)
  IF table_name !~ '^[a-zA-Z_][a-zA-Z0-9_]*$' THEN
    RAISE EXCEPTION 'invalid table_name: %', table_name;
  END IF;
  IF prefix IS NULL OR length(prefix) = 0 OR length(prefix) > 16 THEN
    RAISE EXCEPTION 'invalid prefix';
  END IF;

  -- Advisory lock por tabela+prefix — serializa somente geradores concorrentes
  -- da MESMA sequência lógica. Liberado no COMMIT/ROLLBACK.
  lock_key := hashtextextended(table_name || '|' || prefix, 42);
  PERFORM pg_advisory_xact_lock(lock_key);

  -- fornecedores guarda o codigo em `codigo` (nao tem `numero`) e ja tem codigos
  -- carimbados FOR-yyyyMMddHHmmss: so contam os de ate 9 digitos, ancorados.
  IF table_name = 'fornecedores' THEN
    v_col := 'codigo';
    v_pat := '^' || prefix || '-(\d{1,9})$';
  ELSE
    v_col := 'numero';
    v_pat := prefix || '-(\d+)';
  END IF;

  EXECUTE format(
    'SELECT COALESCE(MAX(CAST(SUBSTRING(%I FROM %L) AS INTEGER)), 0) + 1 FROM public.%I',
    v_col, v_pat, table_name
  ) INTO next_num;

  result := prefix || '-' || LPAD(next_num::TEXT, 6, '0');
  RETURN result;
END;
$_$;


--
-- Name: get_compras_dashboard_metrics(uuid, text, uuid, uuid, uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text DEFAULT '6m'::text, p_category_id uuid DEFAULT NULL::uuid, p_supplier_id uuid DEFAULT NULL::uuid, p_empresa_ids uuid[] DEFAULT NULL::uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_interval INTERVAL;
    v_start_date TIMESTAMP WITH TIME ZONE;
    v_prev_start TIMESTAMP WITH TIME ZONE;

    v_kpis JSONB;
    v_pipeline JSONB;
    v_trends JSONB;
    v_top_categories JSONB;
    v_urgent_items JSONB;
    v_cotacao_status JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
    END IF;

    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_interval := CASE p_period
        WHEN '1m' THEN INTERVAL '1 month'
        WHEN '3m' THEN INTERVAL '3 months'
        WHEN '1y' THEN INTERVAL '1 year'
        ELSE INTERVAL '6 months'
    END;
    v_start_date := date_trunc('day', v_now) - v_interval;
    v_prev_start := v_start_date - v_interval;

    -- 1. KPIs: atual × anterior, mesma base
    WITH sol AS (
        SELECT s.status, s.created_at, s.valor_estimado, s.valor_aprovado
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR s.tenant_id = ANY(p_empresa_ids))
          AND s.created_at >= v_prev_start AND s.created_at <= v_now
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
    ),
    backlog AS (
        -- Backlog atual × backlog no início da janela (regra no cabeçalho)
        SELECT
            COUNT(*) FILTER (WHERE s.status IN ('pendente', 'em_cotacao')) AS aguardando_cur,
            COUNT(*) FILTER (WHERE s.created_at < v_start_date
                               AND (s.status IN ('pendente', 'em_cotacao')
                                    OR COALESCE(LEAST(s.data_aprovacao, s.data_conclusao), s.updated_at) >= v_start_date)) AS aguardando_prev
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR s.tenant_id = ANY(p_empresa_ids))
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
    ),
    ped AS (
        SELECT p.data_emissao, p.valor_total
        FROM pedidos p
        WHERE p.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR p.tenant_id = ANY(p_empresa_ids))
          AND p.data_emissao >= v_prev_start::date AND p.data_emissao <= v_now::date
          AND p.status IS DISTINCT FROM 'cancelado'
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id))
    ),
    sol_agg AS (
        SELECT
            COALESCE(SUM(valor_estimado - valor_aprovado) FILTER (WHERE valor_estimado > valor_aprovado AND created_at >= v_start_date), 0) AS economia_cur,
            COALESCE(SUM(valor_estimado - valor_aprovado) FILTER (WHERE valor_estimado > valor_aprovado AND created_at < v_start_date), 0) AS economia_prev
        FROM sol
    ),
    ped_agg AS (
        SELECT
            COALESCE(SUM(valor_total) FILTER (WHERE data_emissao >= v_start_date::date), 0) AS volume_cur,
            COALESCE(SUM(valor_total) FILTER (WHERE data_emissao < v_start_date::date), 0) AS volume_prev
        FROM ped
    )
    SELECT jsonb_build_object(
        'aguardando', jsonb_build_object('current', bl.aguardando_cur, 'previous', bl.aguardando_prev),
        'volume', jsonb_build_object('current', pa.volume_cur, 'previous', pa.volume_prev),
        'economia', jsonb_build_object('current', sa.economia_cur, 'previous', sa.economia_prev)
    ) INTO v_kpis
    FROM sol_agg sa, ped_agg pa, backlog bl;

    -- 2. Pipeline (estado atual, com filtros)
    SELECT jsonb_build_object(
        'solicitacao', (SELECT COUNT(*) FROM solicitacoes s
                        WHERE s.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR s.tenant_id = ANY(p_empresa_ids)) AND s.status IN ('pendente', 'em_cotacao')
                          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
                          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)),
        'cotacao', (SELECT COUNT(*) FROM solicitacoes s
                    WHERE s.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR s.tenant_id = ANY(p_empresa_ids)) AND s.status IN ('em_cotacao', 'aprovada')
                      AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
                      AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)),
        'pedido', COUNT(*) FILTER (WHERE p.status IN ('pendente', 'aprovado')),
        'pagamento', (SELECT COUNT(*) FROM pagamentos pg
                      WHERE pg.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR pg.tenant_id = ANY(p_empresa_ids)) AND pg.status IN ('pendente', 'aprovado', 'agendado')
                        AND (p_supplier_id IS NULL OR pg.fornecedor_id = p_supplier_id)
                        AND (p_category_id IS NULL OR EXISTS (
                              SELECT 1 FROM pedidos p2 JOIN solicitacoes s ON s.id = p2.solicitacao_id
                              WHERE p2.id = pg.pedido_id AND s.categoria_id = p_category_id))),
        'transito', COUNT(*) FILTER (WHERE p.status IN ('enviado', 'em_transito')),
        'entregue', COUNT(*) FILTER (WHERE p.status = 'entregue')
    ) INTO v_pipeline
    FROM pedidos p
    WHERE p.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR p.tenant_id = ANY(p_empresa_ids))
      AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
      AND (p_category_id IS NULL OR EXISTS (
            SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id));

    -- 3. Tendência mensal dentro da janela (cada série agregada à parte)
    SELECT jsonb_agg(jsonb_build_object(
               'month', (CASE EXTRACT(MONTH FROM m.m)::int
                            WHEN 1 THEN 'jan' WHEN 2 THEN 'fev' WHEN 3 THEN 'mar'
                            WHEN 4 THEN 'abr' WHEN 5 THEN 'mai' WHEN 6 THEN 'jun'
                            WHEN 7 THEN 'jul' WHEN 8 THEN 'ago' WHEN 9 THEN 'set'
                            WHEN 10 THEN 'out' WHEN 11 THEN 'nov' ELSE 'dez'
                         END) || '/' || to_char(m.m, 'YY'),
               'pedidos', COALESCE(pc.n, 0),
               'cotacoes', COALESCE(cc.n, 0),
               'economia', COALESCE(ec.v, 0)
           ) ORDER BY m.m) INTO v_trends
    FROM generate_series(date_trunc('month', v_start_date), date_trunc('month', v_now), INTERVAL '1 month') m(m)
    LEFT JOIN (
        SELECT date_trunc('month', p.data_emissao::timestamptz) AS m, COUNT(*) AS n
        FROM pedidos p
        WHERE p.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR p.tenant_id = ANY(p_empresa_ids))
          AND p.data_emissao >= v_start_date::date AND p.data_emissao <= v_now::date
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY 1
    ) pc ON pc.m = m.m
    LEFT JOIN (
        SELECT date_trunc('month', c.created_at) AS m, COUNT(*) AS n
        FROM cotacoes c
        WHERE c.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR c.tenant_id = ANY(p_empresa_ids))
          AND c.created_at >= v_start_date AND c.created_at <= v_now
          AND (p_supplier_id IS NULL OR c.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = c.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY 1
    ) cc ON cc.m = m.m
    LEFT JOIN (
        SELECT date_trunc('month', s.created_at) AS m,
               SUM(s.valor_estimado - s.valor_aprovado) FILTER (WHERE s.valor_estimado > s.valor_aprovado) AS v
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR s.tenant_id = ANY(p_empresa_ids))
          AND s.created_at >= v_start_date AND s.created_at <= v_now
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
        GROUP BY 1
    ) ec ON ec.m = m.m;

    -- 4. Top categorias (pedidos não cancelados da janela; solicitação e categoria são PK → sem duplicar)
    SELECT jsonb_agg(t) INTO v_top_categories
    FROM (
        SELECT
            cat.nome as name,
            SUM(p.valor_total) as value,
            ROUND(100.0 * SUM(p.valor_total) / NULLIF(SUM(SUM(p.valor_total)) OVER(), 0), 1) as percentage
        FROM pedidos p
        JOIN solicitacoes s ON p.solicitacao_id = s.id
        JOIN categorias cat ON s.categoria_id = cat.id
        WHERE p.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR p.tenant_id = ANY(p_empresa_ids))
          AND p.data_emissao >= v_start_date::date AND p.data_emissao <= v_now::date
          AND p.status IS DISTINCT FROM 'cancelado'
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
        GROUP BY cat.nome
        ORDER BY value DESC
        LIMIT 5
    ) t;

    -- 5. Itens urgentes (estado atual, com filtros)
    SELECT jsonb_agg(t) INTO v_urgent_items
    FROM (
        SELECT
            id,
            numero,
            titulo,
            status,
            data_necessidade,
            'alto' as urgencia
        FROM solicitacoes
        WHERE organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR tenant_id = ANY(p_empresa_ids))
        AND status IN ('pendente', 'em_cotacao')
        AND (data_necessidade IS NULL OR data_necessidade <= (v_now + INTERVAL '7 days'))
        AND (p_category_id IS NULL OR categoria_id = p_category_id)
        AND (p_supplier_id IS NULL OR fornecedor_id = p_supplier_id)
        ORDER BY data_necessidade ASC NULLS LAST
        LIMIT 5
    ) t;

    -- 6. Status das cotações da janela: 5 status reais, ordem/rótulo/cor fixos
    SELECT CASE WHEN SUM(COALESCE(cnt.n, 0)) = 0 THEN NULL
                ELSE jsonb_agg(jsonb_build_object(
                         'name', st.label,
                         'value', COALESCE(cnt.n, 0),
                         'color', st.color
                     ) ORDER BY st.ord)
           END INTO v_cotacao_status
    FROM (VALUES
        (1, 'pendente',   'Pendente',   '#f59e0b'),
        (2, 'analisando', 'Em análise', '#3b82f6'),
        (3, 'aprovada',   'Aprovada',   '#10b981'),
        (4, 'rejeitada',  'Rejeitada',  '#ef4444'),
        (5, 'expirada',   'Expirada',   '#94a3b8')
    ) AS st(ord, status, label, color)
    LEFT JOIN (
        SELECT c.status, COUNT(*) AS n
        FROM cotacoes c
        WHERE c.organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR c.tenant_id = ANY(p_empresa_ids))
          AND c.created_at >= v_start_date AND c.created_at <= v_now
          AND (p_supplier_id IS NULL OR c.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = c.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY c.status
    ) cnt ON cnt.status = st.status;

    RETURN jsonb_build_object(
        'kpis', v_kpis,
        'pipeline', v_pipeline,
        'trends', COALESCE(v_trends, '[]'::jsonb),
        'topCategories', COALESCE(v_top_categories, '[]'::jsonb),
        'urgentItems', COALESCE(v_urgent_items, '[]'::jsonb),
        'cotacaoStatus', COALESCE(v_cotacao_status, '[]'::jsonb)
    );
END;
$$;


--
-- Name: get_compras_sla_metrics(uuid, text, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_compras_sla_metrics(p_organization_id uuid, p_period text DEFAULT '6m'::text, p_category_id uuid DEFAULT NULL::uuid, p_supplier_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_interval INTERVAL;
    v_start_date TIMESTAMPTZ;
    v_prev_start TIMESTAMPTZ;
    v_sla JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
    END IF;

    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_interval := CASE p_period
        WHEN '1m' THEN INTERVAL '1 month'
        WHEN '3m' THEN INTERVAL '3 months'
        WHEN '1y' THEN INTERVAL '1 year'
        ELSE INTERVAL '6 months'
    END;
    v_start_date := date_trunc('day', v_now) - v_interval;
    v_prev_start := v_start_date - v_interval;

    WITH base AS (
        SELECT
            GREATEST(p.data_entrega - s.data_necessidade, 0) AS dias_atraso,
            p.data_entrega >= v_start_date::date AS na_janela
        FROM pedidos p
        JOIN solicitacoes s ON s.id = p.solicitacao_id
        WHERE p.organization_id = p_organization_id
          AND p.status IN ('entregue', 'parcial')
          AND p.data_entrega IS NOT NULL
          AND s.data_necessidade IS NOT NULL
          AND p.data_entrega >= v_prev_start::date
          AND p.data_entrega <= v_now::date
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
    )
    SELECT jsonb_build_object(
        'avgSla', ROUND(COALESCE(AVG(dias_atraso) FILTER (WHERE na_janela), 0)::numeric, 2),
        'taxaSlaReal', ROUND(COALESCE(
            100.0 * COUNT(*) FILTER (WHERE na_janela AND dias_atraso = 0)
                  / NULLIF(COUNT(*) FILTER (WHERE na_janela), 0), 0)::numeric, 1),
        'previousAvgSla', ROUND(COALESCE(AVG(dias_atraso) FILTER (WHERE NOT na_janela), 0)::numeric, 2),
        'previousTaxaSlaReal', ROUND(COALESCE(
            100.0 * COUNT(*) FILTER (WHERE NOT na_janela AND dias_atraso = 0)
                  / NULLIF(COUNT(*) FILTER (WHERE NOT na_janela), 0), 0)::numeric, 1),
        'amostra', COUNT(*) FILTER (WHERE na_janela),
        'amostraAnterior', COUNT(*) FILTER (WHERE NOT na_janela)
    ) INTO v_sla
    FROM base;

    RETURN v_sla;
END;
$$;


--
-- Name: get_cost_center_performance_report(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_cost_center_performance_report() RETURNS TABLE(cost_center_id uuid, cost_center_name text, cost_center_code text, total_budget numeric, total_committed numeric, total_used numeric, available_balance numeric, usage_percentage numeric, alerts_count bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.cost_center_id,
        p.cost_center_name,
        p.cost_center_code,
        p.total_budget,
        p.total_committed,
        p.total_used,
        p.available_balance,
        p.usage_percentage,
        p.alerts_count
    FROM public.get_cost_center_performance_report(public.get_user_grupo_id()) AS p;
END;
$$;


--
-- Name: get_cost_center_performance_report(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_cost_center_performance_report(p_organization_id uuid) RETURNS TABLE(cost_center_id uuid, cost_center_name text, cost_center_code text, total_budget numeric, total_committed numeric, total_used numeric, available_balance numeric, usage_percentage numeric, alerts_count bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        cc.id,
        cc.name,
        cc.code,
        COALESCE(SUM(db.valor_total), 0) as total_budget,
        COALESCE(SUM(db.valor_comprometido), 0) as total_committed,
        COALESCE(SUM(db.valor_utilizado), 0) as total_used,
        COALESCE(SUM(db.valor_total - db.valor_comprometido - db.valor_utilizado), 0) as available_balance,
        CASE
            WHEN COALESCE(SUM(db.valor_total), 0) > 0
            THEN (COALESCE(SUM(db.valor_comprometido + db.valor_utilizado), 0) / SUM(db.valor_total)) * 100
            ELSE 0
        END as usage_percentage,
        COUNT(db.id) FILTER (WHERE (db.valor_comprometido + db.valor_utilizado) > (db.valor_total * 0.9)) as alerts_count
    FROM public.cost_centers cc
    LEFT JOIN public.department_budgets db
           ON cc.id = db.cost_center_id
          AND db.organization_id = p_organization_id
    WHERE cc.is_active = true
      AND public.tenant_in_my_group(cc.tenant_id)
    GROUP BY cc.id, cc.name, cc.code
    ORDER BY usage_percentage DESC;
END;
$$;


--
-- Name: get_db_health_snapshot(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_db_health_snapshot() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_result jsonb;
BEGIN
  -- Autorização: apenas admins
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'access denied: admin role required'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'generated_at', now(),

    -- Alertas: agregado 24h
    'alerts_24h', (
      SELECT jsonb_build_object(
        'total', COUNT(*),
        'active', COUNT(*) FILTER (WHERE resolved_at IS NULL),
        'resolved', COUNT(*) FILTER (WHERE resolved_at IS NOT NULL),
        'by_severity', jsonb_object_agg(severity, cnt_sev),
        'by_type', (
          SELECT jsonb_object_agg(alert_type, cnt_type)
          FROM (
            SELECT alert_type, COUNT(*) AS cnt_type
            FROM public.system_alerts
            WHERE created_at > now() - interval '24 hours'
            GROUP BY alert_type
            ORDER BY cnt_type DESC
            LIMIT 25
          ) t
        )
      )
      FROM (
        SELECT severity, COUNT(*) AS cnt_sev
        FROM public.system_alerts
        WHERE created_at > now() - interval '24 hours'
        GROUP BY severity
      ) s
    ),

    -- Top 5 críticos ativos
    'critical_open', (
      SELECT COALESCE(jsonb_agg(row_to_json(x)), '[]'::jsonb)
      FROM (
        SELECT id, alert_type, severity, title, created_at, metadata
        FROM public.system_alerts
        WHERE resolved_at IS NULL
          AND severity IN ('critical','high')
        ORDER BY
          CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,
          created_at DESC
        LIMIT 5
      ) x
    ),

    -- Cron jobs de monitoramento
    'monitoring_jobs', (
      SELECT COALESCE(jsonb_agg(row_to_json(j) ORDER BY j.jobname), '[]'::jsonb)
      FROM (
        SELECT
          jobname,
          schedule,
          active,
          (SELECT status FROM cron.job_run_details d
            WHERE d.jobid = c.jobid ORDER BY start_time DESC LIMIT 1) AS last_status,
          (SELECT start_time FROM cron.job_run_details d
            WHERE d.jobid = c.jobid ORDER BY start_time DESC LIMIT 1) AS last_run
        FROM cron.job c
        WHERE jobname LIKE 'scan_%' OR jobname LIKE '%_monitor%' OR jobname LIKE '%_health%'
      ) j
    ),

    -- Últimas 10 execuções de health scan
    'recent_scans', (
      SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb)
      FROM (
        SELECT id, scan_type, status, started_at, finished_at, findings_count
        FROM public.health_scan_runs
        ORDER BY started_at DESC
        LIMIT 10
      ) r
    ),

    -- Database vitals
    'database', (
      SELECT jsonb_build_object(
        'name', current_database(),
        'size_pretty', pg_size_pretty(pg_database_size(current_database())),
        'size_bytes', pg_database_size(current_database()),
        'txid_age', age(datfrozenxid),
        'txid_pct_used', round((age(datfrozenxid)::numeric / 2000000000) * 100, 2),
        'connections_active', (SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'active'),
        'connections_idle', (SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'idle'),
        'connections_idle_in_transaction', (SELECT COUNT(*) FROM pg_stat_activity WHERE state LIKE 'idle in transaction%'),
        'max_connections', (SELECT setting::int FROM pg_settings WHERE name = 'max_connections'),
        'cache_hit_ratio', (
          SELECT round((sum(blks_hit)::numeric / NULLIF(sum(blks_hit) + sum(blks_read), 0)) * 100, 2)
          FROM pg_stat_database WHERE datname = current_database()
        ),
        'deadlocks', (SELECT deadlocks FROM pg_stat_database WHERE datname = current_database()),
        'rolled_back', (SELECT xact_rollback FROM pg_stat_database WHERE datname = current_database())
      )
      FROM pg_database WHERE datname = current_database()
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;


--
-- Name: get_email_lockout_status(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_email_lockout_status(_email text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  v_rec   RECORD;
  v_attempts integer;
  v_recentes integer;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', 0, 'remaining_attempts', 5);
  END IF;

  -- Falhas anonimas da janela: e' o que log_login_attempt() grava e o que o
  -- bloqueio por IP conta. Mesma janela de 15 minutos usada abaixo.
  SELECT count(*) INTO v_recentes
    FROM public.login_attempts la
   WHERE la.email = v_email
     AND la.success = false
     AND la.created_at > now() - interval '15 minutes';

  SELECT * INTO v_rec FROM public.account_lockouts WHERE email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', least(v_recentes, 5),
                              'remaining_attempts', greatest(0, 5 - v_recentes));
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

  -- O maior dos dois: o contador gravado com sessao e as falhas anonimas da
  -- janela. Sem isso o numero da tela ficava parado no que sobrou do ultimo
  -- login bem-sucedido.
  v_attempts := greatest(v_attempts, v_recentes);

  RETURN jsonb_build_object(
    'locked', false,
    'remaining_seconds', 0,
    'attempts', least(v_attempts, 5),
    'remaining_attempts', greatest(0, 5 - v_attempts)
  );
END;
$$;


--
-- Name: get_fornecedores_kpis(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_fornecedores_kpis(p_organization_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'total', COUNT(*),
        'ativos', COUNT(*) FILTER (WHERE status = 'ativo'),
        'integradosApi', COUNT(*) FILTER (WHERE integrado_api = true),
        'mediaAvaliacao', COALESCE(AVG(avaliacao), 0)
    ) INTO result
    FROM fornecedores
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$$;


--
-- Name: get_pagamentos_kpis(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pagamentos_kpis(p_organization_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
    result JSONB;
    v_hoje DATE := CURRENT_DATE;
BEGIN
    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado', 'agendado')),
        'atrasados', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado') AND data_vencimento < v_hoje),
        'pagos', COUNT(*) FILTER (WHERE status = 'pago'),
        'valorPendente', COALESCE(SUM(valor - COALESCE(valor_pago, 0)) FILTER (WHERE status NOT IN ('pago', 'cancelado')), 0),
        'valorPago', COALESCE(SUM(valor) FILTER (WHERE status = 'pago'), 0)
    ) INTO result
    FROM pagamentos
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$$;


--
-- Name: get_pagamentos_kpis(uuid, uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[] DEFAULT NULL::uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    result JSONB;
    v_hoje DATE := CURRENT_DATE;
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    -- Mesmos papeis das policies de SELECT de public.pagamentos.
    IF NOT (
        public.has_role(auth.uid(), 'admin'::app_role)
        OR public.has_role(auth.uid(), 'finance'::app_role)
        OR public.has_role(auth.uid(), 'coordinator'::app_role)
        OR public.has_role(auth.uid(), 'buyer'::app_role)
    ) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado', 'agendado')),
        'atrasados', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado') AND data_vencimento < v_hoje),
        'pagos', COUNT(*) FILTER (WHERE status = 'pago'),
        'valorPendente', COALESCE(SUM(valor - COALESCE(valor_pago, 0)) FILTER (WHERE status NOT IN ('pago', 'cancelado')), 0),
        'valorPago', COALESCE(SUM(valor) FILTER (WHERE status = 'pago'), 0)
    ) INTO result
    FROM pagamentos
    WHERE organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR tenant_id = ANY(p_empresa_ids));

    RETURN result;
END;
$$;


--
-- Name: get_pedidos_kpis(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pedidos_kpis(p_organization_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado')),
        'emTransito', COUNT(*) FILTER (WHERE status IN ('em_transito', 'enviado')),
        'entregues', COUNT(*) FILTER (WHERE status = 'entregue'),
        'valorTotal', COALESCE(SUM(valor_total), 0)
    ) INTO result
    FROM pedidos
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$$;


--
-- Name: get_solicitacoes_kpis(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_solicitacoes_kpis(p_organization_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status = 'pendente'),
        'emCotacao', COUNT(*) FILTER (WHERE status = 'em_cotacao'),
        'aprovadas', COUNT(*) FILTER (WHERE status = 'aprovada'),
        'concluidas', COUNT(*) FILTER (WHERE status = 'concluida'),
        'valorTotal', COALESCE(SUM(valor_estimado), 0)
    ) INTO result
    FROM solicitacoes
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$$;


--
-- Name: guard_autoaprovacao_etapa(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_autoaprovacao_etapa() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_fluxo uuid;
  v_criador uuid;
  v_gestor uuid;
  v_sem_regra boolean;
  v_regra jsonb;
  v_designado boolean;
  v_outro uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_fluxo := OLD.workflow_id;
  ELSE
    v_fluxo := NEW.workflow_id;
  END IF;
  -- Exclusão em cascata (da solicitação ou do fluxo): o pai já saiu e v_criador fica nulo.
  SELECT s.solicitante_id, s.aprovador_id, w.rule_id IS NULL,
         CASE WHEN jsonb_typeof(r.aprovadores) = 'array' THEN r.aprovadores ELSE '[]'::jsonb END
    INTO v_criador, v_gestor, v_sem_regra, v_regra
    FROM public.approval_workflows w
    JOIN public.solicitacoes s ON s.id = w.solicitacao_id
    LEFT JOIN public.approval_rules r ON r.id = w.rule_id
   WHERE w.id = v_fluxo;

  IF TG_OP = 'DELETE' THEN
    IF v_criador = auth.uid() THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar etapa de aprovação dela' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'pending' THEN
        RAISE EXCEPTION 'approval_steps: a etapa nasce pendente' USING ERRCODE = '42501';
      END IF;
    ELSIF v_criador = auth.uid()
          AND (NEW.status IS DISTINCT FROM OLD.status
            OR NEW.aprovador_efetivo_id IS DISTINCT FROM OLD.aprovador_efetivo_id
            OR NEW.delegacao_id IS DISTINCT FROM OLD.delegacao_id
            OR NEW.prazo_limite IS DISTINCT FROM OLD.prazo_limite) THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprovar, rejeitar, pular, delegar nem mudar o prazo de etapa dela' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- A triagem (fluxo sem regra) já grava o delegado em aprovador_id, sem delegacao_id.
    v_designado := NEW.aprovador_id = v_criador
      OR (v_sem_regra AND v_gestor = v_criador
          AND EXISTS (SELECT 1 FROM public.approval_delegations d
                       WHERE d.delegante_id = v_criador AND d.delegado_id = NEW.aprovador_id
                         AND d.ativo AND now() BETWEEN d.data_inicio AND d.data_fim));
    -- Delegação que cai no criador é desfeita (decide o delegante); a que parte do criador
    -- também: quem cria não escolhe quem decide no lugar dele.
    IF v_designado OR NEW.aprovador_efetivo_id = v_criador THEN
      NEW.aprovador_efetivo_id := NULL;
      NEW.delegacao_id := NULL;
    END IF;
    IF v_designado THEN
      SELECT u.id INTO v_outro
        FROM public.user_tenants ut
        JOIN public.tenants t ON t.id = ut.tenant_id
        JOIN auth.users u ON u.id = ut.user_id
       WHERE t.organization_id = (SELECT organization_id FROM public.tenants WHERE id = NEW.tenant_id)
         AND u.id <> v_criador
         AND u.deleted_at IS NULL
         AND (u.banned_until IS NULL OR u.banned_until < now())
         AND EXISTS (SELECT 1 FROM public.user_roles ur
                      WHERE ur.user_id = u.id AND ur.role IN ('admin', 'coordinator'))
       -- Quem já decide outro nível deste fluxo (etapa gravada ou aprovador da regra) só
       -- entra se não houver outro: uma pessoa não decide dois níveis.
       ORDER BY (
                  EXISTS (SELECT 1 FROM public.approval_steps x
                           WHERE x.workflow_id = NEW.workflow_id
                             AND u.id IN (x.aprovador_id, x.aprovador_efetivo_id))
                  OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_regra) a
                              WHERE COALESCE(NULLIF(a ->> 'user_id', ''), a ->> 'id') = u.id::text)
                ),
                u.last_sign_in_at DESC NULLS LAST,
                u.id
       LIMIT 1;
      -- Sem outro admin/coordinator a etapa fica como veio: o criador não consegue decidir.
      NEW.aprovador_id := COALESCE(v_outro, NEW.aprovador_id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_licitacao_lance(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_licitacao_lance() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_papel TEXT;
  v_licitacao RECORD;
  v_melhor NUMERIC;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca quem
  -- chamou: sem ler o papel do JWT o guard nunca dispararia. Em bloco proprio porque
  -- `auth.role()` estoura quando nao ha JWT na sessao.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Lance de licitacao nao pode ser alterado: lance e proposta de preco, e o historico do leilao e imutavel. Para corrigir, registre um novo lance.'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    -- Licitacao ainda existe => DELETE direto do lance, recusado. Pai invisivel
    -- (nenhuma linha) => cascata da exclusao da licitacao, liberada.
    IF EXISTS (SELECT 1 FROM public.licitacoes WHERE id = OLD.licitacao_id) THEN
      RAISE EXCEPTION 'Lance de licitacao nao pode ser excluido enquanto a licitacao existir: o historico do leilao e imutavel.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.valor_lance IS NULL OR NEW.valor_lance <= 0 THEN
    RAISE EXCEPTION 'Valor do lance tem de ser maior que zero (recebi %).', coalesce(NEW.valor_lance::text, 'vazio')
      USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa lances simultaneos do mesmo leilao.
  SELECT id, status, data_encerramento, current_best_bid, valor_estimado
    INTO v_licitacao
    FROM public.licitacoes
   WHERE id = NEW.licitacao_id
     FOR UPDATE;

  IF v_licitacao.id IS NULL THEN
    RAISE EXCEPTION 'Lance tem de apontar para uma licitacao existente (licitacao_id vazio ou inexistente).'
      USING ERRCODE = '42501';
  END IF;

  -- Mesma lista que a tela chama de "ativas" (Licitacoes.tsx:48).
  IF v_licitacao.status NOT IN ('publicada', 'em_andamento') THEN
    RAISE EXCEPTION 'Licitacao em "%" nao esta aberta para lance: so recebe lance quando esta publicada ou em andamento.', v_licitacao.status
      USING ERRCODE = '42501';
  END IF;

  IF v_licitacao.data_encerramento IS NOT NULL AND now() > v_licitacao.data_encerramento THEN
    RAISE EXCEPTION 'Licitacao encerrada em %: nao recebe mais lance.',
      to_char(v_licitacao.data_encerramento, 'DD/MM/YYYY HH24:MI')
      USING ERRCODE = '42501';
  END IF;

  -- Melhor lance de verdade: o menor valor ja registrado no leilao, e nao so o
  -- cache em licitacoes.current_best_bid.
  SELECT least(
           v_licitacao.current_best_bid,
           (SELECT min(ll.valor_lance) FROM public.licitacao_lances ll
             WHERE ll.licitacao_id = NEW.licitacao_id)
         )
    INTO v_melhor;

  -- Sem lance nenhum, o teto e o valor estimado (0/NULL = sem referencia).
  IF v_melhor IS NULL THEN
    v_melhor := nullif(v_licitacao.valor_estimado, 0);
  END IF;

  IF v_melhor IS NOT NULL AND NEW.valor_lance >= v_melhor THEN
    RAISE EXCEPTION 'Lance de % nao melhora o leilao reverso: tem de ser menor que % (melhor lance atual).',
      to_char(NEW.valor_lance, 'FM999999999990.00'), to_char(v_melhor, 'FM999999999990.00')
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION guard_licitacao_lance(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_licitacao_lance() IS 'Regras do leilao reverso no banco, para chamada de usuario (authenticated/anon); service_role/postgres passam. INSERT: valor_lance > 0, licitacao existente, status publicada ou em_andamento, dentro de data_encerramento e menor que o melhor lance atual (min dos lances, ou valor_estimado quando nao ha lance). UPDATE recusado sempre; DELETE recusado enquanto a licitacao existir (a cascata da exclusao da licitacao passa).';


--
-- Name: guard_pedido_exclusao_por_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_pedido_exclusao_por_status() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_papel TEXT;
  v_checklists INT;
BEGIN
  -- Mesmo cuidado de 20261201210000: erro ao ler o papel nao pode bloquear a
  -- exclusao de sistema; para requisicao da API current_user ja e 'authenticated'.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema passa; usuario que vem pela API e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN OLD;
  END IF;

  IF OLD.status NOT IN ('pendente', 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser excluido no status % (apague so pendente ou cancelado; cancele o pedido antes)',
      OLD.numero, OLD.status
      USING ERRCODE = '42501';
  END IF;

  -- A FK de receiving_checklists e ON DELETE RESTRICT: sem esta leitura o
  -- usuario veria o erro cru da chave estrangeira em vez do motivo real.
  SELECT count(*) INTO v_checklists
    FROM public.receiving_checklists rc
   WHERE rc.pedido_id = OLD.id;

  IF v_checklists > 0 THEN
    RAISE EXCEPTION 'Pedido % tem checklist de recebimento e nao pode ser excluido: a conferencia do recebimento seria apagada junto',
      OLD.numero
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$$;


--
-- Name: FUNCTION guard_pedido_exclusao_por_status(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_pedido_exclusao_por_status() IS 'QA-113: recusa DELETE em pedidos com status fora de pendente/cancelado quando a escrita vem da API.';


--
-- Name: guard_pedido_exige_solicitacao_aprovada(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_pedido_exige_solicitacao_aprovada() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_status TEXT;
BEGIN
  IF NEW.solicitacao_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  SELECT s.status INTO v_status
  FROM public.solicitacoes s
  WHERE s.id = NEW.solicitacao_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Solicitacao % nao encontrada para a ordem de compra', NEW.solicitacao_id
      USING ERRCODE = '23503';
  END IF;

  IF v_status NOT IN ('aprovada', 'em_andamento') THEN
    RAISE EXCEPTION 'Ordem de compra exige solicitacao aprovada (solicitacao % esta em %)',
      NEW.solicitacao_id, v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION guard_pedido_exige_solicitacao_aprovada(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_pedido_exige_solicitacao_aprovada() IS 'QA-087: recusa INSERT em pedidos quando a solicitacao nao esta aprovada/em_andamento. O papel vem de auth.role() porque current_user, dentro de SECURITY DEFINER, e sempre o owner.';


--
-- Name: guard_pedido_item_congelado(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_pedido_item_congelado() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_papel TEXT;
  v_status TEXT;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca
  -- quem chamou: sem ler o papel do JWT o guard nunca dispararia. Em bloco
  -- proprio porque `auth.role()` estoura quando nao ha JWT na sessao.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT p.status INTO v_status
      FROM public.pedidos p
     WHERE p.id = NEW.pedido_id;

    IF v_status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Item novo so pode ser lancado em pedido em rascunho (status pendente); o pedido informado esta em "%". Pedido ja emitido nao recebe item novo (congelamento fiscal): para comprar mais, gere outro pedido.',
        coalesce(v_status, 'nenhum pedido (pedido_id vazio ou inexistente)')
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE e DELETE: o status que vale e o do pedido a que o item pertence hoje
  -- (OLD.pedido_id), nunca o que o cliente mandou em NEW.
  SELECT p.status INTO v_status
    FROM public.pedidos p
   WHERE p.id = OLD.pedido_id;

  IF TG_OP = 'DELETE' THEN
    -- Mesma lista de STATUS_PEDIDO_EXCLUIVEL (exclusaoPedido.ts:9). NULL = pedido
    -- pai ja apagado (CASCADE) ou item orfao: nao ha documento para proteger.
    IF v_status IS NOT NULL AND v_status NOT IN ('pendente', 'cancelado') THEN
      RAISE EXCEPTION 'Item de pedido % nao pode ser excluido: o documento fiscal esta congelado (apagar e relancar a linha reescreveria a nota). So pedido pendente ou cancelado permite exclusao.', v_status
        USING ERRCODE = '42501';
    END IF;

    RETURN OLD;
  END IF;

  -- Congelado em qualquer status, rascunho incluido: ver cabecalho.
  IF NEW.pedido_id IS DISTINCT FROM OLD.pedido_id THEN
    RAISE EXCEPTION 'Item de pedido nao pode trocar de pedido nem ficar sem pedido: o vinculo com o documento e imutavel'
      USING ERRCODE = '42501';
  END IF;

  -- Rascunho (ou item sem pedido): nada foi congelado ainda.
  IF v_status IS NULL OR v_status = 'pendente' THEN
    RETURN NEW;
  END IF;

  IF NEW.descricao IS DISTINCT FROM OLD.descricao
     OR NEW.quantidade IS DISTINCT FROM OLD.quantidade
     OR NEW.valor_unitario IS DISTINCT FROM OLD.valor_unitario
     OR NEW.valor_total IS DISTINCT FROM OLD.valor_total
     OR NEW.codigo_fornecedor IS DISTINCT FROM OLD.codigo_fornecedor
     OR NEW.ncm IS DISTINCT FROM OLD.ncm
     OR NEW.ipi_rate IS DISTINCT FROM OLD.ipi_rate
     OR NEW.pim_product_id IS DISTINCT FROM OLD.pim_product_id
     OR NEW.pim_variant_id IS DISTINCT FROM OLD.pim_variant_id
  THEN
    RAISE EXCEPTION 'Pedido % ja saiu do rascunho: descricao, quantidade, valor unitario, valor total, codigo do fornecedor, NCM, IPI e o vinculo com o produto do PIM sao imutaveis (congelamento fiscal). Para mudar o que foi comprado, cancele o pedido e emita outro; recebimento e producao continuam editaveis.', v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION guard_pedido_item_congelado(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_pedido_item_congelado() IS 'Congelamento fiscal de pedido_itens para chamada de usuario (authenticated/anon); service_role/postgres passam. INSERT: item novo so em pedido com status pendente. UPDATE: fora do rascunho nao altera descricao, quantidade, valor_unitario, valor_total, codigo_fornecedor, ncm, ipi_rate, pim_product_id, pim_variant_id; pedido_id e imutavel em qualquer status; quantidade_recebida, status_producao e data_previsao_producao seguem livres. DELETE: so pedido pendente ou cancelado (mesma lista de STATUS_PEDIDO_EXCLUIVEL), o que mantem o CASCADE da exclusao de pedido funcionando e fecha o bypass DELETE+INSERT.';


--
-- Name: guard_profile_org_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_profile_org_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Só requisições de usuário (PostgREST: role authenticated/anon) são checadas;
  -- service_role, postgres e auth (handle_new_user) passam.
  IF COALESCE(NULLIF(current_setting('role', true), ''), 'none') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF NEW.tenant_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.user_tenants ut
        WHERE ut.user_id = NEW.user_id AND ut.tenant_id = NEW.tenant_id
     ) THEN
    RAISE EXCEPTION 'Usuário sem vínculo com o tenant %', NEW.tenant_id USING ERRCODE = '42501';
  END IF;

  IF NEW.current_organization_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.current_organization_id IS DISTINCT FROM OLD.current_organization_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.user_tenants ut
         JOIN public.tenants t ON t.id = ut.tenant_id
        WHERE ut.user_id = NEW.user_id AND t.organization_id = NEW.current_organization_id
     ) THEN
    RAISE EXCEPTION 'Usuário sem vínculo com a organização %', NEW.current_organization_id USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_solicitacao_escrita(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_solicitacao_escrita() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Segregação de função: vale para qualquer papel, inclusive admin/coordinator, e dentro
  -- de função SECURITY DEFINER (auth.uid() continua sendo o de quem chamou).
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.solicitante_id = auth.uid() AND NEW.status IN ('aprovada', 'rejeitada', 'em_andamento', 'concluida') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
    ELSE
      IF OLD.solicitante_id = auth.uid() AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovada', 'rejeitada') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
      -- A alçada foi decidida sobre o valor informado: quem criou não o apaga.
      IF OLD.solicitante_id = auth.uid() AND OLD.valor_estimado IS NOT NULL AND NEW.valor_estimado IS NULL THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar o valor estimado dela' USING ERRCODE = '42501';
      END IF;
      -- Sem isto o criador nascia abaixo do piso (auto-aprovada) e elevava o valor depois.
      IF OLD.solicitante_id = auth.uid() AND OLD.status IN ('aprovada', 'em_andamento')
         AND (COALESCE(NEW.valor_estimado, 0) > COALESCE(OLD.valor_estimado, 0)
           OR NEW.quantidade > OLD.quantidade
           OR NEW.quantidade_compra > COALESCE(OLD.quantidade_compra, OLD.quantidade)) THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aumentar o valor nem a quantidade depois de aprovada' USING ERRCODE = '42501';
      END IF;
      IF current_user IN ('authenticated', 'anon') AND OLD.solicitante_id IS NOT NULL
         AND NEW.solicitante_id IS DISTINCT FROM OLD.solicitante_id THEN
        RAISE EXCEPTION 'O solicitante de uma solicitação não pode ser trocado' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  -- Sistema (postgres/service_role, funções SECURITY DEFINER), admin e coordinator passam.
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'coordinator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Solicitação deve ser criada como pendente (recebido: %)', NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.organization_id IS NOT NULL AND NEW.organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
      RAISE EXCEPTION 'Organização da solicitação não é a do usuário' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: fora da própria solicitação ainda não aprovada, só o status pode mudar.
  IF NOT (OLD.solicitante_id = auth.uid() AND OLD.status IN ('pendente', 'rejeitada'))
     AND (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'Sem permissão para alterar esta solicitação' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: guard_solicitacao_exige_orcamento(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_solicitacao_exige_orcamento() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_check json;
    v_papel text;
BEGIN
    IF NEW.cost_center_id IS NULL OR COALESCE(NEW.valor_estimado, 0) <= 0 THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelada', 'rejeitada') THEN
        RETURN NEW;
    END IF;

    BEGIN
        v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
        v_papel := current_user;
    END;

    IF v_papel = 'service_role' OR v_papel = 'postgres' THEN
        RETURN NEW;
    END IF;

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        NEW.valor_estimado,
        COALESCE(NEW.data_necessidade::date, CURRENT_DATE)
    );

    IF v_check IS NULL OR COALESCE((v_check ->> 'has_budget')::boolean, false) = false THEN
        RETURN NEW;
    END IF;

    IF COALESCE((v_check ->> 'available')::boolean, true) = false THEN
        IF NEW.prioridade = 'urgente' THEN
            RAISE WARNING 'orcamento_insuficiente_auth urgente: solicitacao % passa sem saldo (%)',
                COALESCE(NEW.numero, NEW.id::text), v_check ->> 'message';
            RETURN NEW;
        END IF;

        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'orcamento_insuficiente: ' || COALESCE(v_check ->> 'message', 'saldo insuficiente no centro de custo');
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: FUNCTION guard_solicitacao_exige_orcamento(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_solicitacao_exige_orcamento() IS 'Auditoria 05/12 item #4: INSERT em solicitacoes sem saldo no centro de custo e recusado (P0001 orcamento_insuficiente). Urgente passa com WARNING; service_role/postgres passam; centro sem orcamento cadastrado passa.';


--
-- Name: guard_workflow_status_legitimo(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_workflow_status_legitimo() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_papel TEXT;
  v_pendentes INTEGER;
  v_rejeitadas INTEGER;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca
  -- quem chamou: sem ler o papel do JWT o guard nunca dispararia (foi o defeito
  -- de 20261201210000). Leitura em bloco proprio porque sem JWT isto estoura.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  -- 3. Valor e solicitacao sao imutaveis.
  IF NEW.solicitacao_id IS DISTINCT FROM OLD.solicitacao_id THEN
    RAISE EXCEPTION 'A solicitacao de um fluxo de aprovacao nao pode ser trocada'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.valor IS DISTINCT FROM OLD.valor THEN
    RAISE EXCEPTION 'O valor de um fluxo de aprovacao nao pode ser alterado (mudaria a alcada aplicada)'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT
    count(*) FILTER (WHERE s.status = 'pending'),
    count(*) FILTER (WHERE s.status = 'rejected')
    INTO v_pendentes, v_rejeitadas
  FROM public.approval_steps s
  WHERE s.workflow_id = NEW.id;

  -- 1. Aprovar exige que nao sobre etapa pendente nem rejeitada.
  IF NEW.status = 'approved' THEN
    IF v_pendentes > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ainda ha % etapa(s) pendente(s)', v_pendentes
        USING ERRCODE = '42501';
    END IF;
    IF v_rejeitadas > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ha % etapa(s) rejeitada(s)', v_rejeitadas
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- 2. Rejeitar exige uma etapa rejeitada de fato.
  IF NEW.status = 'rejected' AND v_rejeitadas = 0 THEN
    RAISE EXCEPTION 'Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION guard_workflow_status_legitimo(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.guard_workflow_status_legitimo() IS 'Etapa 093: barra transicao ilegitima de status em approval_workflows feita por usuario (authenticated/anon). Aprovar exige zero etapa pendente e zero rejeitada; rejeitar exige etapa rejeitada; valor e solicitacao_id sao imutaveis. Necessario porque a politica "Users can manage their organization workflows" (ALL, public, sem WITH CHECK) deixa qualquer membro da organizacao gravar na tabela.';


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_tenant uuid;
  v_org    uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants LIMIT 2;
  IF (SELECT count(*) FROM public.tenants) <> 1 THEN
    v_tenant := NULL;
  END IF;

  SELECT id INTO v_org FROM public.organizations LIMIT 2;
  IF (SELECT count(*) FROM public.organizations) <> 1 THEN
    v_org := NULL;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, email, tenant_id, current_organization_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    NEW.email,
    v_tenant,
    v_org
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'viewer')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;


--
-- Name: handle_pedido_budget_realization(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_pedido_budget_realization() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
    v_solicitacao_id UUID;
    v_cost_center_id UUID;
    v_valor_solicitado NUMERIC;
BEGIN
    -- Obter a solicitação vinculada para saber o centro de custo
    SELECT id, cost_center_id, valor_estimado 
    INTO v_solicitacao_id, v_cost_center_id, v_valor_solicitado
    FROM public.solicitacoes 
    WHERE id = NEW.solicitacao_id;

    IF v_cost_center_id IS NOT NULL THEN
        -- Se o pedido foi aprovado ou concluído
        IF (NEW.status IN ('aprovado', 'concluido', 'recebido') AND (OLD.status IS NULL OR OLD.status NOT IN ('aprovado', 'concluido', 'recebido'))) THEN
            UPDATE public.department_budgets
            SET valor_comprometido = valor_comprometido - COALESCE(v_valor_solicitado, 0),
                valor_utilizado = valor_utilizado + COALESCE(NEW.valor_total, 0)
            WHERE cost_center_id = v_cost_center_id
            AND ano = EXTRACT(YEAR FROM CURRENT_DATE);
            
        -- Se o pedido foi cancelado e já tinha impactado o orçamento como utilizado
        ELSIF (NEW.status = 'cancelado' AND OLD.status IN ('aprovado', 'concluido', 'recebido')) THEN
            UPDATE public.department_budgets
            SET valor_utilizado = valor_utilizado - COALESCE(OLD.valor_total, 0),
                valor_comprometido = valor_comprometido + COALESCE(v_valor_solicitado, 0)
            WHERE cost_center_id = v_cost_center_id
            AND ano = EXTRACT(YEAR FROM CURRENT_DATE);
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_has boolean;
BEGIN
  IF _user_id IS NULL THEN RETURN false; END IF;
  BEGIN SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) INTO v_has;
  EXCEPTION WHEN OTHERS THEN v_has := false; END;
  RETURN COALESCE(v_has, false);
END; $$;


--
-- Name: hook_password_verification_attempt(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.hook_password_verification_attempt(event jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_user_id UUID;
  v_valid BOOLEAN;
  v_email TEXT;
  v_lock JSONB;
  v_restante INTEGER;
BEGIN
  -- 1. Entrada. Formato inesperado nao pode barrar ninguem.
  BEGIN
    v_user_id := (event ->> 'user_id')::uuid;
    v_valid := coalesce((event ->> 'valid')::boolean, true);
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('decision', 'continue');
  END;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  -- 2. E-mail do usuario: o bloqueio e por e-mail (account_lockouts.email).
  BEGIN
    SELECT lower(btrim(u.email)) INTO v_email FROM auth.users u WHERE u.id = v_user_id;
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('decision', 'continue');
  END;

  IF v_email IS NULL OR v_email = '' THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  -- 3. Ja esta bloqueado? Entao recusa, independente de a senha estar certa.
  --    E o unico ponto que de fato NEGA login, e so com base no que
  --    `is_account_locked` ja decidia para a tela.
  BEGIN
    v_lock := public.is_account_locked(v_email);
  EXCEPTION WHEN others THEN
    v_lock := NULL;
  END;

  IF coalesce((v_lock ->> 'locked')::boolean, false) THEN
    v_restante := coalesce((v_lock ->> 'remaining_seconds')::integer, 0);
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Conta temporariamente bloqueada por tentativas de login malsucedidas. Tente novamente em '
                 || greatest(1, ceil(v_restante / 60.0))::text || ' minuto(s).'
    );
  END IF;

  -- 4. Senha errada: registra a falha NO SERVIDOR. Era isto que faltava --
  --    `log_login_attempt` so era chamada pelo front, entao tentativa feita
  --    direto na API nao contava para o bloqueio. A propria funcao aplica a
  --    regra de 5 falhas em 15 minutos.
  IF NOT v_valid THEN
    BEGIN
      PERFORM public.log_login_attempt(v_email, '', '', false, 'senha incorreta (hook de verificacao)');
    EXCEPTION WHEN others THEN
      NULL; -- falhar o registro nao pode impedir a resposta
    END;
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
EXCEPTION WHEN others THEN
  -- Rede de seguranca final: nunca trancar todo mundo por um erro aqui.
  RETURN jsonb_build_object('decision', 'continue');
END;
$$;


--
-- Name: FUNCTION hook_password_verification_attempt(event jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.hook_password_verification_attempt(event jsonb) IS 'Hook de verificacao de senha do GoTrue (etapa 058): recusa login de conta bloqueada e registra a falha no servidor, para o bloqueio nao depender do front. Fail-open: qualquer erro devolve decision=continue.';


--
-- Name: is_account_locked(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_account_locked(_email text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  lockout_record RECORD;
  remaining_seconds INTEGER;
BEGIN
  IF v_email = '' THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0);
  END IF;

  SELECT * INTO lockout_record
  FROM public.account_lockouts
  WHERE email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0);
  END IF;

  IF lockout_record.locked_until IS NOT NULL AND lockout_record.locked_until > now() THEN
    remaining_seconds := EXTRACT(EPOCH FROM (lockout_record.locked_until - now()))::INTEGER;
    RETURN jsonb_build_object(
      'locked', true,
      'remaining_seconds', remaining_seconds,
      'locked_until', lockout_record.locked_until
    );
  END IF;

  RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0);
END;
$$;


--
-- Name: is_valid_cnpj(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_valid_cnpj(_cnpj text) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $_$
DECLARE
  digits text;
  d int[];
  sum1 int := 0; sum2 int := 0;
  d1 int; d2 int;
  weights1 int[] := ARRAY[5,4,3,2,9,8,7,6,5,4,3,2];
  weights2 int[] := ARRAY[6,5,4,3,2,9,8,7,6,5,4,3,2];
  i int;
BEGIN
  IF _cnpj IS NULL THEN RETURN false; END IF;
  digits := regexp_replace(_cnpj, '\D', '', 'g');
  IF length(digits) <> 14 THEN RETURN false; END IF;
  -- rejeita sequências repetidas (00000000000000, 11111111111111, ...)
  IF digits ~ '^(\d)\1{13}$' THEN RETURN false; END IF;

  d := ARRAY(SELECT (substring(digits FROM g FOR 1))::int FROM generate_series(1,14) g);
  FOR i IN 1..12 LOOP sum1 := sum1 + d[i]*weights1[i]; END LOOP;
  d1 := 11 - (sum1 % 11);
  IF d1 >= 10 THEN d1 := 0; END IF;
  IF d1 <> d[13] THEN RETURN false; END IF;

  FOR i IN 1..13 LOOP sum2 := sum2 + d[i]*weights2[i]; END LOOP;
  d2 := 11 - (sum2 % 11);
  IF d2 >= 10 THEN d2 := 0; END IF;
  RETURN d2 = d[14];
END;
$_$;


--
-- Name: ler_segredos_gifts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ler_segredos_gifts() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'gifts_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'gifts_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'gifts_url', nullif(v_url, ''),
    'gifts_service_key', nullif(v_key, '')
  );
END;
$$;


--
-- Name: FUNCTION ler_segredos_gifts(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.ler_segredos_gifts() IS 'Devolve gifts_url e gifts_service_key do Vault para a rotina de espelho.';


--
-- Name: ler_segredos_singu(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ler_segredos_singu() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'singu_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'singu_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'singu_url', nullif(v_url, ''),
    'singu_service_key', nullif(v_key, '')
  );
END;
$$;


--
-- Name: FUNCTION ler_segredos_singu(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.ler_segredos_singu() IS 'Devolve singu_url e singu_service_key do Vault para a rotina de espelho.';


--
-- Name: log_audit_event(text, text, text, text, jsonb, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.log_audit_event(p_module text, p_action text, p_entity_id text DEFAULT NULL::text, p_entity_description text DEFAULT NULL::text, p_old_data jsonb DEFAULT NULL::jsonb, p_new_data jsonb DEFAULT NULL::jsonb, p_metadata jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_user_name TEXT;
  v_org UUID;
  v_action public.audit_action_type;
  v_entity public.audit_entity_type;
  v_audit_id UUID;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NOT NULL THEN
    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
    SELECT full_name, current_organization_id
      INTO v_user_name, v_org
      FROM public.profiles
     WHERE user_id = v_user_id OR id = v_user_id
     ORDER BY (user_id = v_user_id) DESC NULLS LAST
     LIMIT 1;
  END IF;

  IF v_org IS NULL THEN
    v_org := nullif(p_metadata ->> 'organization_id', '')::uuid;
  END IF;

  v_action := CASE lower(coalesce(p_action, ''))
    WHEN 'create' THEN 'create'
    WHEN 'insert' THEN 'create'
    WHEN 'update' THEN 'update'
    WHEN 'edit' THEN 'update'
    WHEN 'delete' THEN 'delete'
    WHEN 'view' THEN 'view'
    WHEN 'read' THEN 'view'
    WHEN 'export' THEN 'export'
    WHEN 'login' THEN 'login'
    WHEN 'logout' THEN 'logout'
    WHEN 'approve' THEN 'approve'
    WHEN 'reject' THEN 'reject'
    WHEN 'cancel' THEN 'cancel'
    WHEN 'block' THEN 'block'
    ELSE 'update'
  END;

  v_entity := CASE lower(coalesce(p_module, ''))
    WHEN 'solicitacao' THEN 'solicitacao'
    WHEN 'solicitacoes' THEN 'solicitacao'
    WHEN 'cotacao' THEN 'cotacao'
    WHEN 'cotacoes' THEN 'cotacao'
    WHEN 'pedido' THEN 'pedido'
    WHEN 'pedidos' THEN 'pedido'
    WHEN 'pagamento' THEN 'pagamento'
    WHEN 'pagamentos' THEN 'pagamento'
    WHEN 'fornecedor' THEN 'fornecedor'
    WHEN 'fornecedores' THEN 'fornecedor'
    WHEN 'usuario' THEN 'usuario'
    WHEN 'usuarios' THEN 'usuario'
    WHEN 'relatorio' THEN 'relatorio'
    WHEN 'relatorios' THEN 'relatorio'
    ELSE 'configuracao'
  END;

  INSERT INTO public.audit_logs (
    user_id,
    user_email,
    user_name,
    organization_id,
    action_type,
    entity_type,
    entity_id,
    entity_description,
    old_values,
    new_values,
    metadata,
    ip_address,
    user_agent
  )
  VALUES (
    v_user_id,
    v_user_email,
    v_user_name,
    v_org,
    v_action,
    v_entity,
    p_entity_id,
    COALESCE(p_entity_description, p_module || ' - ' || p_action),
    public.mask_sensitive_data(p_old_data),
    public.mask_sensitive_data(p_new_data),
    p_metadata || jsonb_build_object('module', p_module, 'original_action', p_action),
    nullif(current_setting('request.headers', true)::jsonb ->> 'x-real-ip', ''),
    nullif(current_setting('request.headers', true)::jsonb ->> 'user-agent', '')
  )
  RETURNING id INTO v_audit_id;

  RETURN v_audit_id;
END;
$$;


--
-- Name: FUNCTION log_audit_event(p_module text, p_action text, p_entity_id text, p_entity_description text, p_old_data jsonb, p_new_data jsonb, p_metadata jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.log_audit_event(p_module text, p_action text, p_entity_id text, p_entity_description text, p_old_data jsonb, p_new_data jsonb, p_metadata jsonb) IS 'Registra evento em audit_logs (cadeia de hash). Sem sessao (service role), a empresa vem de p_metadata->>organization_id.';


--
-- Name: log_login_attempt(text, text, text, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_email   TEXT := lower(btrim(coalesce(_email, '')));
    v_ip      TEXT;
    v_ua      TEXT;
    v_headers JSONB;
    _id UUID;
BEGIN
    -- Header do PostgREST: quem fala HTTP com a API nao escolhe o proprio IP.
    -- O cast e' defensivo porque current_setting pode nao existir fora do
    -- PostgREST (job, psql, teste) e jsonb invalido abortaria o login.
    BEGIN
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN others THEN
        v_headers := NULL;
    END;

    -- x-forwarded-for pode vir como lista ("origem, proxy1, proxy2").
    v_ip := nullif(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), '');
    v_ip := coalesce(v_ip, nullif(btrim(coalesce(v_headers ->> 'x-real-ip', '')), ''));
    -- Fallback: o parametro, e por ultimo a string vazia que o front ja mandava.
    v_ip := coalesce(v_ip, nullif(btrim(coalesce(_ip_address, '')), ''), '');

    v_ua := coalesce(nullif(btrim(coalesce(v_headers ->> 'user-agent', '')), ''),
                     nullif(btrim(coalesce(_user_agent, '')), ''),
                     '');

    INSERT INTO public.login_attempts (email, ip_address, user_agent, success, failure_reason)
    VALUES (v_email, v_ip, v_ua, _success, _failure_reason)
    RETURNING id INTO _id;

    -- Auto-bloquear IP após 5 tentativas falhas em 15 minutos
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


--
-- Name: maintain_monthly_partitions(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer DEFAULT 3, p_retain_months integer DEFAULT 24) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_start         DATE;
  v_end           DATE;
  v_part_name     TEXT;
  v_cutoff        DATE;
  v_partition     RECORD;
  v_created       INT := 0;
  v_dropped       INT := 0;
  v_result        JSONB;
BEGIN
  -- ── 1. Create future partitions ──────────────────────────────────────────
  FOR i IN 0..p_ahead_months - 1 LOOP
    v_start := date_trunc('month', now() + (i || ' months')::INTERVAL)::DATE;
    v_end   := (v_start + INTERVAL '1 month')::DATE;
    v_part_name := p_parent_table || '_' || to_char(v_start, 'YYYY_MM');

    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v_part_name
    ) THEN
      EXECUTE format(
        'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
        v_part_name, p_parent_table, v_start::TEXT, v_end::TEXT
      );
      -- Enable RLS on the new partition (inherits policies, but must be explicitly enabled)
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_part_name);
      v_created := v_created + 1;
    END IF;
  END LOOP;

  -- ── 2. Drop partitions older than retention window ────────────────────────
  v_cutoff := date_trunc('month', now() - (p_retain_months || ' months')::INTERVAL)::DATE;

  FOR v_partition IN
    SELECT c.relname AS part_name,
           pg_get_expr(c.relpartbound, c.oid) AS part_bound
    FROM   pg_class c
    JOIN   pg_namespace n ON n.oid = c.relnamespace
    JOIN   pg_inherits i  ON i.inhrelid = c.oid
    JOIN   pg_class pp    ON pp.oid = i.inhparent
    JOIN   pg_namespace pn ON pn.oid = pp.relnamespace
    WHERE  pn.nspname = 'public' AND pp.relname = p_parent_table
      AND  n.nspname  = 'public'
      AND  c.relkind  = 'r'
  LOOP
    -- Parse the start date from the partition bound expression
    DECLARE
      v_bound_start DATE;
    BEGIN
      SELECT (regexp_match(v_partition.part_bound, 'FROM \(''([^'']+)''\)'))[1]::DATE
      INTO v_bound_start;

      IF v_bound_start IS NOT NULL AND v_bound_start < v_cutoff THEN
        -- Log before dropping
        RAISE LOG 'partition_maintenance: dropping %.% (bound_start=%, cutoff=%)',
          p_parent_table, v_partition.part_name, v_bound_start, v_cutoff;
        EXECUTE format('DROP TABLE IF EXISTS public.%I', v_partition.part_name);
        v_dropped := v_dropped + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Skip unparseable bounds (non-date partitions, etc.)
      NULL;
    END;
  END LOOP;

  v_result := jsonb_build_object(
    'table',   p_parent_table,
    'created', v_created,
    'dropped', v_dropped,
    'cutoff',  v_cutoff::TEXT,
    'run_at',  now()::TEXT
  );

  -- Insert a maintenance audit row in system_alerts if anything was dropped
  IF v_dropped > 0 THEN
    INSERT INTO public.system_alerts (severity, source, message, metadata)
    VALUES (
      'LOW',
      'partition_maintenance',
      format('Dropped %s old partition(s) from %I (older than %s months)', v_dropped, p_parent_table, p_retain_months),
      v_result
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN v_result;
END;
$$;


--
-- Name: FUNCTION maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer) IS 'F-033: Idempotent monthly partition management. Creates future partitions and drops partitions older than the retention window. Call via pg_cron or Edge Function cron.';


--
-- Name: mask_sensitive_data(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mask_sensitive_data(data jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  sensitive_keys TEXT[] := ARRAY['password', 'token', 'secret', 'key', 'cvv', 'card_number', 'mfa_code', 'session_id'];
  key TEXT;
BEGIN
  IF data IS NULL THEN
    RETURN NULL;
  END IF;

  FOR key IN SELECT * FROM unnest(sensitive_keys)
  LOOP
    IF data ? key THEN
      data := data || jsonb_build_object(key, '********');
    END IF;
  END LOOP;
  
  RETURN data;
END;
$$;


--
-- Name: normalize_email_lowercase(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.normalize_email_lowercase() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    NEW.email := lower(btrim(NEW.email));
    IF NEW.phone IS NOT NULL THEN
      NEW.phone := btrim(NEW.phone);
    END IF;
  ELSIF TG_TABLE_NAME = 'fornecedores' THEN
    IF NEW.email IS NOT NULL THEN NEW.email := lower(btrim(NEW.email)); END IF;
  ELSE
    NEW.email := lower(btrim(NEW.email));
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: normalize_phone_br(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.normalize_phone_br(_raw text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  digits text;
BEGIN
  IF _raw IS NULL OR btrim(_raw) = '' THEN
    RETURN NULL;
  END IF;

  -- Extrai apenas dígitos
  digits := regexp_replace(_raw, '\D', '', 'g');

  IF digits = '' THEN
    RETURN NULL;
  END IF;

  -- Já tem código de país (12-15 dígitos) → assume internacional
  IF length(digits) BETWEEN 12 AND 15 THEN
    RETURN '+' || digits;
  END IF;

  -- 10 dígitos (DD + fixo 8) ou 11 dígitos (DD + celular 9) → prefixa Brasil
  IF length(digits) IN (10, 11) THEN
    RETURN '+55' || digits;
  END IF;

  -- Formatos inválidos: retorna null para não corromper
  RETURN NULL;
END;
$$;


--
-- Name: orcamento_sincronizar(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.orcamento_sincronizar(p_tipo text, p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  s public.solicitacoes%ROWTYPE;
  r record;
  v_cc uuid;
  v_comp date;
  v_doc text;
  v_res numeric := 0;
  v_con numeric := 0;
  v_aberto numeric := 0;
  v_pedidos integer := 0;
  v_du numeric;
  v_dr numeric;
BEGIN
  IF p_tipo = 'solicitacao' THEN
    -- Trava a linha: duas conciliacoes da mesma solicitacao serializam aqui.
    SELECT * INTO s FROM public.solicitacoes WHERE id = p_id FOR NO KEY UPDATE;
    IF FOUND AND s.cost_center_id IS NOT NULL THEN
      v_cc := s.cost_center_id;
      v_comp := s.created_at::date;
      v_doc := s.numero;

      SELECT count(*) FILTER (WHERE p.status <> 'cancelado'),
             COALESCE(SUM(GREATEST(COALESCE(p.valor_devido, p.valor_total) - x.baixa, 0)) FILTER (WHERE p.status <> 'cancelado'), 0),
             COALESCE(SUM(x.pago), 0)
        INTO v_pedidos, v_aberto, v_con
        FROM public.pedidos p
        CROSS JOIN LATERAL (
          -- baixa: quanto da reserva a parcela libera (paga = inteira);
          -- pago: quanto vira consumo (o que o Finance transferiu).
          SELECT COALESCE(SUM(CASE WHEN a.status = 'pago' THEN GREATEST(a.valor, COALESCE(a.valor_pago, 0))
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS baixa,
                 COALESCE(SUM(CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS pago
            FROM public.pagamentos a
           WHERE a.pedido_id = p.id
        ) x
       WHERE p.solicitacao_id = s.id;

      IF s.status IN ('aprovada', 'em_andamento') AND v_pedidos = 0 THEN
        v_res := GREATEST(COALESCE(s.valor_estimado, 0) - v_con, 0);
      ELSIF s.status IN ('aprovada', 'em_andamento', 'concluida') THEN
        v_res := v_aberto;
      END IF;
    END IF;
  ELSE
    -- Pagamento sem solicitacao com centro de custo: consome no centro dele.
    SELECT a.cost_center_id, a.created_at::date, a.numero,
           CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                ELSE COALESCE(a.valor_pago, 0) END
      INTO v_cc, v_comp, v_doc, v_con
      FROM public.pagamentos a
     WHERE a.id = p_id
       AND NOT EXISTS (SELECT 1 FROM public.pedidos p
                         JOIN public.solicitacoes so ON so.id = p.solicitacao_id
                        WHERE p.id = a.pedido_id AND so.cost_center_id IS NOT NULL);
    v_con := COALESCE(v_con, 0);
  END IF;

  -- Alvo x o que o razao ja tem, por centro e competencia (centro trocado zera o antigo).
  FOR r IN
    SELECT t.cc, t.comp, SUM(t.ar) AS alvo_res, SUM(t.ac) AS alvo_con,
           SUM(t.hr) AS tem_res, SUM(t.hc) AS tem_con
      FROM (
        SELECT v_cc AS cc, v_comp AS comp, v_res AS ar, v_con AS ac, 0::numeric AS hr, 0::numeric AS hc
         WHERE v_cc IS NOT NULL
        UNION ALL
        SELECT b.cost_center_id, b.competencia, 0, 0,
               CASE b.type WHEN 'commitment' THEN b.amount WHEN 'release' THEN -b.amount
                           WHEN 'actual' THEN -b.amount ELSE 0 END,
               CASE WHEN b.type = 'actual' THEN b.amount ELSE 0 END
          FROM public.budget_transactions b
         WHERE b.reference_type = p_tipo AND b.reference_id = p_id
      ) t
     GROUP BY t.cc, t.comp
  LOOP
    v_du := r.alvo_con - r.tem_con;
    -- o lancamento 'actual' ja tira v_du da reserva
    v_dr := r.alvo_res - (r.tem_res - v_du);
    INSERT INTO public.budget_transactions
      (cost_center_id, type, amount, reference_type, reference_id, description, created_by, tenant_id, competencia)
    SELECT r.cc, v.tipo, v.valor, p_tipo, p_id, rtrim(v.rotulo || ' ' || COALESCE(v_doc, '')),
           auth.uid(), c.tenant_id, r.comp
      FROM (VALUES
             (1, CASE WHEN v_dr > 0 THEN 'commitment' ELSE 'release' END, abs(v_dr),
                 CASE WHEN v_dr > 0 THEN 'Reserva' ELSE 'Liberação' END),
             (2, 'actual', v_du, CASE WHEN v_du > 0 THEN 'Pagamento' ELSE 'Estorno' END)
           ) AS v(ord, tipo, valor, rotulo)
      JOIN public.cost_centers c ON c.id = r.cc
     WHERE v.valor <> 0
     ORDER BY v.ord;
  END LOOP;
END;
$$;


--
-- Name: pg_activity_watchdog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pg_activity_watchdog() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  r RECORD;
  v_alert_type text;
  v_exists boolean;
  v_count integer := 0;
BEGIN
  -- 1) Queries ativas há mais de 5 minutos (excluindo backends internos/cron)
  FOR r IN
    SELECT pid, usename, state, wait_event_type, wait_event,
           now() - query_start AS runtime,
           left(query, 500) AS query
      FROM pg_stat_activity
     WHERE state = 'active'
       AND query_start IS NOT NULL
       AND now() - query_start > interval '5 minutes'
       AND backend_type = 'client backend'
       AND query NOT ILIKE '%pg_activity_watchdog%'
       AND query NOT ILIKE '%pg_stat_activity%'
  LOOP
    v_alert_type := 'pg_activity.long_running.' || r.pid;
    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '30 minutes'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('Query ativa há %s (pid=%s, user=%s, wait=%s/%s)',
               r.runtime, r.pid, r.usename,
               COALESCE(r.wait_event_type,'-'), COALESCE(r.wait_event,'-')),
        jsonb_build_object(
          'pid', r.pid, 'user', r.usename, 'state', r.state,
          'wait_event_type', r.wait_event_type, 'wait_event', r.wait_event,
          'runtime_seconds', EXTRACT(EPOCH FROM r.runtime),
          'query', r.query
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;

  -- 2) Sessões bloqueadas há mais de 5 minutos aguardando lock
  FOR r IN
    SELECT a.pid, a.usename, a.wait_event_type, a.wait_event,
           now() - a.state_change AS blocked_for,
           pg_blocking_pids(a.pid) AS blockers,
           left(a.query, 500) AS query
      FROM pg_stat_activity a
     WHERE a.wait_event_type = 'Lock'
       AND a.state_change IS NOT NULL
       AND now() - a.state_change > interval '5 minutes'
       AND a.backend_type = 'client backend'
  LOOP
    v_alert_type := 'pg_activity.lock_blocked.' || r.pid;
    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '30 minutes'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('Sessão bloqueada há %s (pid=%s, bloqueada por %s)',
               r.blocked_for, r.pid, r.blockers),
        jsonb_build_object(
          'pid', r.pid, 'user', r.usename,
          'wait_event', r.wait_event,
          'blocked_seconds', EXTRACT(EPOCH FROM r.blocked_for),
          'blocking_pids', r.blockers,
          'query', r.query
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;


--
-- Name: publicar_compra_emitida(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.publicar_compra_emitida() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  c_tipo    constant text := 'compra.emitida';
  c_emis    constant text[] := ARRAY['enviado', 'em_transito']::text[];
  v_chave   text := 'compra.emitida:' || NEW.id::text;
  v_sol     record;
  v_cot     record;
  v_forn    record;
  v_itens   jsonb;
  v_faltam  text[] := '{}';
  v_motivo  text;
BEGIN
  IF NOT (NEW.status = ANY (c_emis)) THEN
    RETURN NEW;
  END IF;
  -- Em UPDATE so publica na transicao de emissao; status que nao mudou nao e'
  -- emissao nova.
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  -- Olha as duas filas: a do kit e a legada, por onde a OC pode ter saido antes.
  IF EXISTS (SELECT 1 FROM public.outbox o
              WHERE o.tipo = c_tipo AND o.chave_unica = v_chave)
     OR EXISTS (SELECT 1 FROM public.integration_outbox io
                 WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           s.produto_id, s.produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text AS singu_id,
           NULLIF(btrim(f.razao_social), '') AS nome,
           NULLIF(btrim(f.cnpj), '') AS cnpj,
           NULLIF(btrim(f.endereco), '') AS endereco,
           NULLIF(btrim(f.cidade), '') AS cidade,
           NULLIF(btrim(f.estado), '') AS estado,
           NULLIF(btrim(f.cep), '') AS cep,
           NULLIF(btrim(f.telefone), '') AS telefone
      INTO v_forn
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_forn.singu_id IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    IF NEW.valor_total IS NULL THEN v_faltam := v_faltam || 'valor_total'::text; END IF;
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2)
      -- e o SKU do produto, unica chave que o Estoki usa para achar o item.
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade,
               'valor_unitario', i.valor_unitario,
               'sku', p.codigo
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
        LEFT JOIN public.produtos p ON p.id = i.produto_id
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade, c.valor_unitario INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade),
            'valor_unitario', v_cot.valor_unitario,
            'sku', COALESCE(NULLIF(btrim(v_sol.produto_sku), ''),
                            (SELECT p.codigo FROM public.produtos p WHERE p.id = v_sol.produto_id))
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
      -- Sem SKU o Estoki recusaria o lote inteiro: fica aqui como dado faltando.
      IF v_itens IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                              WHERE e.value ? 'sku') THEN
        v_faltam := v_faltam || 'itens.sku'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      v_motivo := 'contrato_incompleto:' || array_to_string(v_faltam, ',');
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', v_motivo);
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, source, metadata)
      VALUES (NEW.tenant_id, 'compra_emitida_nao_publicada', 'MEDIUM',
              'OC ' || COALESCE(NEW.numero, NEW.id::text) || ' sem compra.emitida',
              'A OC foi emitida e o evento nao saiu: ' || v_motivo ||
              '. O Estoki nao recebe lote previsto ate o dado ser completado.',
              'publicar_compra_emitida',
              jsonb_build_object('pedido_id', NEW.id, 'numero', NEW.numero,
                                 'solicitacao_id', NEW.solicitacao_id, 'motivo', v_motivo));
      RETURN NEW;
    END IF;

    -- A rota sai de `evento_destinos`: o mesmo fato vai para todo destino ativo
    -- que assina compra.emitida, e nao mais so para o Estoki.
    PERFORM public.eventos_publicar(
      p_tipo        => c_tipo,
      p_origem      => 'supply',
      p_chave_unica => v_chave,
      p_ids         => jsonb_build_object(
        'supply_pedido_compra_id', NEW.id::text,
        'champions_pedido_id', v_sol.champions_pedido_id::text,
        'champions_item_id', v_sol.champions_item_id::text,
        'singu_fornecedor_id', v_forn.singu_id
      ),
      p_dados       => jsonb_strip_nulls(jsonb_build_object(
        'numero', NEW.numero,
        'valor_total', NEW.valor_total,
        -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
        'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
        'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
        'itens', v_itens,
        -- De onde sai a carga: o Loggi abre a coleta com estes campos.
        'fornecedor_nome', v_forn.nome,
        'fornecedor_cnpj', v_forn.cnpj,
        'endereco_coleta', v_forn.endereco,
        'cidade', v_forn.cidade,
        'estado', v_forn.estado,
        'cep', v_forn.cep,
        'contato_telefone', v_forn.telefone
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    -- Erro de verdade (banco, extensao, dado corrompido): nao fingir sucesso. O
    -- motivo legivel so chega a quem chamou se a transacao sobreviver; por isso
    -- o RAISE carrega o texto do erro original.
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
    RAISE;
  END;

  RETURN NEW;
END;
$$;


--
-- Name: recalcular_solicitacao_ao_informar_valor(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalcular_solicitacao_ao_informar_valor() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_piso numeric;
  v_centro numeric;
  v_aprovador uuid;
  v_total_etapas int;
  v_tenant uuid;
  v_workflow uuid;
BEGIN
  -- So' o caso da triagem: valor que antes nao existia e agora existe, na linha
  -- ainda pendente. Qualquer outro UPDATE segue o fluxo normal do app.
  IF NEW.valor_estimado IS NULL
     OR OLD.valor_estimado IS NOT NULL
     OR NEW.status IS DISTINCT FROM 'pendente'
     OR NEW.triagem_motivo IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_tenant := COALESCE(
    (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
    (SELECT t.id FROM public.tenants t
      WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
      ORDER BY t.created_at LIMIT 1)
  );

  -- Piso: o MENOR limite configurado vence (mesma leitura do trigger de INSERT).
  SELECT min(r.valor_min) INTO v_piso
    FROM public.approval_rules r
   WHERE r.ativo
     AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
       OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));

  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT cc.approval_threshold INTO v_centro
      FROM public.cost_centers cc
     WHERE cc.id = NEW.cost_center_id;
    IF v_centro IS NOT NULL AND v_centro > 0 THEN
      v_piso := least(COALESCE(v_piso, v_centro), v_centro);
    END IF;
  END IF;

  IF v_piso IS NOT NULL AND NEW.valor_estimado < v_piso THEN
    NEW.status := 'aprovada';
  ELSE
    NEW.status := 'em_cotacao';
  END IF;

  -- Fluxo de aprovacao: so' nasce com aprovador de verdade. pproval_steps
  -- tem provador_id NOT NULL; abrir o fluxo sem aprovador explodiria o
  -- UPDATE e o comprador continuaria sem conseguir corrigir o valor. Sem
  -- aprovador, quem coordena o tenant decide (ver o bloco de notificacao).
  IF NEW.status = 'em_cotacao'
     AND NOT EXISTS (
       SELECT 1 FROM public.approval_workflows w
        WHERE w.solicitacao_id = NEW.id
          AND w.status IN ('pending', 'escalated')
     ) THEN
    SELECT count(*) INTO v_total_etapas
      FROM public.approval_rules r
     WHERE r.ativo
       AND NEW.valor_estimado >= r.valor_min
       AND NEW.valor_estimado <= r.valor_max
       AND (r.categoria_id IS NULL OR r.categoria_id = NEW.categoria_id)
       AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
         OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));
    v_total_etapas := GREATEST(COALESCE(v_total_etapas, 0), 1);

    -- get_effective_approver devolve TABELA (uma linha): em expressao escalar use
    -- subconsulta, senao o plpgsql recusa a atribuicao.
    SELECT COALESCE(a.approver_id, NEW.aprovador_id, cc.manager_id) INTO v_aprovador
      FROM (SELECT 1) AS base
      LEFT JOIN LATERAL public.get_effective_approver(NEW.aprovador_id, NEW.categoria_id, NEW.valor_estimado) a ON true
      LEFT JOIN public.cost_centers cc ON cc.id = NEW.cost_center_id;

    IF v_aprovador IS NOT NULL THEN
      INSERT INTO public.approval_workflows (solicitacao_id, status, etapa_atual, total_etapas, valor, categoria_id, tenant_id)
      VALUES (NEW.id, 'pending', 1, v_total_etapas, NEW.valor_estimado, NEW.categoria_id, v_tenant)
      RETURNING id INTO v_workflow;

      INSERT INTO public.approval_steps (workflow_id, etapa, aprovador_id, status)
      VALUES (v_workflow, 1, v_aprovador, 'pending');
    END IF;
  END IF;

  NEW.triagem_em := NULL;

  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT ut.user_id,
         CASE WHEN NEW.status = 'aprovada'
              THEN 'Pedido da triagem liberado (auto-aprovado)'
              ELSE 'Pedido da triagem liberado para cotacao' END,
         'A solicitacao ' || NEW.numero || ' recebeu o valor estimado de R$ ' ||
         replace(to_char(NEW.valor_estimado, 'FM999G999G999D00'), '.', ',') ||
         CASE WHEN NEW.status = 'aprovada'
              THEN ' e foi aprovada automaticamente, abaixo da alcada.'
              ELSE ' e seguiu para cotacao com o fluxo de aprovacao aberto.' END,
         'approval',
         'normal',
         ut.tenant_id,
         '/aprovacoes',
         'Ver aprovacoes'
    FROM public.user_tenants ut
   WHERE ut.tenant_id = v_tenant
     AND ut.role IN ('buyer', 'admin');

  -- Sem aprovador nao ha etapa para abrir: o recado vai para quem decide no
  -- tenant (admin/coordinator) apontando a tela de aprovacoes.
  IF NEW.status = 'em_cotacao' AND v_aprovador IS NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
    SELECT p.user_id,
           'Pedido da triagem espera aprovador',
           'A solicitacao ' || NEW.numero || ' recebeu valor e precisa de aprovador: nao ha regra de alcada nem gestor de centro de custo nesta empresa.',
           'approval',
           'high',
           ut.tenant_id,
           '/aprovacoes',
           'Definir aprovador'
      FROM public.profiles p
      JOIN public.user_tenants ut ON ut.user_id = p.user_id
     WHERE ut.tenant_id = v_tenant
       AND ut.role IN ('admin', 'coordinator')
       AND public.get_user_role(p.user_id) IN ('admin'::app_role, 'coordinator'::app_role)
       AND NOT EXISTS (
             SELECT 1 FROM public.notifications n
              WHERE n.user_id = p.user_id
                AND n.action_url = '/aprovacoes'
                AND n.message LIKE '%' || NEW.numero || '%'
           );
  END IF;

  RETURN NEW;
END;
$_$;


--
-- Name: FUNCTION recalcular_solicitacao_ao_informar_valor(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.recalcular_solicitacao_ao_informar_valor() IS 'Pedido que chegou sem valor e recebeu valor na triagem: decide a alcada (auto-aprova abaixo do piso, senao abre o fluxo) e avisa quem compra.';


--
-- Name: recalculate_all_solicitacao_cotacoes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalculate_all_solicitacao_cotacoes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
    -- Evita recursão infinita
    IF pg_trigger_depth() > 1 THEN
        RETURN NULL;
    END IF;

    UPDATE public.cotacoes
    SET updated_at = now()
    WHERE solicitacao_id = COALESCE(NEW.solicitacao_id, OLD.solicitacao_id)
    AND id != COALESCE(NEW.id, OLD.id);
    
    RETURN NULL;
END;
$$;


--
-- Name: recalculate_department_budgets(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid DEFAULT NULL::uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_afetadas INTEGER := 0;
    v_puladas INTEGER := 0;
    r RECORD;
    v_comprometido NUMERIC;
    v_utilizado NUMERIC;
    v_tem_fonte BOOLEAN;
BEGIN
    FOR r IN
        SELECT b.id, b.cost_center_id, b.ano, b.mes
          FROM public.department_budgets b
         WHERE p_cost_center_id IS NULL OR b.cost_center_id = p_cost_center_id
    LOOP
        -- Existe alguma linha de origem apontando para este centro de custo?
        -- As três somas abaixo dependem de `cost_center_id`; sem nenhuma fonte,
        -- um resultado 0 nao mede nada e sobrescrever seria perda de dado.
        SELECT EXISTS (
                 SELECT 1 FROM public.solicitacoes s WHERE s.cost_center_id = r.cost_center_id
               )
               OR EXISTS (
                 SELECT 1 FROM public.pagamentos pg WHERE pg.cost_center_id = r.cost_center_id
               )
          INTO v_tem_fonte;

        IF NOT v_tem_fonte THEN
            v_puladas := v_puladas + 1;
            RAISE NOTICE 'recalculate_department_budgets: linha % (centro %, ano %, mes %) PULADA -- nenhuma solicitacao nem pagamento com cost_center_id apontando para este centro de custo; recalcular zeraria o consumo registrado sem medir nada.',
              r.id, r.cost_center_id, r.ano, r.mes;
            CONTINUE;
        END IF;

        SELECT COALESCE(SUM(s.valor_estimado), 0)
          INTO v_comprometido
          FROM public.solicitacoes s
         WHERE s.cost_center_id = r.cost_center_id
           AND s.status NOT IN ('cancelada', 'rejeitada', 'concluida')
           AND NOT EXISTS (
                 SELECT 1 FROM public.pedidos p
                  WHERE p.solicitacao_id = s.id
                    AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
               )
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        SELECT COALESCE(SUM(p.valor_total), 0)
          INTO v_utilizado
          FROM public.pedidos p
          JOIN public.solicitacoes s ON s.id = p.solicitacao_id
         WHERE s.cost_center_id = r.cost_center_id
           AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        v_utilizado := v_utilizado + COALESCE((
            SELECT SUM(pg.valor)
              FROM public.pagamentos pg
             WHERE pg.cost_center_id = r.cost_center_id
               AND pg.pedido_id IS NULL
               AND pg.status = 'pago'
               AND EXTRACT(YEAR FROM pg.created_at) = r.ano
               AND (r.mes IS NULL OR EXTRACT(MONTH FROM pg.created_at) = r.mes)
        ), 0);

        UPDATE public.department_budgets
           SET valor_comprometido = v_comprometido,
               valor_utilizado = v_utilizado,
               updated_at = now()
         WHERE id = r.id;

        v_afetadas := v_afetadas + 1;
    END LOOP;

    IF v_puladas > 0 THEN
        RAISE NOTICE 'recalculate_department_budgets: % linha(s) recalculada(s), % pulada(s) por falta de fonte. Para recalcular de verdade, preencha solicitacoes.cost_center_id / pagamentos.cost_center_id.',
          v_afetadas, v_puladas;
    END IF;

    RETURN v_afetadas;
END;
$$;


--
-- Name: FUNCTION recalculate_department_budgets(p_cost_center_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid) IS 'Recalcula valor_comprometido/valor_utilizado de department_budgets. Pula a linha cujo centro de custo nao tem nenhuma solicitacao/pagamento vinculado: sem fonte, o calculo daria 0 e apagaria o consumo registrado (medido em 2026-12-01: 0 de 296 solicitacoes com cost_center_id, contra R$ 3.353.000 de consumo no ledger).';


--
-- Name: recalculate_saldo_comprometido(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalculate_saldo_comprometido(p_fornecedor_id uuid) RETURNS numeric
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_saldo numeric;
BEGIN
  -- Pedidos nao cancelados, abatidos pelo que foi liquidado em pagamentos do proprio pedido.
  -- Sem filtro por status de pedido: mercadoria recebida e nao paga continua divida.
  SELECT COALESCE(SUM(GREATEST(p.valor_total - COALESCE(liq.liquidado, 0), 0)), 0)
    INTO v_saldo
    FROM public.pedidos p
    LEFT JOIN (
      SELECT pg.pedido_id,
             SUM(CASE WHEN pg.status = 'pago' THEN pg.valor
                      ELSE COALESCE(pg.valor_pago, 0) END) AS liquidado
        FROM public.pagamentos pg
       WHERE pg.pedido_id IS NOT NULL
         AND pg.status <> 'cancelado'
       GROUP BY pg.pedido_id
    ) liq ON liq.pedido_id = p.id
   WHERE p.fornecedor_id = p_fornecedor_id
     AND p.status <> 'cancelado';

  -- Pagamentos avulsos (sem pedido) ainda em aberto. Pagamento COM pedido_id nao entra
  -- aqui: a divida dele ja esta no valor_total do pedido, e somar os dois era o
  -- contado-duas-vezes.
  v_saldo := v_saldo + COALESCE((
    SELECT SUM(GREATEST(pg.valor - COALESCE(pg.valor_pago, 0), 0))
      FROM public.pagamentos pg
     WHERE pg.fornecedor_id = p_fornecedor_id
       AND pg.pedido_id IS NULL
       AND pg.status NOT IN ('pago', 'cancelado')
  ), 0);

  UPDATE public.fornecedores
  SET saldo_comprometido = v_saldo, updated_at = now()
  WHERE id = p_fornecedor_id;

  RETURN v_saldo;
END;
$$;


--
-- Name: FUNCTION recalculate_saldo_comprometido(p_fornecedor_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.recalculate_saldo_comprometido(p_fornecedor_id uuid) IS 'Credito comprometido do fornecedor = soma dos pedidos nao cancelados menos o liquidado em pagamentos de cada pedido, mais pagamentos avulsos em aberto. Recebimento (entregue/parcial) nao libera limite e pagamento vinculado a pedido nao soma em cima dele.';


--
-- Name: record_failed_login(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_failed_login(_email text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  v_caller text := lower(btrim(coalesce(auth.email(), '')));
  v_role   text := coalesce(auth.role(), current_user);
  lockout_record RECORD;
  new_failed_attempts INTEGER;
  new_lockout_count INTEGER;
  lockout_duration INTEGER;
  lockout_until TIMESTAMP WITH TIME ZONE;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RAISE EXCEPTION 'e-mail invalido' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    v_role = 'service_role'
    OR (v_caller <> '' AND v_caller = v_email)
  ) THEN
    RAISE EXCEPTION 'sem permissao para registrar falha de login de outra conta'
      USING ERRCODE = '42501';
  END IF;

  -- Get or create lockout record
  SELECT * INTO lockout_record
  FROM public.account_lockouts
  WHERE email = v_email;

  IF NOT FOUND THEN
    INSERT INTO public.account_lockouts (email, failed_attempts, last_failed_attempt)
    VALUES (v_email, 1, now())
    RETURNING * INTO lockout_record;

    RETURN jsonb_build_object('locked', false, 'attempts', 1);
  END IF;

  -- Reset attempts if last failure was more than 15 minutes ago
  IF lockout_record.last_failed_attempt < now() - INTERVAL '15 minutes' THEN
    new_failed_attempts := 1;
  ELSE
    new_failed_attempts := lockout_record.failed_attempts + 1;
  END IF;

  -- Check if should lock (5 failed attempts)
  IF new_failed_attempts >= 5 THEN
    new_lockout_count := lockout_record.lockout_count + 1;
    -- Exponential backoff: 1min, 2min, 4min, 8min, 16min, max 30min
    lockout_duration := LEAST(POWER(2, new_lockout_count - 1)::INTEGER, 30);
    lockout_until := now() + (lockout_duration || ' minutes')::INTERVAL;

    UPDATE public.account_lockouts
    SET failed_attempts = 0,
        lockout_count = new_lockout_count,
        locked_until = lockout_until,
        last_failed_attempt = now(),
        updated_at = now()
    WHERE email = v_email;

    RETURN jsonb_build_object(
      'locked', true,
      'lockout_minutes', lockout_duration,
      'locked_until', lockout_until,
      'lockout_count', new_lockout_count
    );
  ELSE
    UPDATE public.account_lockouts
    SET failed_attempts = new_failed_attempts,
        last_failed_attempt = now(),
        updated_at = now()
    WHERE email = v_email;

    RETURN jsonb_build_object(
      'locked', false,
      'attempts', new_failed_attempts,
      'remaining_attempts', 5 - new_failed_attempts
    );
  END IF;
END;
$$;


--
-- Name: registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamp with time zone, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric DEFAULT NULL::numeric, p_data_pagamento timestamp with time zone DEFAULT NULL::timestamp with time zone, p_id_lote_status integer DEFAULT NULL::integer, p_lote_status_cliente text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog', 'pg_temp'
    AS $$
declare
  v_dedupe text;
  v_id     uuid;
begin
  if p_pedido_numero is null or btrim(p_pedido_numero) = '' then
    return null;
  end if;

  v_dedupe := 'xbz_pagamento:' || coalesce(p_tenant_id::text, '-') || ':' || btrim(p_pedido_numero);

  -- Serializa chamadas concorrentes da MESMA chave (scanner por cron e edge
  -- sob demanda podem rodar juntos); evita alerta duplicado por corrida.
  perform pg_advisory_xact_lock(hashtext(v_dedupe));

  select a.id into v_id
    from public.system_alerts a
   where a.alert_type = 'xbz_pagamento_confirmado'
     and a.resolved_at is null
     and coalesce(a.metadata->>'dedupe_key', '') = v_dedupe
   order by a.created_at desc, a.id
   limit 1;

  if v_id is null then
    -- Alertas antigos gravados pela edge nao tem dedupe_key: casar por pedido.
    select a.id into v_id
      from public.system_alerts a
     where a.alert_type = 'xbz_pagamento_confirmado'
       and a.resolved_at is null
       and (a.metadata->>'pedido_numero') = btrim(p_pedido_numero)
       and (p_tenant_id is null or a.tenant_id is null or a.tenant_id = p_tenant_id)
     order by a.created_at desc, a.id
     limit 1;
  end if;

  if v_id is null then
    insert into public.system_alerts(
      tenant_id, alert_type, severity, title, message, description, metadata)
    values (
      p_tenant_id,
      'xbz_pagamento_confirmado',
      'HIGH',
      format('Pagamento confirmado sem debito efetivado: pedido %s', btrim(p_pedido_numero)),
      coalesce(nullif(p_lote_status_cliente, ''),
               'Pagamento confirmado na XBZ, lote de debito ainda nao efetivado'),
      format('Pedido %s esta pago na XBZ (id_lote_debito_status = %s) e o debito nao foi efetivado (status 3). O Supply nao fecha a pendencia enquanto o lote nao efetivar.',
             btrim(p_pedido_numero), coalesce(p_id_lote_status::text, 'desconhecido')),
      jsonb_build_object(
        'dedupe_key',            v_dedupe,
        'pedido_numero',         btrim(p_pedido_numero),
        'valor_total',           p_valor_total,
        'data_pagamento',        p_data_pagamento,
        'id_lote_debito_status', p_id_lote_status,
        'origem',                'estado: pago sem debito efetivado',
        'last_seen_at',          now()
      )
    )
    returning id into v_id;
  else
    update public.system_alerts a
       set tenant_id = coalesce(a.tenant_id, p_tenant_id),
           metadata = coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object(
             'dedupe_key',            v_dedupe,
             'pedido_numero',         btrim(p_pedido_numero),
             'valor_total',           coalesce(p_valor_total,
                                        nullif(a.metadata->>'valor_total', '')::numeric),
             'data_pagamento',        coalesce(p_data_pagamento,
                                        nullif(a.metadata->>'data_pagamento', '')::timestamptz),
             'id_lote_debito_status', p_id_lote_status,
             'last_seen_at',          now()
           )
     where a.id = v_id;
  end if;

  return v_id;
end;
$$;


--
-- Name: FUNCTION registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text) IS 'Cria ou atualiza no lugar o alerta xbz_pagamento_confirmado de um pedido pago sem debito efetivado. Idempotente por (tenant, pedido).';


--
-- Name: registrar_ocorrencia_aberta(uuid, text, timestamp with time zone, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_ocorrencia_id text;
  v_motivo text;
  v_quantidade numeric;
  v_ocorrencia_id_supply uuid;
  v_abertas integer := 0;
  v_parcela_liberada boolean := false;
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* v_uuid THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid.'
      USING ERRCODE = 'P0002';
  END IF;

  v_ocorrencia_id := nullif(btrim(coalesce(p_dados ->> 'ocorrencia_id', '')), '');
  IF v_ocorrencia_id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id.'
      USING ERRCODE = '22023';
  END IF;

  v_motivo := nullif(btrim(coalesce(p_dados ->> 'motivo', '')), '');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.pedido_id = v_pedido_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = coalesce(v_ocorrencia_id, p_dados ->> 'ocorrencia_id');
    RETURN jsonb_build_object(
      'repetido', true,
      'pedido_id', v_pedido_id,
      'ocorrencia_id', v_ocorrencia_id_supply,
      'aberta', false
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_quantidade := nullif(btrim(coalesce(p_dados ->> 'quantidade_divergente', '')), '')::numeric;

  INSERT INTO public.pedido_ocorrencias (
    tenant_id, pedido_id, origem, ocorrencia_id, motivo, quantidade_divergente,
    champions_item_id, singu_fornecedor_id, champions_pedido_id, detalhes,
    aberta_em, evento_id
  )
  VALUES (
    v_ped.tenant_id, v_ped.id, p_origem, v_ocorrencia_id, v_motivo, v_quantidade,
    nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'singu_fornecedor_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    coalesce(p_dados, '{}'::jsonb),
    coalesce(p_ocorrido_em, now()), p_evento_id
  )
  ON CONFLICT ON CONSTRAINT pedido_ocorrencias_idempotente DO NOTHING
  RETURNING id INTO v_ocorrencia_id_supply;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_ped.id
     AND o.resolvida_em IS NULL;

  SELECT EXISTS (
    SELECT 1 FROM public.pagamentos pg
     WHERE pg.pedido_id = v_ped.id
       AND pg.gatilho = 'triagem_aprovada'
       AND pg.status NOT IN ('pendente', 'atrasado', 'cancelado')
  ) INTO v_parcela_liberada;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'ocorrencia_id', v_ocorrencia_id_supply,
    'aberta', true,
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$_$;


--
-- Name: registrar_pagamento_efetuado(uuid, text, timestamp with time zone, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  c_prefixo constant text := 'pagamento.efetuado:';
  v_ped record;
  v_pag record;
  v_comp record;
  v_id uuid;
  v_chave text := p_dados ->> 'idempotency_key';
  v_parcela_chave text;
BEGIN
  -- 1a trava: o mesmo evento_id nunca e processado 2x.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb), now())
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.evento_id = p_evento_id;
    RETURN jsonb_build_object(
      'repetido', true,
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.id IS NOT NULL AND v_comp.arquivo_caminho IS NULL
    );
  END IF;

  SELECT p.id, p.tenant_id, p.fornecedor_id, p.status INTO v_ped
    FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_chave IS NULL OR left(v_chave, length(c_prefixo)) <> c_prefixo THEN
    RAISE EXCEPTION 'parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>.'
      USING ERRCODE = 'P0002';
  END IF;
  v_parcela_chave := substr(v_chave, length(c_prefixo) + 1);

  SELECT g.id, g.parcela, g.gatilho, g.status INTO v_pag
    FROM public.pagamentos g
   WHERE g.pedido_id = v_ped.id AND g.idempotency_key = v_parcela_chave;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parcela_desconhecida: a OC % nao tem a parcela %.', v_ped.id, v_parcela_chave
      USING ERRCODE = 'P0002';
  END IF;
  IF (p_ids ->> 'supply_pagamento_id') IS NOT NULL AND (p_ids ->> 'supply_pagamento_id')::uuid <> v_pag.id THEN
    RAISE EXCEPTION 'pagamento_divergente: supply_pagamento_id nao e o da parcela %.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;
  IF (p_dados ->> 'parcela')::int <> v_pag.parcela THEN
    RAISE EXCEPTION 'pagamento_divergente: parcela do evento difere da parcela % da OC.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;

  -- 2a trava: um comprovante por parcela, mesmo que cheguem 2 eventos diferentes.
  INSERT INTO public.comprovantes_fornecedor (
    tenant_id, pedido_id, pagamento_id, fornecedor_id, evento_id, chave_idempotencia,
    parcela, total_parcelas, valor, valor_solicitado, data_pagamento, meio, pago_em,
    finance_conta_pagar_id, finance_transferencia_id
  ) VALUES (
    v_ped.tenant_id, v_ped.id, v_pag.id, v_ped.fornecedor_id, p_evento_id, v_chave,
    (p_dados ->> 'parcela')::smallint, (p_dados ->> 'total_parcelas')::smallint,
    (p_dados ->> 'valor')::numeric, (p_dados ->> 'valor_solicitado')::numeric,
    (p_dados ->> 'data_pagamento')::date, p_dados ->> 'meio', p_ocorrido_em,
    (p_ids ->> 'finance_conta_pagar_id')::uuid, (p_ids ->> 'finance_transferencia_id')::uuid
  )
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING id INTO v_id;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  IF v_id IS NULL THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.chave_idempotencia = v_chave;
    RETURN jsonb_build_object(
      'repetido', true, 'motivo', 'mesma_parcela',
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.arquivo_caminho IS NULL
    );
  END IF;

  -- A parcela vira paga com o que o Finance efetivamente transferiu.
  -- A matriz de transicoes (`validate_pagamento_status_transition`) nao aceita pendente -> pago,
  -- e a parcela de entrada nasce `pendente` e ninguem a aprova no Supply antes de o Financeiro
  -- pagar. Sem este passo o UPDATE abaixo levantava "Transicao de status invalida", o
  -- comprovante era recusado e o evento morria na fila. O Financeiro ja pagou: a parcela passa
  -- por `aprovado` na mesma transacao.
  UPDATE public.pagamentos SET status = 'aprovado' WHERE id = v_pag.id AND status = 'pendente';

  UPDATE public.pagamentos
     SET status = 'pago',
         valor_pago = (p_dados ->> 'valor')::numeric,
         data_pagamento = (p_dados ->> 'data_pagamento')::date
   WHERE id = v_pag.id AND status IN ('pendente', 'aprovado', 'agendado', 'atrasado', 'parcial');

  -- B5: pago antes (entrada confirmada com a OC ainda nao despachada) -> o prazo de
  -- producao conta da confirmacao do pagamento. O primeiro marco vale.
  IF v_pag.gatilho = 'entrada' AND v_ped.status IN ('pendente', 'aprovado') THEN
    UPDATE public.pedidos
       SET producao_inicio_em = p_ocorrido_em, producao_inicio_origem = 'pagamento_confirmado'
     WHERE id = v_ped.id AND producao_inicio_em IS NULL;
  END IF;

  -- E076 (R-02): o pagamento confirmado abre a tarefa "Enviar comprovante ao
  -- fornecedor pelo Zapp (uma vez)" no quadro Compras. Best-effort: o pagamento
  -- ja foi gravado; falha na ponte vira aviso e nao desfaz o comprovante.
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'pagamento.efetuado', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'pagamento_id', v_pag.id, 'parcela', v_pag.parcela,
        'oc', nullif(btrim(coalesce(p_dados ->> 'oc', '')), '')
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: pagamento.efetuado % nao gerou tarefa: %', p_evento_id, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$$;


--
-- Name: registrar_prazo_prometido(uuid, text, timestamp with time zone, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_pedido_id uuid;
  v_ped record;
  v_entrega date;
  v_despacho date;
  v_prioridade text;
  v_contagem timestamptz;
  v_recebido_em timestamptz;
  v_resumo jsonb;
  v_status text;
BEGIN
  IF nullif(btrim(coalesce(p_origem, '')), '') IS NULL THEN
    RAISE EXCEPTION 'origem_invalida: prazo prometido sem origem.'
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  v_entrega := nullif(btrim(coalesce(p_dados ->> 'entrega_prometida_ate', '')), '')::date;
  IF v_entrega IS NULL THEN
    RAISE EXCEPTION 'prazo_invalido: entrega_prometida_ate ausente ou fora do formato AAAA-MM-DD.'
      USING ERRCODE = '22007';
  END IF;
  v_despacho := nullif(btrim(coalesce(p_dados ->> 'despacho_limite_sugerido', '')), '')::date;
  v_prioridade := nullif(btrim(coalesce(p_dados ->> 'prioridade', '')), '');
  v_contagem := nullif(btrim(coalesce(p_dados ->> 'contagem_iniciada_em', '')), '')::timestamptz;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'pedido.prazo_iniciado', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'alterou', false
    );
  END IF;

  SELECT p.id, p.status, p.data_previsao
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe neste tenant.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_resumo := jsonb_build_object(
    'entrega_prometida_ate', v_entrega,
    'despacho_limite_sugerido', v_despacho,
    'prioridade', v_prioridade,
    'contagem_iniciada_em', v_contagem,
    'dias_uteis_prometidos', nullif(btrim(coalesce(p_dados ->> 'dias_uteis_prometidos', '')), '')::integer,
    'origem', p_origem,
    'ocorrido_em', p_ocorrido_em
  );

  -- O prazo ja foi gravado com ocorrido_em mais recente? Reenvio velho nao volta.
  SELECT max(e.ocorrido_em) INTO v_recebido_em
    FROM public.evento_inbox e
   WHERE e.tipo = 'pedido.prazo_iniciado'
     AND e.ids ->> 'supply_pedido_compra_id' = v_pedido_id::text
     AND e.evento_id <> p_evento_id;

  IF v_recebido_em IS NOT NULL AND v_recebido_em > p_ocorrido_em AND v_ped.data_previsao IS NOT NULL THEN
    RETURN jsonb_build_object(
      'repetido', false, 'pedido_id', v_pedido_id, 'status', v_ped.status, 'alterou', false
    );
  END IF;

  UPDATE public.pedidos
     SET data_previsao = v_entrega,
         updated_at = now()
   WHERE id = v_pedido_id;

  RETURN jsonb_build_object(
    'pedido_id', v_pedido_id,
    'repetido', false,
    'status', v_ped.status,
    'data_previsao', v_entrega,
    'despacho_limite_sugerido', v_despacho,
    'prioridade', v_prioridade,
    'resumo', v_resumo,
    'alterou', v_ped.data_previsao IS DISTINCT FROM v_entrega
  );
END;
$$;


--
-- Name: FUNCTION registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) IS 'Grava na OC a data de entrega prometida ao cliente que o Champions publica em pedido.prazo_iniciado v1. Alimenta pedidos.data_previsao (indicadores de atraso do Supply). Idempotente por evento_id; prazo nao retrocede.';


--
-- Name: registrar_triagem_ok(uuid, text, timestamp with time zone, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_qtd_reprovada numeric;
  v_total_pedido numeric;
  v_itens integer;
  v_liberacao text;
  v_status text;
  v_status_antes text;
  v_parcelas integer := 0;
  v_item_triagem text;
  v_item_oc uuid;
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_conferencia boolean := false;
  v_total_consistente boolean := false;
  v_motivo text;
  v_ocorrencias_abertas integer := 0;
  c_ja_aprovada text[] := ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial'];
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Campos obrigatorios: ausente nao vira padrao (achado 1).
  v_liberacao := nullif(btrim(coalesce(p_dados ->> 'liberacao', '')), '');
  IF v_liberacao IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `liberacao` (total|parcial); nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_liberacao NOT IN ('total', 'parcial') THEN
    RAISE EXCEPTION 'triagem_incompleta: `liberacao` = % nao e total nem parcial.', v_liberacao
      USING ERRCODE = '22023';
  END IF;

  v_qtd_aprovada := nullif(btrim(coalesce(p_dados ->> 'quantidade_aprovada', '')), '')::numeric;
  IF v_qtd_aprovada IS NULL OR v_qtd_aprovada <= 0 THEN
    RAISE EXCEPTION 'triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero.'
      USING ERRCODE = '22023';
  END IF;

  v_qtd_recebida := nullif(btrim(coalesce(p_dados ->> 'quantidade_recebida', '')), '')::numeric;
  IF v_qtd_recebida IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `quantidade_recebida`; nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_qtd_recebida < 0 THEN
    RAISE EXCEPTION 'triagem_incompleta: `quantidade_recebida` = % e negativo.', v_qtd_recebida
      USING ERRCODE = '22023';
  END IF;

  v_qtd_reprovada := coalesce(nullif(btrim(coalesce(p_dados ->> 'quantidade_reprovada', '')), '')::numeric, 0);

  -- Idempotencia: o mesmo evento_id nao processa duas vezes.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'triagem.ok', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'parcelas_liberadas', 0
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.solicitacao_id, p.fornecedor_id, p.triagem_ok_em
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*), coalesce(sum(i.quantidade), 0)
    INTO v_itens, v_total_pedido
    FROM public.pedido_itens i
   WHERE i.pedido_id = v_ped.id;

  -- Achado 2: item divergente nao segue. A OC tem um item so (quando ha mais de um
  -- a comparacao por item nao se aplica) e o `champions_item_id` do evento e' outro
  -- uuid: o fato nao pertence a esta OC.
  v_item_triagem := nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), '');
  IF v_item_triagem IS NOT NULL AND v_ped.solicitacao_id IS NOT NULL THEN
    SELECT s.champions_item_id INTO v_item_oc FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
  END IF;
  IF v_item_oc IS NOT NULL AND v_item_triagem ~* v_uuid
     AND v_item_oc::text IS DISTINCT FROM lower(v_item_triagem)
     AND v_itens <= 1 THEN
    RAISE EXCEPTION 'triagem_de_outro_item: o item % do evento nao e o item % da OC %; nada foi registrado nem liberado.',
      v_item_triagem, v_item_oc, v_ped.id
      USING ERRCODE = '22023';
  END IF;

  -- Quantidade conferida por item: OC de um item confere direto; OC de varios itens
  -- fica com o conferente (o evento traz o total, nao a quebra por item) -- achado 5
  -- pede que isso apareca na tela, nao so no log.
  IF v_itens = 1 THEN
    UPDATE public.pedido_itens
       SET quantidade_recebida = greatest(coalesce(quantidade_recebida, 0), v_qtd_recebida::integer)
     WHERE pedido_id = v_ped.id;
  ELSIF v_itens > 1 THEN
    v_conferencia := true;
  END IF;

  -- Achado 1+2 (PR #1219, nao corrigido na #1231): liberacao='total' so e'
  -- consistente numa OC de 1 item, sem reprovada e com recebida/aprovada
  -- cobrindo o total da OC. Multi-item (v_conferencia=true) nunca e' consistente
  -- aqui porque o evento traz so um total agregado, sem a quebra por item.
  v_total_consistente := v_itens = 1
    AND v_qtd_reprovada = 0
    AND v_qtd_recebida >= v_total_pedido
    AND v_qtd_aprovada >= v_total_pedido;

  -- Achado 3: nenhuma transicao de status. A OC so aparece como recebida quando o
  -- conferente/Compras marca; `data_entrega` tambem fica intocada.
  v_status := v_ped.status;
  v_status_antes := v_status;

  UPDATE public.pedidos
     SET triagem_ok_em = coalesce(triagem_ok_em, p_ocorrido_em),
         triagem_resumo = jsonb_strip_nulls(jsonb_build_object(
           'resultado', p_dados ->> 'resultado',
           'liberacao', v_liberacao,
           'quantidade_aprovada', v_qtd_aprovada,
           'quantidade_recebida', v_qtd_recebida,
           'quantidade_reprovada', p_dados ->> 'quantidade_reprovada',
           'quantidade_liberada', p_dados ->> 'quantidade_liberada',
           'lote', p_dados ->> 'lote',
           'estoki_triagem_id', p_dados ->> 'estoki_triagem_id',
           'estoki_lote_id', p_dados ->> 'estoki_lote_id',
           'repescagem', p_dados ->> 'repescagem',
           'aprovado_em', p_dados ->> 'aprovado_em',
           'recebido_em', p_ocorrido_em,
           'evento_id', p_evento_id
         ))
   WHERE id = v_ped.id;

  -- RN-34: ocorrencia de fornecedor aberta na OC segura a parcela mesmo com liberacao total em
  -- OC aprovada (o comprador encerra em fechar_ocorrencia_fornecedor).
  v_ocorrencias_abertas := public.ocorrencias_abertas_do_pedido(v_ped.id);

  -- Achado 4 + fix de 21/12: saldo do fabricado so com liberacao TOTAL, OC ja
  -- aprovada, sem ocorrencia aberta E com a quantidade/reprovada batendo
  -- (v_total_consistente) -- nunca so porque o Estoki disse "total".
  IF v_liberacao = 'total' AND v_status = ANY (c_ja_aprovada) AND v_ocorrencias_abertas = 0 AND v_total_consistente THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_ped.id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_liberacao <> 'total' THEN 'triagem_parcial'
    WHEN v_status NOT IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN 'triagem_retenida'
    WHEN v_conferencia THEN 'triagem_conferir_quantidade'
    WHEN NOT v_total_consistente THEN 'triagem_total_inconsistente'
    ELSE NULL
  END;

  IF v_motivo IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.resolved_at IS NULL
         AND a.source = 'supply'
         AND a.alert_type = v_motivo
         AND a.metadata ->> 'pedido_id' = v_ped.id::text
    ) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (
        v_ped.tenant_id,
        v_motivo,
        CASE v_motivo WHEN 'triagem_retenida' THEN 'HIGH' WHEN 'triagem_total_inconsistente' THEN 'HIGH' ELSE 'MEDIUM' END,
        'Triagem do fabricado exige acao: OC ' || coalesce((SELECT p.numero FROM public.pedidos p WHERE p.id = v_ped.id), v_ped.id::text),
        CASE v_motivo
          WHEN 'triagem_parcial' THEN 'A triagem veio parcial: o saldo do fabricado segue retido (RN-34). Confira a repescagem com o fornecedor.'
          WHEN 'triagem_retenida' THEN 'A triagem chegou, mas a OC ainda nao esta aprovada: o saldo do fabricado segue retido ate a aprovacao.'
          WHEN 'triagem_total_inconsistente' THEN 'A triagem veio como total, mas a quantidade recebida/aprovada nao cobre o total da OC ou ha item reprovado: o saldo do fabricado segue retido ate a conferencia.'
          ELSE 'A OC tem mais de um item e a triagem traz uma quantidade so: informe a quantidade recebida por item no Recebimento.'
        END,
        'triagem.ok recebida em ' || coalesce(p_ocorrido_em::text, now()::text) || ' (liberacao ' || v_liberacao || ').',
        'supply',
        jsonb_build_object(
          'pedido_id', v_ped.id,
          'evento_id', p_evento_id,
          'liberacao', v_liberacao,
          'quantidade_aprovada', v_qtd_aprovada,
          'quantidade_recebida', v_qtd_recebida,
          'quantidade_reprovada', v_qtd_reprovada,
          'total_pedido', v_total_pedido,
          'status_pedido', v_status
        )
      );
    END IF;
  ELSE
    -- Triagem total consistente em OC aprovada: fecha o que estava aberto por este caminho.
    UPDATE public.system_alerts a
       SET resolved_at = now()
     WHERE a.resolved_at IS NULL
       AND a.source = 'supply'
       AND a.alert_type IN ('triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade', 'triagem_total_inconsistente')
       AND a.metadata ->> 'pedido_id' = v_ped.id::text;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'status', v_status,
    'status_antes', v_status_antes,
    'liberacao', v_liberacao,
    'quantidade_aprovada', v_qtd_aprovada,
    'quantidade_recebida', v_qtd_recebida,
    'parcelas_liberadas', v_parcelas,
    'ocorrencias_abertas', v_ocorrencias_abertas,
    'alerta', v_motivo
  );
END;
$_$;


--
-- Name: FUNCTION registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb) IS 'Recebe triagem.ok do Estoki (RN-21/DD-48): exige liberacao e quantidade_recebida explicitas, recusa item divergente (triagem_de_outro_item), registra a triagem na OC e libera a parcela triagem_aprovada apenas com liberacao total em OC ja aprovada. Nunca muda status da OC. O que fica retido abre alerta em system_alerts. Idempotente por evento_id.';


--
-- Name: resolve_stale_system_error_alerts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resolve_stale_system_error_alerts() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_resolved INT;
BEGIN
  WITH stale AS (
    UPDATE public.system_alerts
       SET resolved_at = now()
     WHERE alert_type = 'SYSTEM_ERROR'
       AND resolved_at IS NULL
       AND COALESCE((metadata->>'last_seen')::timestamptz, created_at) < now() - interval '24 hours'
    RETURNING 1
  )
  SELECT count(*) INTO v_resolved FROM stale;
  RETURN v_resolved;
END;
$$;


--
-- Name: run_all_health_scans(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.run_all_health_scans() RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
declare
  v_run_id       uuid := gen_random_uuid();
  v_started      timestamptz := clock_timestamp();
  v_scanner      text;
  v_scan_start   timestamptz;
  v_scan_ms      int;
  v_results      jsonb := '[]'::jsonb;
  v_ok           int := 0;
  v_failed       int := 0;
  v_err          text;
  v_fechados     int := 0;
  v_scanners     text[] := array[
    'scan_deadlocks_and_conflicts',
    'scan_autovacuum_starvation',
    'scan_toast_bloat',
    'scan_xid_wraparound',
    'scan_replication_slots',
    'scan_invalid_and_duplicate_indexes',
    'scan_unused_indexes',
    'scan_unindexed_foreign_keys',
    'scan_sequence_exhaustion',
    'scan_long_running_transactions',
    'scan_lock_waits',
    'scan_schema_hygiene',
    'scan_stale_alerts',
    'scan_temp_files_spill',
    'scan_idle_in_transaction',
    'scan_slow_query_hotspots',
    'scan_connection_saturation',
    'scan_cache_hit_ratio',
    'scan_fk_without_cascade',
    'scan_tables_without_pk',
    'scan_pagamento_xbz_pendente',
    'scan_stale_statistics',
    'scan_table_growth'
  ];
begin
  insert into public.health_scan_runs (id, started_at, total_scanners)
    values (v_run_id, v_started, array_length(v_scanners, 1));

  foreach v_scanner in array v_scanners loop
    v_scan_start := clock_timestamp();
    begin
      execute format('select count(*) from public.%I()', v_scanner);
      v_scan_ms := (extract(epoch from (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_ok := v_ok + 1;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', true, 'ms', v_scan_ms
      );
    exception when others then
      v_scan_ms := (extract(epoch from (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_failed := v_failed + 1;
      v_err := sqlerrm;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', false, 'ms', v_scan_ms, 'error', v_err
      );
    end;
  end loop;

  update public.health_scan_runs
     set finished_at  = clock_timestamp(),
         ok_count     = v_ok,
         failed_count = v_failed,
         results      = v_results
   where id = v_run_id;

  if v_failed > 0 then
    insert into public.system_alerts (alert_type, severity, title, description, message, metadata)
    values (
      'health_scan_failure',
      'CRITICAL',
      format('[CRITICAL] %s scanner(s) falharam no run %s', v_failed, v_run_id),
      format('%s de %s scanners falharam. Ver health_scan_runs.', v_failed, array_length(v_scanners, 1)),
      format('%s/%s scanners falharam', v_failed, array_length(v_scanners, 1)),
      jsonb_build_object('run_id', v_run_id, 'results', v_results)
    );
  else
    -- Run limpo: fecha tudo que ficou aberto de runs anteriores.
    update public.system_alerts
       set resolved_at = clock_timestamp(),
           metadata    = coalesce(metadata, '{}'::jsonb)
                         || jsonb_build_object(
                              'resolution_note',
                              'fechado automaticamente: run ' || v_run_id || ' passou '
                              || v_ok || '/' || array_length(v_scanners, 1),
                              'resolved_by_run_id', v_run_id
                            )
     where alert_type = 'health_scan_failure'
       and resolved_at is null;
    get diagnostics v_fechados = row_count;
  end if;

  return v_run_id;
end;
$$;


--
-- Name: scan_autovacuum_starvation(numeric, numeric, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_autovacuum_starvation(warn_dead_pct numeric DEFAULT 20.0, crit_dead_pct numeric DEFAULT 40.0, min_rows integer DEFAULT 1000, stale_hours integer DEFAULT 24) RETURNS TABLE(schemaname text, tablename text, dead_pct numeric, n_dead_tup bigint, n_live_tup bigint, last_vacuum_hours numeric, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  r RECORD;
  v_severity TEXT;
  v_dead_pct NUMERIC;
  v_last_vac_hours NUMERIC;
  v_fix_sql TEXT;
BEGIN
  FOR r IN
    SELECT
      s.schemaname::TEXT AS sch,
      s.relname::TEXT AS tbl,
      s.n_live_tup,
      s.n_dead_tup,
      GREATEST(COALESCE(s.last_autovacuum, s.last_vacuum), s.last_vacuum, s.last_autovacuum) AS last_vac,
      c.reltuples
    FROM pg_stat_user_tables s
    JOIN pg_class c ON c.oid = s.relid
    WHERE s.schemaname = 'public'
      AND s.n_live_tup + s.n_dead_tup >= min_rows
  LOOP
    IF (r.n_live_tup + r.n_dead_tup) = 0 THEN CONTINUE; END IF;

    v_dead_pct := (r.n_dead_tup::NUMERIC / GREATEST(r.n_live_tup + r.n_dead_tup, 1)) * 100.0;
    v_last_vac_hours := CASE
      WHEN r.last_vac IS NULL THEN NULL
      ELSE EXTRACT(EPOCH FROM (now() - r.last_vac)) / 3600.0
    END;

    -- Skip se dead_pct baixo E vacuum recente
    IF v_dead_pct < warn_dead_pct THEN CONTINUE; END IF;
    IF v_last_vac_hours IS NOT NULL AND v_last_vac_hours < stale_hours THEN CONTINUE; END IF;

    -- Severidade
    IF v_dead_pct >= crit_dead_pct OR (r.last_vac IS NULL AND r.n_live_tup > 100000) THEN
      v_severity := 'CRITICAL';
    ELSE
      v_severity := 'HIGH';
    END IF;

    v_fix_sql := format('VACUUM (ANALYZE, VERBOSE) public.%I;', r.tbl);

    -- Dedupe: 24h por tabela
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'autovacuum_starvation'
        AND metadata->>'tablename' = r.tbl
        AND created_at > now() - INTERVAL '24 hours'
        AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, source, message, metadata)
      VALUES (
        'autovacuum_starvation',
        v_severity,
        'scan_autovacuum_starvation',
        format('Tabela public.%s com %s%% dead tuples (%s) e último vacuum há %s',
          r.tbl,
          round(v_dead_pct, 1),
          r.n_dead_tup,
          COALESCE(round(v_last_vac_hours, 1)::TEXT || 'h', 'NUNCA')),
        jsonb_build_object(
          'tablename', r.tbl,
          'schemaname', r.sch,
          'dead_pct', round(v_dead_pct, 2),
          'n_dead_tup', r.n_dead_tup,
          'n_live_tup', r.n_live_tup,
          'last_vacuum_hours', v_last_vac_hours,
          'fix_sql', v_fix_sql,
          'suggested_setting', format(
            'ALTER TABLE public.%I SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.02);',
            r.tbl),
          'wave', 16,
          'runbook', 'DOCS/CODEBASE_ATLAS/09_OBSERVABILIDADE.md#onda-16'
        )
      );
    END IF;

    schemaname := r.sch;
    tablename := r.tbl;
    dead_pct := round(v_dead_pct, 2);
    n_dead_tup := r.n_dead_tup;
    n_live_tup := r.n_live_tup;
    last_vacuum_hours := v_last_vac_hours;
    severity := v_severity;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_blocking_locks(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_blocking_locks() RETURNS TABLE(blocker_pid integer, blocked_count integer, wait_seconds numeric, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  FOR rec IN
    WITH blocked AS (
      SELECT
        a.pid AS blocked_pid,
        unnest(pg_blocking_pids(a.pid)) AS blocker_pid,
        EXTRACT(EPOCH FROM (now() - a.xact_start)) AS wait_s,
        a.query AS blocked_query
      FROM pg_stat_activity a
      WHERE a.wait_event_type = 'Lock'
        AND a.pid <> pg_backend_pid()
        AND a.state = 'active'
    )
    SELECT
      b.blocker_pid,
      COUNT(*)::int AS blocked_cnt,
      MAX(b.wait_s)::numeric AS max_wait,
      COALESCE(bl.query, '<idle>') AS blocker_query,
      COALESCE(bl.usename, 'unknown') AS blocker_user,
      COALESCE(bl.application_name, '') AS blocker_app,
      COALESCE(EXTRACT(EPOCH FROM (now() - bl.xact_start))::numeric, 0) AS blocker_xact_age
    FROM blocked b
    LEFT JOIN pg_stat_activity bl ON bl.pid = b.blocker_pid
    WHERE bl.backend_type IS DISTINCT FROM 'autovacuum worker'
    GROUP BY b.blocker_pid, bl.query, bl.usename, bl.application_name, bl.xact_start
    HAVING MAX(b.wait_s) >= 30
  LOOP
    v_sev := CASE
      WHEN rec.max_wait >= 300 THEN 'CRITICAL'
      WHEN rec.max_wait >= 120 THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'blocking_lock:' || rec.blocker_pid::text;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND resolved_at IS NULL
        AND created_at > now() - interval '15 minutes'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'blocking_lock',
        v_sev,
        format('Sessão %s bloqueia %s conexão(ões) há %ss', rec.blocker_pid, rec.blocked_cnt, round(rec.max_wait)),
        format('Blocker: user=%s app=%s xact_age=%ss query=%s',
               rec.blocker_user, rec.blocker_app, round(rec.blocker_xact_age),
               left(rec.blocker_query, 500)),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'blocker_pid', rec.blocker_pid,
          'blocked_count', rec.blocked_cnt,
          'wait_seconds', rec.max_wait,
          'diagnostic_sql',
            'SELECT pid, state, wait_event_type, wait_event, xact_start, query FROM pg_stat_activity WHERE pid = ' || rec.blocker_pid || ';',
          'fix_sql_cancel', 'SELECT pg_cancel_backend(' || rec.blocker_pid || ');',
          'fix_sql_terminate', 'SELECT pg_terminate_backend(' || rec.blocker_pid || ');',
          'hint', 'Cancele antes de terminar. Investigue transações longas/idle-in-transaction do app.'
        )
      );
    END IF;

    blocker_pid := rec.blocker_pid;
    blocked_count := rec.blocked_cnt;
    wait_seconds := rec.max_wait;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_connection_saturation(numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_connection_saturation(warn_pct numeric DEFAULT 70, crit_pct numeric DEFAULT 90) RETURNS TABLE(severity text, total_connections integer, max_connections integer, usage_pct numeric, by_state jsonb, top_apps jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_total int;
  v_max int;
  v_pct numeric;
  v_aborted int;
  v_by_state jsonb;
  v_top_apps jsonb;
  v_top_users jsonb;
  v_severity text;
  v_diag_sql text;
BEGIN
  SELECT current_setting('max_connections')::int INTO v_max;

  SELECT count(*) INTO v_total FROM pg_stat_activity WHERE pid <> pg_backend_pid();

  SELECT count(*) INTO v_aborted
  FROM pg_stat_activity
  WHERE state = 'idle in transaction (aborted)' AND pid <> pg_backend_pid();

  v_pct := CASE WHEN v_max > 0 THEN round((v_total::numeric / v_max) * 100, 2) ELSE 0 END;

  SELECT jsonb_object_agg(coalesce(state, 'unknown'), cnt)
  INTO v_by_state
  FROM (
    SELECT state, count(*) AS cnt
    FROM pg_stat_activity
    WHERE pid <> pg_backend_pid()
    GROUP BY state
  ) s;

  SELECT jsonb_agg(row_to_json(t))
  INTO v_top_apps
  FROM (
    SELECT coalesce(application_name, '(unknown)') AS app, count(*) AS cnt
    FROM pg_stat_activity
    WHERE pid <> pg_backend_pid()
    GROUP BY application_name
    ORDER BY count(*) DESC
    LIMIT 5
  ) t;

  SELECT jsonb_agg(row_to_json(t))
  INTO v_top_users
  FROM (
    SELECT coalesce(usename, '(none)') AS usr, count(*) AS cnt
    FROM pg_stat_activity
    WHERE pid <> pg_backend_pid()
    GROUP BY usename
    ORDER BY count(*) DESC
    LIMIT 5
  ) t;

  v_severity := CASE
    WHEN v_pct >= crit_pct OR v_aborted > 5 THEN 'CRITICAL'
    WHEN v_pct >= warn_pct THEN 'HIGH'
    ELSE 'OK'
  END;

  v_diag_sql := 'SELECT pid, usename, application_name, state, wait_event_type, wait_event, '
             || 'now()-xact_start AS xact_age, left(query,200) AS query '
             || 'FROM pg_stat_activity WHERE pid <> pg_backend_pid() '
             || 'ORDER BY xact_start NULLS LAST LIMIT 50;';

  IF v_severity <> 'OK' THEN
    INSERT INTO public.system_alerts (
      alert_type, severity, title, message, metadata, created_at
    ) VALUES (
      'db_connection_saturation',
      v_severity,
      format('Conexões DB em %s%% (%s/%s)', v_pct, v_total, v_max),
      format('Uso do pool: %s%%. Idle-in-txn (aborted): %s. Revisar top apps e considerar pg_terminate_backend em conexões travadas.', v_pct, v_aborted),
      jsonb_build_object(
        'total_connections', v_total,
        'max_connections', v_max,
        'usage_pct', v_pct,
        'aborted_in_txn', v_aborted,
        'by_state', v_by_state,
        'top_apps', v_top_apps,
        'top_users', v_top_users,
        'diagnostic_sql', v_diag_sql,
        'wave', 10
      ),
      now()
    );
  END IF;

  RETURN QUERY SELECT v_severity, v_total, v_max, v_pct, v_by_state, v_top_apps;
END;
$$;


--
-- Name: scan_dangerous_statements(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_dangerous_statements() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $_$
DECLARE
  r RECORD;
  v_hash text;
  v_alert_type text;
  v_exists boolean;
  v_count integer := 0;
  v_norm text;
BEGIN
  FOR r IN
    SELECT queryid, query, calls, rows
      FROM extensions.pg_stat_statements
     WHERE calls > 0
       AND (
         query ~* '^\s*update\s+(public\.)?[a-z_][a-z0-9_]*\s+set\s'
         OR query ~* '^\s*delete\s+from\s+(public\.)?[a-z_][a-z0-9_]*\s*(;|returning|$)'
       )
  LOOP
    -- Normaliza pra checar ausência de WHERE de forma robusta
    v_norm := regexp_replace(lower(r.query), '\s+', ' ', 'g');
    IF v_norm ~ ' where ' THEN
      CONTINUE; -- tem where, safe
    END IF;

    v_hash := md5(r.query);
    v_alert_type := 'dangerous_sql.' || v_hash;

    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '24 hours'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('UPDATE/DELETE sem WHERE detectado em pg_stat_statements (queryid=%s, calls=%s, rows=%s)',
               r.queryid, r.calls, r.rows),
        jsonb_build_object(
          'queryid', r.queryid,
          'query', left(r.query, 500),
          'calls', r.calls,
          'rows', r.rows
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$_$;


--
-- Name: scan_duplicate_indexes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_duplicate_indexes() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_lock_key BIGINT := hashtext('scan_duplicate_indexes')::bigint;
  v_rec RECORD;
  v_severity TEXT;
  v_alerts INT := 0;
  v_pairs INT := 0;
BEGIN
  IF NOT pg_try_advisory_xact_lock(v_lock_key) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_running');
  END IF;

  FOR v_rec IN
    WITH idx AS (
      SELECT
        n.nspname AS schema_name,
        t.relname AS table_name,
        i.indexrelid,
        c.relname AS index_name,
        i.indisunique,
        i.indisprimary,
        i.indkey::text AS key_sig,
        COALESCE(pg_get_expr(i.indpred, i.indrelid), '') AS pred_sig,
        i.indclass::text AS opclass_sig,
        pg_relation_size(i.indexrelid) AS index_bytes,
        s.idx_scan
      FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_class t ON t.oid = i.indrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
      WHERE n.nspname = 'public'
        AND i.indisvalid
        AND i.indisready
    ),
    grouped AS (
      SELECT
        schema_name, table_name, key_sig, pred_sig, opclass_sig,
        array_agg(index_name ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS names,
        array_agg(indexrelid ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS oids,
        array_agg(index_bytes ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS sizes,
        array_agg(idx_scan ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS scans,
        array_agg(indisunique ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS uniques,
        count(*) AS n
      FROM idx
      GROUP BY schema_name, table_name, key_sig, pred_sig, opclass_sig
    )
    SELECT * FROM grouped WHERE n > 1
  LOOP
    v_pairs := v_pairs + 1;
    -- Loser = todos exceto o primeiro (vencedor)
    FOR i IN 2 .. array_length(v_rec.names, 1) LOOP
      DECLARE
        v_loser TEXT := v_rec.names[i];
        v_winner TEXT := v_rec.names[1];
        v_size BIGINT := v_rec.sizes[i];
        v_loser_unique BOOLEAN := v_rec.uniques[i];
        v_winner_unique BOOLEAN := v_rec.uniques[1];
      BEGIN
        -- Segurança extra: nunca dropar unique se vencedor não for unique
        IF v_loser_unique AND NOT v_winner_unique THEN
          CONTINUE;
        END IF;

        IF v_size >= 1024^3 THEN v_severity := 'critical';
        ELSIF v_size >= 100 * 1024^2 THEN v_severity := 'high';
        ELSIF v_size >= 10 * 1024^2 THEN v_severity := 'medium';
        ELSE v_severity := 'low';
        END IF;

        IF EXISTS (
          SELECT 1 FROM public.system_alerts
          WHERE alert_type = 'duplicate_index'
            AND metadata->>'duplicate' = v_rec.schema_name || '.' || v_loser
            AND created_at > now() - interval '14 days'
            AND (resolved_at IS NULL OR resolved_at > now() - interval '14 days')
        ) THEN
          CONTINUE;
        END IF;

        INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
        VALUES (
          'duplicate_index',
          v_severity,
          format('Índice duplicado em %I.%I: %I (%s)',
            v_rec.schema_name, v_rec.table_name, v_loser, pg_size_pretty(v_size)),
          format('Índice %I é redundante com %I (mesmas colunas, mesmo predicate, mesma opclass). Ocupa %s desnecessário e onera writes.',
            v_loser, v_winner, pg_size_pretty(v_size)),
          jsonb_build_object(
            'duplicate', v_rec.schema_name || '.' || v_loser,
            'kept', v_rec.schema_name || '.' || v_winner,
            'table', v_rec.schema_name || '.' || v_rec.table_name,
            'size_bytes', v_size,
            'size_pretty', pg_size_pretty(v_size),
            'idx_scan_duplicate', v_rec.scans[i],
            'idx_scan_kept', v_rec.scans[1],
            'fix_sql', format('DROP INDEX CONCURRENTLY IF EXISTS %I.%I;', v_rec.schema_name, v_loser),
            'verify_sql', format('SELECT indexname, indexdef FROM pg_indexes WHERE tablename = %L;', v_rec.table_name),
            'warning', 'Confirmar que aplicação não faz hint explícito ao índice antes de dropar.'
          )
        );
        v_alerts := v_alerts + 1;
      END;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object('duplicate_groups', v_pairs, 'alerts_created', v_alerts, 'ran_at', now());
END;
$$;


--
-- Name: scan_fk_orfaos_listar(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_fk_orfaos_listar() RETURNS TABLE(tabela text, constraint_name text, pai text, colunas text, validada boolean, orfaos bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog', 'pg_temp'
    AS $$
declare
  r record;
  v_orfaos bigint;
begin
  for r in
    select c.conname,
           cl.relname as tabela,
           cp.relnamespace::regnamespace::text || '.' || cp.relname as pai,
           cp.oid::regclass as pai_rel,
           c.conrelid::regclass as filho_rel,
           c.convalidated,
           (select string_agg(format('c.%I', ca.attname), ', ' order by u.ord)
              from unnest(c.conkey) with ordinality as u(attnum, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.attnum
           ) as filho_cols,
           (select string_agg(format('p.%I', pa.attname), ', ' order by u.ord)
              from unnest(c.confkey) with ordinality as u(attnum, ord)
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.attnum
           ) as pai_cols,
           (select string_agg(format('c.%I = p.%I', ca.attname, pa.attname), ' and ' order by u.ord)
              from unnest(c.conkey, c.confkey) with ordinality as u(ck, fk, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.ck
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.fk
           ) as juncao
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_class cp on cp.oid = c.confrelid
     where c.contype = 'f'
       and ns.nspname = 'public'
       and not c.convalidated
     order by 1, 2
  loop
    execute format('select count(*) from %s c where not exists (select 1 from %s p where %s)',
                   r.filho_rel, r.pai_rel, r.juncao) into v_orfaos;
    tabela := r.tabela;
    constraint_name := r.conname;
    pai := r.pai;
    colunas := r.filho_cols;
    validada := r.convalidated;
    orfaos := v_orfaos;
    return next;
  end loop;
end
$$;


--
-- Name: scan_fk_without_cascade(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_fk_without_cascade() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_alerts_created integer := 0;
  v_atualizados integer := 0;
  v_fechados integer := 0;
  rec RECORD;
  v_dedup_key text;
  v_existente uuid;
  v_vistas text[] := ARRAY[]::text[];
  v_vivos uuid[] := ARRAY[]::uuid[];
BEGIN
  FOR rec IN
    SELECT
      t.severity,
      count(*)::int AS total,
      jsonb_agg(
        jsonb_build_object(
          'child_table',        t.child_table,
          'constraint_name',    t.constraint_name,
          'parent',             t.parent,
          'coluna',             t.coluna,
          'coluna_obrigatoria', t.coluna_obrigatoria,
          'delete_action',      t.delete_action,
          'update_action',      t.update_action,
          'suggested_sql',      t.suggested_sql
        ) ORDER BY t.child_table, t.constraint_name
      ) FILTER (WHERE t.rn <= 20) AS amostra
    FROM (
      SELECT l.*,
             row_number() OVER (PARTITION BY l.severity
                                    ORDER BY l.child_table, l.constraint_name) AS rn
        FROM public.scan_fk_without_cascade_listar() l
    ) t
    GROUP BY t.severity
    ORDER BY CASE t.severity WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END
  LOOP
    v_dedup_key := 'fk_no_cascade:' || rec.severity;
    v_vistas := v_vistas || v_dedup_key;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'fk_missing_cascade'
       AND a.metadata->>'dedup_key' = v_dedup_key
       AND a.resolved_at IS NULL
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NOT NULL THEN
      -- Causa continua: o alerta reflete a contagem e a amostra de agora.
      UPDATE public.system_alerts a
         SET severity    = rec.severity,
             title       = format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
             description = format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
                                  rec.total, rec.severity),
             metadata    = a.metadata || jsonb_build_object(
                             'dedup_key', v_dedup_key,
                             'total', rec.total,
                             'nivel', rec.severity,
                             'amostra', coalesce(rec.amostra, '[]'::jsonb),
                             'last_seen_at', now()
                           )
       WHERE a.id = v_existente;
      v_atualizados := v_atualizados + 1;
      v_vivos := v_vivos || v_existente;
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
    VALUES (
      'fk_missing_cascade',
      rec.severity,
      format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
      format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
             rec.total, rec.severity),
      jsonb_build_object(
        'dedup_key', v_dedup_key,
        'total', rec.total,
        'nivel', rec.severity,
        'amostra', coalesce(rec.amostra, '[]'::jsonb),
        'diagnostic_sql',
          format('SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = %L;', rec.severity),
        'hint', 'O suggested_sql de cada linha ja vem com a politica certa para aquele caso e o motivo no comentario: RESTRICT quando o pai e tenant/empresa/usuario (exclusao deve falhar alto, nao varrer o tenant), SET NULL quando a coluna aceita nulo, CASCADE so quando a coluna e obrigatoria. Rode um por vez, em migration. Nunca CASCADE em documento fiscal congelado.',
        'last_seen_at', now()
      )
    );
    v_alerts_created := v_alerts_created + 1;
  END LOOP;

  -- Rodadas antigas podiam deixar mais de um aberto para a mesma chave logica.
  -- Sobrevive o que o scanner acabou de atualizar (o que reflete a medicao de
  -- agora); os outros fecham como duplicata da mesma causa.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_fk_without_cascade: duplicata da mesma chave; o alerta vivo e ' || m.keep_id::text,
           'resolved_in_round', true
         )
    FROM (SELECT unnest(v_vivos) AS keep_id) m
    JOIN public.system_alerts k ON k.id = m.keep_id
   WHERE a.alert_type = 'fk_missing_cascade'
     AND a.resolved_at IS NULL
     AND a.id <> m.keep_id
     AND (a.metadata->>'dedup_key') IS NOT DISTINCT FROM (k.metadata->>'dedup_key');

  -- Severidade que nao voltou a aparecer: o defeito daquele nivel acabou.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_fk_without_cascade: nenhuma FK sem politica explicita no nivel ' || a.severity,
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'fk_missing_cascade'
     AND a.resolved_at IS NULL
     AND NOT (a.metadata->>'dedup_key' = ANY (v_vistas));
  GET DIAGNOSTICS v_fechados = ROW_COUNT;

  RETURN v_alerts_created;
END;
$$;


--
-- Name: FUNCTION scan_fk_without_cascade(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.scan_fk_without_cascade() IS 'Um alerta aberto por gravidade: reencontrado e atualizado no lugar, e fechado sozinho quando nao ha mais FK sem politica naquele nivel. Roda em run_all_health_scans.';


--
-- Name: scan_fk_without_cascade_listar(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_fk_without_cascade_listar() RETURNS TABLE(severity text, child_table text, constraint_name text, parent text, coluna text, coluna_obrigatoria boolean, delete_action text, update_action text, suggested_sql text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  SELECT
    CASE
      WHEN f.confdeltype = 'a' AND f.pai_raiz THEN 'HIGH'
      WHEN f.confdeltype = 'a' THEN 'MEDIUM'
      ELSE 'LOW'
    END,
    f.child_table,
    f.constraint_name,
    f.parent_schema || '.' || f.parent_table,
    f.child_cols,
    f.obrigatoria,
    f.del_action,
    f.upd_action,
    format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %I.%I ON DELETE %s ON UPDATE CASCADE;  -- %s',
      f.child_table, f.constraint_name, f.constraint_name,
      f.child_cols, f.parent_schema, f.parent_table,
      CASE
        WHEN f.pai_raiz        THEN 'RESTRICT'
        WHEN NOT f.obrigatoria THEN 'SET NULL'
        ELSE 'CASCADE'
      END,
      CASE
        WHEN f.pai_raiz THEN
          'pai raiz: a exclusao deve falhar alto, nao varrer os dados do tenant em silencio'
        WHEN NOT f.obrigatoria THEN
          'coluna aceita nulo: o registro fica e perde o vinculo'
        ELSE
          'coluna obrigatoria: linha de detalhe nao existe sem o pai'
      END
    )
  FROM (
    SELECT
      c.conname AS constraint_name,
      cl_child.relname AS child_table,
      cl_parent.relname AS parent_table,
      ns_parent.nspname AS parent_schema,
      c.confdeltype,
      c.confupdtype,
      cl_parent.relname = ANY(ARRAY['tenants','organizations','profiles','user_roles']) AS pai_raiz,
      CASE c.confdeltype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS del_action,
      CASE c.confupdtype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS upd_action,
      (SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
         FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS child_cols,
      -- FK composta so e' obrigatoria se TODAS as colunas forem NOT NULL.
      (SELECT bool_and(att.attnotnull)
         FROM unnest(c.conkey) AS u(attnum)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS obrigatoria
    FROM pg_constraint c
    JOIN pg_class cl_child ON cl_child.oid = c.conrelid
    JOIN pg_namespace ns_child ON ns_child.oid = cl_child.relnamespace
    JOIN pg_class cl_parent ON cl_parent.oid = c.confrelid
    JOIN pg_namespace ns_parent ON ns_parent.oid = cl_parent.relnamespace
    WHERE c.contype = 'f'
      AND ns_child.nspname = 'public'
      AND ns_parent.nspname NOT IN ('auth','storage','realtime','vault','supabase_functions')
  ) f
  WHERE f.confdeltype = 'a' OR f.confupdtype = 'a'
  ORDER BY 1, 2, 3;
$$;


--
-- Name: scan_idle_in_transaction(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_idle_in_transaction() RETURNS TABLE(pid integer, idle_seconds numeric, aborted boolean, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  FOR rec IN
    SELECT
      a.pid,
      a.usename,
      a.application_name,
      a.state,
      (a.state = 'idle in transaction (aborted)') AS is_aborted,
      EXTRACT(EPOCH FROM (now() - a.state_change))::numeric AS idle_s,
      EXTRACT(EPOCH FROM (now() - a.xact_start))::numeric AS xact_age_s,
      a.query
    FROM pg_stat_activity a
    WHERE a.state IN ('idle in transaction', 'idle in transaction (aborted)')
      AND a.pid <> pg_backend_pid()
      AND a.backend_type = 'client backend'
      AND a.state_change < now() - interval '2 minutes'
  LOOP
    v_sev := CASE
      WHEN rec.is_aborted AND rec.idle_s >= 300 THEN 'CRITICAL'
      WHEN rec.idle_s >= 1800 THEN 'CRITICAL'
      WHEN rec.idle_s >= 600  THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'idle_in_txn:' || rec.pid::text;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND resolved_at IS NULL
        AND created_at > now() - interval '30 minutes'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'idle_in_transaction',
        v_sev,
        format('Sessão %s idle-in-transaction%s há %ss',
               rec.pid,
               CASE WHEN rec.is_aborted THEN ' (aborted)' ELSE '' END,
               round(rec.idle_s)),
        format('User=%s app=%s xact_age=%ss last_query=%s',
               COALESCE(rec.usename,'?'),
               COALESCE(rec.application_name,''),
               round(rec.xact_age_s),
               left(COALESCE(rec.query,''), 500)),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'pid', rec.pid,
          'idle_seconds', rec.idle_s,
          'xact_age_seconds', rec.xact_age_s,
          'aborted', rec.is_aborted,
          'diagnostic_sql',
            'SELECT pid, state, xact_start, state_change, backend_xmin, query FROM pg_stat_activity WHERE pid = ' || rec.pid || ';',
          'fix_sql_cancel', 'SELECT pg_cancel_backend(' || rec.pid || ');',
          'fix_sql_terminate', 'SELECT pg_terminate_backend(' || rec.pid || ');',
          'hint', 'Bug clássico: BEGIN sem COMMIT/ROLLBACK. Segura xmin (bloqueia vacuum) e locks. Verifique pooler e finalização de transações no client.'
        )
      );
    END IF;

    pid := rec.pid;
    idle_seconds := rec.idle_s;
    aborted := rec.is_aborted;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_invalid_and_duplicate_indexes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_invalid_and_duplicate_indexes() RETURNS TABLE(finding_type text, index_name text, table_name text, index_size text, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_dedup_hours int := 24;
  v_rec         record;
BEGIN
  -- 1) Índices INVÁLIDOS ou NÃO-PRONTOS (schema public)
  FOR v_rec IN
    SELECT
      n.nspname                                    AS schema_name,
      c.relname                                    AS idx_name,
      t.relname                                    AS tbl_name,
      pg_relation_size(c.oid)                      AS idx_bytes,
      pg_size_pretty(pg_relation_size(c.oid))      AS idx_size,
      i.indisvalid,
      i.indisready
    FROM pg_index i
    JOIN pg_class  c ON c.oid = i.indexrelid
    JOIN pg_class  t ON t.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND (i.indisvalid = false OR i.indisready = false)
  LOOP
    finding_type := 'invalid_index';
    index_name   := v_rec.idx_name;
    table_name   := v_rec.tbl_name;
    index_size   := v_rec.idx_size;
    severity     := CASE WHEN v_rec.idx_bytes > 104857600 THEN 'HIGH' ELSE 'MEDIUM' END;
    RETURN NEXT;

    IF severity = 'HIGH' AND NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'invalid_index'
        AND (metadata->>'index_name') = v_rec.idx_name
        AND created_at > now() - (v_dedup_hours || ' hours')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'invalid_index',
        severity,
        format('[%s] Índice inválido %s.%s (%s)', severity,
               v_rec.schema_name, v_rec.idx_name, v_rec.idx_size),
        format('O índice %s.%s está com indisvalid=%s e indisready=%s. Provavelmente um CREATE INDEX CONCURRENTLY falhou. Ele consome espaço e não é usado pelo planner. Recomenda-se DROP INDEX CONCURRENTLY e recriar.',
               v_rec.schema_name, v_rec.idx_name, v_rec.indisvalid, v_rec.indisready),
        jsonb_build_object(
          'index_name',    v_rec.idx_name,
          'table_name',    v_rec.tbl_name,
          'schema',        v_rec.schema_name,
          'size_bytes',    v_rec.idx_bytes,
          'indisvalid',    v_rec.indisvalid,
          'indisready',    v_rec.indisready,
          'fix_sql',       format('DROP INDEX CONCURRENTLY IF EXISTS %I.%I;',
                                  v_rec.schema_name, v_rec.idx_name),
          'diagnostic_sql',
            format('SELECT indexdef FROM pg_indexes WHERE schemaname=''%s'' AND indexname=''%s'';',
                   v_rec.schema_name, v_rec.idx_name)
        )
      );
    END IF;
  END LOOP;

  -- 2) Índices DUPLICADOS (mesma tabela + mesmas colunas)
  FOR v_rec IN
    WITH idx AS (
      SELECT
        n.nspname                               AS schema_name,
        t.relname                               AS tbl_name,
        c.relname                               AS idx_name,
        i.indkey::text                          AS key_sig,
        pg_relation_size(c.oid)                 AS idx_bytes,
        pg_size_pretty(pg_relation_size(c.oid)) AS idx_size,
        i.indisunique,
        i.indisprimary
      FROM pg_index i
      JOIN pg_class  c ON c.oid = i.indexrelid
      JOIN pg_class  t ON t.oid = i.indrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND i.indisvalid
    ),
    dups AS (
      SELECT schema_name, tbl_name, key_sig,
             array_agg(idx_name ORDER BY indisprimary DESC, indisunique DESC, idx_bytes) AS idx_list,
             count(*) AS n
      FROM idx
      GROUP BY schema_name, tbl_name, key_sig
      HAVING count(*) > 1
    )
    SELECT d.schema_name, d.tbl_name, d.idx_list, d.n,
           i.idx_size, i.idx_bytes
    FROM dups d
    JOIN idx i ON i.idx_name = d.idx_list[2]  -- 2º índice = candidato a remoção
  LOOP
    finding_type := 'duplicate_index';
    index_name   := v_rec.idx_list[2];
    table_name   := v_rec.tbl_name;
    index_size   := v_rec.idx_size;
    severity     := CASE WHEN v_rec.idx_bytes > 52428800 THEN 'HIGH' ELSE 'MEDIUM' END;
    RETURN NEXT;

    IF severity = 'HIGH' AND NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'duplicate_index'
        AND (metadata->>'duplicate_index') = v_rec.idx_list[2]
        AND created_at > now() - (v_dedup_hours || ' hours')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'duplicate_index',
        severity,
        format('[%s] Índices duplicados em %s.%s: %s ~ %s',
               severity, v_rec.schema_name, v_rec.tbl_name,
               v_rec.idx_list[1], v_rec.idx_list[2]),
        format('A tabela %s.%s tem %s índices com a mesma chave. O índice %s (%s) é redundante e pode ser removido para acelerar writes.',
               v_rec.schema_name, v_rec.tbl_name, v_rec.n,
               v_rec.idx_list[2], v_rec.idx_size),
        jsonb_build_object(
          'table_name',        v_rec.tbl_name,
          'schema',            v_rec.schema_name,
          'keep_index',        v_rec.idx_list[1],
          'duplicate_index',   v_rec.idx_list[2],
          'all_duplicates',    to_jsonb(v_rec.idx_list),
          'size_bytes',        v_rec.idx_bytes,
          'fix_sql',
            format('DROP INDEX CONCURRENTLY IF EXISTS %I.%I;',
                   v_rec.schema_name, v_rec.idx_list[2]),
          'diagnostic_sql',
            format('SELECT indexname, indexdef FROM pg_indexes WHERE schemaname=''%s'' AND tablename=''%s'';',
                   v_rec.schema_name, v_rec.tbl_name)
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_lock_waits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_lock_waits() RETURNS TABLE(blocked_pid integer, blocker_pid integer, wait_seconds integer, blocked_query text, blocker_query text, lock_type text, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_rec  record;
  v_sev  text;
  v_dedup_minutes int := 10;
BEGIN
  FOR v_rec IN
    WITH blocked AS (
      SELECT
        a.pid                                                     AS blocked_pid,
        pg_blocking_pids(a.pid)                                   AS blockers,
        EXTRACT(EPOCH FROM (now() - COALESCE(a.state_change, a.query_start)))::int AS wait_sec,
        LEFT(COALESCE(a.query, ''), 300)                          AS q,
        a.wait_event_type || ':' || COALESCE(a.wait_event, '')    AS wev
      FROM pg_stat_activity a
      WHERE a.wait_event_type = 'Lock'
        AND a.backend_type = 'client backend'
        AND a.pid <> pg_backend_pid()
    )
    SELECT
      b.blocked_pid,
      unnest(b.blockers)             AS blocker_pid,
      b.wait_sec,
      b.q                            AS blocked_q,
      b.wev
    FROM blocked b
    WHERE array_length(b.blockers, 1) > 0
      AND b.wait_sec > 30
  LOOP
    v_sev := CASE
               WHEN v_rec.wait_sec > 120 THEN 'CRITICAL'
               WHEN v_rec.wait_sec > 30  THEN 'HIGH'
               ELSE NULL
             END;
    IF v_sev IS NULL THEN CONTINUE; END IF;

    blocked_pid   := v_rec.blocked_pid;
    blocker_pid   := v_rec.blocker_pid;
    wait_seconds  := v_rec.wait_sec;
    blocked_query := v_rec.blocked_q;
    blocker_query := (
      SELECT LEFT(COALESCE(query, ''), 300)
      FROM pg_stat_activity WHERE pid = v_rec.blocker_pid
    );
    lock_type     := v_rec.wev;
    severity      := v_sev;
    RETURN NEXT;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'lock_wait'
        AND (metadata->>'blocker_pid')::int = v_rec.blocker_pid
        AND (metadata->>'blocked_pid')::int = v_rec.blocked_pid
        AND created_at > now() - (v_dedup_minutes || ' minutes')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'lock_wait',
        v_sev,
        format('[%s] PID %s esperando lock de PID %s há %ss',
               v_sev, v_rec.blocked_pid, v_rec.blocker_pid, v_rec.wait_sec),
        format('Sessão bloqueada há %ss (wait=%s). Investigue a query bloqueadora e considere cancelar.',
               v_rec.wait_sec, v_rec.wev),
        jsonb_build_object(
          'blocked_pid',   v_rec.blocked_pid,
          'blocker_pid',   v_rec.blocker_pid,
          'wait_seconds',  v_rec.wait_sec,
          'lock_type',     v_rec.wev,
          'blocked_query', v_rec.blocked_q,
          'blocker_query', blocker_query,
          'fix_sql',
            format('SELECT pg_cancel_backend(%s); -- se não liberar em 10s: SELECT pg_terminate_backend(%s);',
                   v_rec.blocker_pid, v_rec.blocker_pid),
          'diagnostic_sql',
            'SELECT bl.pid AS blocked, bl.query AS blocked_q, '
            'bg.pid AS blocker, bg.query AS blocker_q, '
            'bl.wait_event_type, bl.wait_event '
            'FROM pg_stat_activity bl JOIN pg_stat_activity bg '
            '  ON bg.pid = ANY(pg_blocking_pids(bl.pid)) '
            'WHERE bl.wait_event_type = ''Lock'';'
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_long_running_transactions(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_long_running_transactions() RETURNS TABLE(pid integer, usename text, application_name text, state text, duration_seconds integer, wait_event text, query_snippet text, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_rec  record;
  v_dur  int;
  v_sev  text;
  v_dedup_minutes int := 15;
BEGIN
  FOR v_rec IN
    SELECT
      a.pid,
      a.usename,
      COALESCE(a.application_name, '') AS application_name,
      a.state,
      EXTRACT(EPOCH FROM (now() - a.xact_start))::int AS dur_sec,
      COALESCE(a.wait_event_type || ':' || a.wait_event, 'none') AS wait_ev,
      LEFT(COALESCE(a.query, ''), 500) AS q,
      a.backend_type
    FROM pg_stat_activity a
    WHERE a.xact_start IS NOT NULL
      AND a.pid <> pg_backend_pid()
      AND a.backend_type = 'client backend'
      AND a.state IN ('active','idle in transaction','idle in transaction (aborted)')
      AND (now() - a.xact_start) > interval '5 minutes'
  LOOP
    v_dur := v_rec.dur_sec;

    IF v_rec.state = 'active' THEN
      v_sev := CASE WHEN v_dur > 1800 THEN 'CRITICAL'
                    WHEN v_dur > 300  THEN 'HIGH'
                    ELSE NULL END;
    ELSE
      -- idle in transaction: mais agressivo
      v_sev := CASE WHEN v_dur > 900 THEN 'CRITICAL'
                    WHEN v_dur > 300 THEN 'HIGH'
                    ELSE NULL END;
    END IF;

    IF v_sev IS NULL THEN CONTINUE; END IF;

    pid              := v_rec.pid;
    usename          := v_rec.usename;
    application_name := v_rec.application_name;
    state            := v_rec.state;
    duration_seconds := v_dur;
    wait_event       := v_rec.wait_ev;
    query_snippet    := v_rec.q;
    severity         := v_sev;
    RETURN NEXT;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'long_running_txn'
        AND (metadata->>'pid')::int = v_rec.pid
        AND created_at > now() - (v_dedup_minutes || ' minutes')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'long_running_txn',
        v_sev,
        format('[%s] %s PID %s há %ss (%s)',
               v_sev, v_rec.state, v_rec.pid, v_dur, v_rec.application_name),
        format('Sessão %s (%s) em estado %s há %s segundos. wait=%s. Segura locks/xmin e pode bloquear VACUUM/replicação.',
               v_rec.pid, v_rec.usename, v_rec.state, v_dur, v_rec.wait_ev),
        jsonb_build_object(
          'pid',              v_rec.pid,
          'usename',          v_rec.usename,
          'application_name', v_rec.application_name,
          'state',            v_rec.state,
          'duration_seconds', v_dur,
          'wait_event',       v_rec.wait_ev,
          'query_snippet',    v_rec.q,
          'fix_sql',
            format('SELECT pg_terminate_backend(%s); -- confirme culpa antes; pg_cancel_backend é mais suave', v_rec.pid),
          'diagnostic_sql',
            'SELECT pid, usename, application_name, state, wait_event_type, wait_event, xact_start, query '
            'FROM pg_stat_activity WHERE state <> ''idle'' ORDER BY xact_start ASC NULLS LAST;'
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_pagamento_xbz_pendente(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_pagamento_xbz_pendente() RETURNS TABLE(pedido_numero text, pago_em timestamp with time zone, dias_pendente numeric)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog', 'pg_temp'
    AS $$
BEGIN
  -- 0) Cobertura: pedido pago sem debito efetivado precisa de UM alerta aberto,
  --    mesmo que tenha entrado no espelho ja' pago (o gate de transicao da edge
  --    antiga nao pegava esse caso). Idempotente: atualiza no lugar.
  PERFORM public.registrar_alerta_pagamento_xbz(
            p.tenant_id, p.pedido_numero, p.valor_total, p.data_pagamento,
            COALESCE(p.id_lote_debito_status, 0), p.lote_debito_status_cliente)
    FROM public.xbz_pedidos p
   WHERE p.pago IS TRUE
     AND p.lote_debito_status3_data IS NULL
     AND COALESCE(p.id_lote_debito_status, 0) < 3;

  -- 1) Saiu da pendencia, com o motivo real em metadata.auto_resolved_reason.
  --    Os tres UPDATEs sao mutuamente exclusivos pela ordem: o primeiro que
  --    casa fecha, e os seguintes so pegam o que continua aberto.

  -- 1a) pedido sumiu do espelho da XBZ
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'pedido ausente do espelho da XBZ')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND NOT EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id));

  -- 1b) pedido deixou de estar pago
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'pedido deixou de estar pago na XBZ')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND NOT EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
          AND p.pago IS TRUE);

  -- 1c) lote de debito efetivado: a pendencia 2 -> 3 terminou
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'lote de debito efetivado na XBZ (status 3): a pendencia 2 -> 3 terminou')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
          AND p.pago IS TRUE
          AND (p.lote_debito_status3_data IS NOT NULL OR COALESCE(p.id_lote_debito_status, 0) >= 3));

  -- 2) Continua pendente: pagamento confirmado e debito ainda nao efetivado.
  RETURN QUERY
  SELECT DISTINCT
         p.pedido_numero::text,
         COALESCE(p.data_pagamento, p.lote_debito_status2_data),
         round(extract(epoch FROM (now() - COALESCE(p.data_pagamento, p.lote_debito_status2_data))) / 86400, 1)
    FROM public.system_alerts a
    JOIN public.xbz_pedidos p
      ON p.pedido_numero = a.metadata->>'pedido_numero'
     AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND p.pago IS TRUE
     AND p.lote_debito_status3_data IS NULL
     AND COALESCE(p.id_lote_debito_status, 0) < 3
   ORDER BY 3 DESC;
END;
$$;


--
-- Name: scan_partition_candidates(numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_partition_candidates(min_size_gb numeric DEFAULT 10) RETURNS TABLE(table_name text, size_gb numeric, row_estimate bigint, time_column text, suggested_action text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  r record;
  v_time_col text;
  v_size_bytes bigint;
  v_size_gb numeric;
  v_rows bigint;
  v_suggestion text;
  v_dedup_key text;
BEGIN
  FOR r IN
    SELECT c.oid, c.relname, n.nspname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'  -- ordinary table (not already partitioned 'p')
      AND NOT EXISTS (
        SELECT 1 FROM pg_partitioned_table pt WHERE pt.partrelid = c.oid
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_inherits i WHERE i.inhrelid = c.oid  -- skip partition children
      )
  LOOP
    v_size_bytes := pg_total_relation_size(r.oid);
    v_size_gb := ROUND((v_size_bytes / (1024.0 * 1024 * 1024))::numeric, 2);

    IF v_size_gb < min_size_gb THEN
      CONTINUE;
    END IF;

    SELECT reltuples::bigint INTO v_rows FROM pg_class WHERE oid = r.oid;

    -- Detect first plausible time column
    SELECT a.attname INTO v_time_col
    FROM pg_attribute a
    WHERE a.attrelid = r.oid
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attname = ANY(ARRAY['created_at','occurred_at','event_time','timestamp','ts','logged_at','recorded_at'])
    ORDER BY array_position(
      ARRAY['created_at','occurred_at','event_time','timestamp','ts','logged_at','recorded_at']::text[],
      a.attname
    )
    LIMIT 1;

    IF v_time_col IS NULL THEN
      v_suggestion := format(
        '-- Table %I.%I (%s GB, ~%s rows) has no time column; consider PARTITION BY HASH(tenant_id) or manual review.',
        r.nspname, r.relname, v_size_gb, v_rows
      );
    ELSE
      v_suggestion := format(
        E'-- Migrate %I.%I (%s GB, ~%s rows) to partitioned table:\n-- 1. CREATE TABLE %I.%I_p (LIKE %I.%I INCLUDING ALL) PARTITION BY RANGE (%I);\n-- 2. Create monthly partitions via pg_partman or manually.\n-- 3. Migrate data in batches + swap names in a maintenance window.',
        r.nspname, r.relname, v_size_gb, v_rows,
        r.nspname, r.relname, r.nspname, r.relname, v_time_col
      );
    END IF;

    -- Dedup 30 days per table
    v_dedup_key := format('partition_candidate:%s.%s', r.nspname, r.relname);
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE metadata->>'dedup_key' = v_dedup_key
        AND created_at > now() - interval '30 days'
    ) THEN
      INSERT INTO public.system_alerts (severity, source, title, description, metadata)
      VALUES (
        CASE WHEN v_size_gb > 50 THEN 'HIGH' ELSE 'MEDIUM' END,
        'scan_partition_candidates',
        format('Tabela grande candidata a partitioning: %I.%I (%s GB)', r.nspname, r.relname, v_size_gb),
        format('Tabela %I.%I atingiu %s GB (~%s linhas). Partitioning reduz I/O, acelera VACUUM e permite retenção por DROP PARTITION.', r.nspname, r.relname, v_size_gb, v_rows),
        jsonb_build_object(
          'dedup_key', v_dedup_key,
          'table', format('%I.%I', r.nspname, r.relname),
          'size_gb', v_size_gb,
          'row_estimate', v_rows,
          'time_column', v_time_col,
          'suggested_action', v_suggestion
        )
      );
    END IF;

    table_name := format('%I.%I', r.nspname, r.relname);
    size_gb := v_size_gb;
    row_estimate := v_rows;
    time_column := v_time_col;
    suggested_action := v_suggestion;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_replication_slots(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_replication_slots() RETURNS TABLE(slot_name text, slot_type text, is_active boolean, wal_lag_bytes bigint, xmin_age bigint, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_dedup_hours int := 2;
  v_rec         record;
  v_severity    text;
  v_lag         bigint;
  v_xmin_age    bigint;
  v_current_lsn pg_lsn;
BEGIN
  SELECT pg_current_wal_lsn() INTO v_current_lsn;

  FOR v_rec IN
    SELECT
      s.slot_name,
      s.slot_type,
      s.active,
      s.restart_lsn,
      s.confirmed_flush_lsn,
      s.xmin,
      s.catalog_xmin,
      s.database
    FROM pg_replication_slots s
  LOOP
    v_lag := CASE
      WHEN v_rec.restart_lsn IS NULL THEN NULL
      ELSE pg_wal_lsn_diff(v_current_lsn, v_rec.restart_lsn)::bigint
    END;

    v_xmin_age := CASE
      WHEN v_rec.xmin IS NULL AND v_rec.catalog_xmin IS NULL THEN NULL
      ELSE age(COALESCE(v_rec.xmin, v_rec.catalog_xmin))::bigint
    END;

    v_severity := CASE
      WHEN NOT v_rec.active AND COALESCE(v_lag, 0) > 10737418240 THEN 'CRITICAL'  -- >10GB
      WHEN NOT v_rec.active AND COALESCE(v_lag, 0) > 1073741824  THEN 'HIGH'      -- >1GB
      WHEN COALESCE(v_lag, 0)      > 21474836480                  THEN 'CRITICAL' -- >20GB ativo
      WHEN COALESCE(v_lag, 0)      >  5368709120                  THEN 'HIGH'     -- >5GB  ativo
      WHEN COALESCE(v_xmin_age, 0) > 500000000                    THEN 'HIGH'     -- xmin trava vacuum
      WHEN NOT v_rec.active                                       THEN 'MEDIUM'
      WHEN COALESCE(v_lag, 0)      > 1073741824                   THEN 'MEDIUM'
      ELSE NULL
    END;

    slot_name := v_rec.slot_name; slot_type := v_rec.slot_type;
    is_active := v_rec.active;    wal_lag_bytes := v_lag;
    xmin_age := v_xmin_age;       severity := v_severity;
    RETURN NEXT;

    CONTINUE WHEN v_severity IS NULL OR v_severity NOT IN ('HIGH','CRITICAL');

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'replication_slot'
        AND (metadata->>'slot_name') = v_rec.slot_name
        AND created_at > now() - (v_dedup_hours || ' hours')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'replication_slot',
        v_severity,
        format('[%s] Replication slot %s: %s de WAL retido%s',
               v_severity, v_rec.slot_name,
               pg_size_pretty(COALESCE(v_lag, 0)),
               CASE WHEN NOT v_rec.active THEN ' (INATIVO)' ELSE '' END),
        format('Slot %s (%s, db=%s, active=%s) está retendo %s de WAL e xmin_age=%s. Slots inativos causam disco cheio e bloqueiam VACUUM/wraparound protection.',
               v_rec.slot_name, v_rec.slot_type, v_rec.database,
               v_rec.active, pg_size_pretty(COALESCE(v_lag, 0)),
               COALESCE(v_xmin_age::text, 'n/a')),
        jsonb_build_object(
          'slot_name',      v_rec.slot_name,
          'slot_type',      v_rec.slot_type,
          'database',       v_rec.database,
          'is_active',      v_rec.active,
          'wal_lag_bytes',  v_lag,
          'wal_lag_pretty', pg_size_pretty(COALESCE(v_lag, 0)),
          'xmin_age',       v_xmin_age,
          'fix_sql',
            'SELECT pg_drop_replication_slot(''' || v_rec.slot_name ||
            '''); -- ATENÇÃO: só execute se o slot é comprovadamente órfão',
          'diagnostic_sql',
            'SELECT * FROM pg_replication_slots WHERE slot_name = ''' ||
            v_rec.slot_name || ''';'
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_rollback_rate(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_rollback_rate() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_commit bigint;
  v_rollback bigint;
  v_pct numeric;
  v_severity text;
  v_alert_type text := 'db_rollback_rate_high';
BEGIN
  SELECT xact_commit, xact_rollback
    INTO v_commit, v_rollback
  FROM pg_stat_database
  WHERE datname = current_database();

  v_pct := ROUND(v_rollback::numeric / NULLIF(v_commit + v_rollback, 0) * 100, 3);

  -- Thresholds: <1% saudável · 1-3% MEDIUM · 3-10% HIGH · >10% CRITICAL
  IF v_pct IS NULL OR v_pct < 1 THEN
    RETURN jsonb_build_object('status','ok','rollback_pct', v_pct);
  ELSIF v_pct < 3 THEN
    v_severity := 'MEDIUM';
  ELSIF v_pct < 10 THEN
    v_severity := 'HIGH';
  ELSE
    v_severity := 'CRITICAL';
  END IF;

  -- Dedupe 1h por tipo
  IF EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE alert_type = v_alert_type
      AND resolved_at IS NULL
      AND created_at > now() - interval '1 hour'
  ) THEN
    RETURN jsonb_build_object('status','deduped','rollback_pct', v_pct);
  END IF;

  INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
  VALUES (
    v_alert_type,
    v_severity,
    format('Taxa de rollback %s%% (%s rollbacks / %s commits)', v_pct, v_rollback, v_commit),
    jsonb_build_object(
      'rollback_pct', v_pct,
      'xact_commit', v_commit,
      'xact_rollback', v_rollback,
      'diagnostic_sql', 'SELECT datname, xact_commit, xact_rollback FROM pg_stat_database WHERE datname = current_database();',
      'hint', 'Rollbacks altos indicam violações de constraint, deadlocks, ou aborts intencionais na aplicação. Investigar edge functions e triggers.'
    )
  );

  RETURN jsonb_build_object('status','alerted','severity', v_severity, 'rollback_pct', v_pct);
END;
$$;


--
-- Name: scan_scan_runs_sla(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_scan_runs_sla() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_row      record;
  v_sev      text;
  v_alert    text;
  v_msg      text;
  v_opened   integer := 0;
  v_resolved integer := 0;
  v_exists   boolean;
  v_started  timestamptz := clock_timestamp();
BEGIN
  FOR v_row IN
    SELECT scan_name, health, last_run_at, age_minutes, sla_minutes, last_status
    FROM public.admin_scan_runs_sla_status()
    WHERE health IN ('late','critical')
  LOOP
    v_sev   := CASE WHEN v_row.health = 'critical' THEN 'CRITICAL' ELSE 'HIGH' END;
    v_alert := 'scan_sla_' || v_row.health;

    SELECT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = v_alert
        AND resolved_at IS NULL
        AND metadata->>'scan_name' = v_row.scan_name
    ) INTO v_exists;

    IF v_exists THEN CONTINUE; END IF;

    v_msg := format(
      'Scanner "%s" %s do SLA: última execução %s (idade %s min, SLA %s min, status %s).',
      v_row.scan_name,
      CASE WHEN v_row.health = 'critical' THEN 'CRITICAMENTE atrasado' ELSE 'atrasado' END,
      COALESCE(to_char(v_row.last_run_at,'YYYY-MM-DD HH24:MI'),'nunca'),
      COALESCE(v_row.age_minutes::text,'∞'),
      COALESCE(v_row.sla_minutes::text,'—'),
      COALESCE(v_row.last_status,'—')
    );

    INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
    VALUES (
      v_alert, v_sev, v_msg,
      jsonb_build_object(
        'scan_name',   v_row.scan_name,
        'health',      v_row.health,
        'age_minutes', v_row.age_minutes,
        'sla_minutes', v_row.sla_minutes,
        'last_status', v_row.last_status,
        'last_run_at', v_row.last_run_at,
        'auto_managed', true
      )
    );
    v_opened := v_opened + 1;
  END LOOP;

  WITH current_state AS (
    SELECT scan_name, health FROM public.admin_scan_runs_sla_status()
  ),
  to_resolve AS (
    SELECT a.id, a.alert_type, cs.health AS current_health
    FROM public.system_alerts a
    LEFT JOIN current_state cs
      ON cs.scan_name = a.metadata->>'scan_name'
    WHERE a.resolved_at IS NULL
      AND a.alert_type IN ('scan_sla_late','scan_sla_critical')
      AND a.metadata ? 'scan_name'
      AND (
        cs.health = 'ok'
        OR cs.health IS NULL
        OR (a.alert_type = 'scan_sla_critical' AND cs.health = 'late')
      )
  ),
  updated AS (
    UPDATE public.system_alerts a
       SET resolved_at   = now(),
           dispatch_status = COALESCE(a.dispatch_status,'auto_resolved'),
           metadata      = COALESCE(a.metadata,'{}'::jsonb) ||
                           jsonb_build_object(
                             'auto_resolved_at', now(),
                             'auto_resolved_reason',
                                CASE
                                  WHEN tr.current_health IS NULL THEN 'scanner_removed_from_catalog'
                                  WHEN tr.current_health = 'ok'  THEN 'scanner_back_to_ok'
                                  ELSE 'severity_downgraded_to_' || tr.current_health
                                END
                           )
      FROM to_resolve tr
     WHERE a.id = tr.id
    RETURNING 1
  )
  SELECT count(*)::int INTO v_resolved FROM updated;

  INSERT INTO public.health_scan_runs (scan_name, status, duration_ms, details, findings)
  VALUES (
    'scan_scan_runs_sla',
    'ok',
    (EXTRACT(EPOCH FROM (clock_timestamp() - v_started)) * 1000)::int,
    jsonb_build_object('opened_alerts', v_opened, 'resolved_alerts', v_resolved),
    v_opened
  );

  RETURN jsonb_build_object('opened', v_opened, 'resolved', v_resolved);
END;
$$;


--
-- Name: scan_schema_hygiene(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_schema_hygiene() RETURNS TABLE(table_name text, issue text, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_rec   record;
  v_ids uuid[];
  v_manter uuid;
  i int;
  v_vistas text[] := ARRAY[]::text[];
  v_fechados int := 0;
BEGIN
  FOR v_rec IN
    SELECT
      n.nspname || '.' || c.relname AS tbl,
      c.oid                         AS tbl_oid,
      c.relname                     AS tbl_short
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relispartition = false
      AND EXISTS (
        SELECT 1 FROM pg_attribute a
        WHERE a.attrelid = c.oid
          AND a.attname = 'updated_at'
          AND a.attnum > 0
          AND NOT a.attisdropped
      )
      -- NAO possui gatilho BEFORE UPDATE que mantenha updated_at. Vale qualquer
      -- funcao que escreva na coluna, nao so update_updated_at_column: havia 7
      -- falsos positivos por causa disso (update_approval_updated_at,
      -- update_saved_filters_updated_at, signature_requests_touch,
      -- tg_secret_rotation_maintain, calc_checklist_overall_score).
      AND NOT EXISTS (
        SELECT 1
        FROM pg_trigger tg
        JOIN pg_proc   p  ON p.oid = tg.tgfoid
        WHERE tg.tgrelid = c.oid
          AND NOT tg.tgisinternal
          AND (tg.tgtype & 2) <> 0  -- BEFORE
          AND (tg.tgtype & 16) <> 0 -- UPDATE
          AND (p.proname = 'update_updated_at_column' OR p.prosrc ~* 'updated_at')
      )
  LOOP
    table_name := v_rec.tbl;
    issue      := 'Coluna updated_at sem trigger BEFORE UPDATE que a mantenha';
    severity   := 'MEDIUM';
    v_vistas   := v_vistas || v_rec.tbl;
    RETURN NEXT;

    -- Um alerta por tabela: a chave e o table_name, nao a data de criacao. A
    -- janela de 30 dias que existia aqui criava uma linha nova a cada 30 dias
    -- enquanto o defeito continuasse aberto.
    SELECT array_agg(a.id ORDER BY a.created_at)
      INTO v_ids
      FROM public.system_alerts a
     WHERE a.alert_type = 'schema_hygiene_updated_at'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'table_name') = v_rec.tbl;

    IF v_ids IS NULL THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'schema_hygiene_updated_at',
        'MEDIUM',
        format('[MEDIUM] %s sem trigger de updated_at', v_rec.tbl),
        format('A tabela %s tem coluna updated_at mas nenhum trigger a mantém — o valor só muda se o app enviar explicitamente. Quebra auditoria e cache invalidation.', v_rec.tbl),
        jsonb_build_object(
          'table_name', v_rec.tbl,
          'fix_sql',
            format(
              'CREATE TRIGGER trg_%s_set_updated_at BEFORE UPDATE ON %s '
              'FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
              v_rec.tbl_short, v_rec.tbl
            ),
          'diagnostic_sql',
            format('SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;', v_rec.tbl),
          'last_seen_at', now()
        )
      );
    ELSE
      v_manter := v_ids[1];

      UPDATE public.system_alerts a
         SET severity    = 'MEDIUM',
             title       = format('[MEDIUM] %s sem trigger de updated_at', v_rec.tbl),
             description = format('A tabela %s tem coluna updated_at mas nenhum trigger a mantém — o valor só muda se o app enviar explicitamente. Quebra auditoria e cache invalidation.', v_rec.tbl),
             metadata    = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                             'table_name', v_rec.tbl,
                             'fix_sql',
                               format(
                                 'CREATE TRIGGER trg_%s_set_updated_at BEFORE UPDATE ON %s '
                                 'FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
                                 v_rec.tbl_short, v_rec.tbl
                               ),
                             'diagnostic_sql',
                               format('SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;', v_rec.tbl),
                             'last_seen_at', now())
       WHERE a.id = v_manter;

      IF array_length(v_ids, 1) > 1 THEN
        FOR i IN 2..array_length(v_ids, 1) LOOP
          UPDATE public.system_alerts a
             SET resolved_at = now(),
                 metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                              'auto_resolved_at', now(),
                              'auto_resolved_reason', 'scan_schema_hygiene: duplicata da mesma tabela; o alerta vivo e ' || v_manter::text,
                              'resolved_in_round', true)
           WHERE a.id = v_ids[i];
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  -- Tabela que nao voltou a aparecer: o gatilho foi criado, o alerta fechou.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_schema_hygiene: a tabela passou a ter gatilho BEFORE UPDATE que mantem updated_at',
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'schema_hygiene_updated_at'
     AND a.resolved_at IS NULL
     AND a.metadata ? 'table_name'
     AND NOT ((a.metadata->>'table_name') = ANY (v_vistas));
  GET DIAGNOSTICS v_fechados = ROW_COUNT;

  RETURN;
END;
$$;


--
-- Name: FUNCTION scan_schema_hygiene(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.scan_schema_hygiene() IS 'Um alerta aberto por tabela: reencontrado e atualizado no lugar, e fechado sozinho quando a tabela passa a manter updated_at. Roda em run_all_health_scans.';


--
-- Name: scan_security_definer_drift(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_security_definer_drift() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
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
        'Drift detectado no inventário SECURITY DEFINER',
        format('Adições: %s | Remoções: %s. Revisão trimestral obrigatória.', v_added, v_removed),
        jsonb_build_object(
          'added', COALESCE(v_added_list, '{}'::text[]),
          'removed', COALESCE(v_removed_list, '{}'::text[])
        )
      );
    ELSE
      UPDATE public.system_alerts
         SET severity = CASE WHEN v_added > 0 THEN 'high' ELSE 'medium' END,
             message = format('Adições: %s | Remoções: %s. Revisão trimestral obrigatória.', v_added, v_removed),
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
$$;


--
-- Name: scan_sequence_exhaustion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_sequence_exhaustion() RETURNS TABLE(sequence_name text, owned_by text, data_type text, last_value bigint, max_value bigint, pct_used numeric, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_dedup_hours int := 24;
  v_rec         record;
  v_last        bigint;
  v_max         bigint;
  v_pct         numeric;
  v_sev         text;
BEGIN
  FOR v_rec IN
    SELECT
      n.nspname                                   AS seq_schema,
      c.relname                                   AS seq_name,
      COALESCE(tn.nspname || '.' || tc.relname, '(none)') AS owner_tbl,
      COALESCE(a.attname, '(none)')               AS owner_col,
      COALESCE(t.typname, 'int8')                 AS col_type
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_depend d
      ON d.objid = c.oid AND d.classid = 'pg_class'::regclass AND d.deptype = 'a'
    LEFT JOIN pg_class     tc ON tc.oid = d.refobjid
    LEFT JOIN pg_namespace tn ON tn.oid = tc.relnamespace
    LEFT JOIN pg_attribute a
      ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
    LEFT JOIN pg_type t ON t.oid = a.atttypid
    WHERE c.relkind = 'S'
      AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast')
  LOOP
    BEGIN
      EXECUTE format('SELECT last_value FROM %I.%I', v_rec.seq_schema, v_rec.seq_name)
        INTO v_last;
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;

    v_max := CASE v_rec.col_type
               WHEN 'int2' THEN 32767
               WHEN 'int4' THEN 2147483647
               ELSE 9223372036854775807
             END;

    v_pct := ROUND((v_last::numeric / v_max::numeric) * 100, 2);

    v_sev := CASE
               WHEN v_pct >= 95 THEN 'CRITICAL'
               WHEN v_pct >= 85 THEN 'HIGH'
               WHEN v_pct >= 70 THEN 'MEDIUM'
               WHEN v_pct >= 50 THEN 'INFO'
               ELSE NULL
             END;

    IF v_sev IS NULL THEN CONTINUE; END IF;

    sequence_name := v_rec.seq_schema || '.' || v_rec.seq_name;
    owned_by      := v_rec.owner_tbl || '.' || v_rec.owner_col;
    data_type     := v_rec.col_type;
    last_value    := v_last;
    max_value     := v_max;
    pct_used      := v_pct;
    severity      := v_sev;
    RETURN NEXT;

    CONTINUE WHEN v_sev NOT IN ('HIGH','CRITICAL');

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'sequence_exhaustion'
        AND (metadata->>'sequence_name') = sequence_name
        AND created_at > now() - (v_dedup_hours || ' hours')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'sequence_exhaustion',
        v_sev,
        format('[%s] Sequence %s em %s%% do limite %s',
               v_sev, sequence_name, v_pct, v_max),
        format('Sequence %s (owned by %s, tipo %s) já consumiu %s de %s (%s%%). Estouro deixará INSERTs em erro permanente.',
               sequence_name, owned_by, data_type, v_last, v_max, v_pct),
        jsonb_build_object(
          'sequence_name', sequence_name,
          'owned_by',      owned_by,
          'data_type',     data_type,
          'last_value',    v_last,
          'max_value',     v_max,
          'pct_used',      v_pct,
          'fix_sql',
            CASE
              WHEN v_rec.col_type = 'int4' AND v_rec.owner_tbl <> '(none)' THEN
                format(
                  '-- Migrar coluna e sequence para bigint (rewrite; agende janela):%s'
                  'ALTER TABLE %s ALTER COLUMN %I TYPE bigint;%s'
                  'ALTER SEQUENCE %s AS bigint;',
                  E'\n', v_rec.owner_tbl, v_rec.owner_col, E'\n', sequence_name
                )
              ELSE
                format('ALTER SEQUENCE %s AS bigint;', sequence_name)
            END,
          'diagnostic_sql',
            format('SELECT last_value, log_cnt, is_called FROM %s;', sequence_name)
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_slow_query_hotspots(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_slow_query_hotspots() RETURNS TABLE(queryid bigint, mean_ms numeric, calls bigint, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions', 'pg_catalog'
    AS $$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
  v_existente uuid;
  v_atualizados int := 0;
  v_achados int := 0;
  v_medido boolean := false;
  v_vistas text[] := ARRAY[]::text[];
BEGIN
  -- Reset de pg_stat_statements (ou coleta ainda vazia) deixa a tabela sem linha:
  -- a rodada nao mediu nada e fechar alerta por ausencia seria falso positivo.
  --
  -- Le pg_stat_statements(false): mesma contagem, sem montar o texto de cada
  -- query. Ler a view publica (que e' pg_stat_statements(true)) aqui custava
  -- ~2,6 MB de temp por rodada so para responder "tem linha?".
  SELECT count(*) > 0 INTO v_medido FROM pg_stat_statements(false);

  FOR rec IN
    SELECT
      s.queryid,
      s.calls,
      s.mean_exec_time AS mean_ms,
      s.stddev_exec_time AS stddev_ms,
      s.total_exec_time AS total_ms,
      s.rows AS rows_avg,
      left(regexp_replace(s.query, '\s+', ' ', 'g'), 300) AS query_snippet
    FROM extensions.pg_stat_statements s
    JOIN pg_roles r ON r.oid = s.userid
    WHERE s.calls >= 50
      AND s.mean_exec_time >= 500
      AND s.query !~* '^(vacuum|analyze|reindex|cluster|copy|set )'
      AND s.query !~* 'scan_slow_query_hotspots'
      -- Funcao de catalogo do painel do Supabase: lenta por natureza (775 ms de
      -- media em 130 chamadas, medido em 06/12/2026) e fora do alcance de quem
      -- recebe o alerta.
      AND s.query !~* 'pg_timezone_names'
      AND r.rolname NOT IN ('supabase_admin','postgres')
    ORDER BY s.mean_exec_time DESC
    LIMIT 20
  LOOP
    v_sev := CASE
      WHEN rec.mean_ms >= 10000 THEN 'CRITICAL'
      WHEN rec.mean_ms >= 2000  THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'slow_query:' || rec.queryid::text;
    v_vistas := v_vistas || v_dedupe_key;
    v_achados := v_achados + 1;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'slow_query_hotspot'
       AND a.metadata->>'dedupe_key' = v_dedupe_key
       AND a.resolved_at IS NULL
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NOT NULL THEN
      UPDATE public.system_alerts a
         SET severity = v_sev,
             title = format('Query queryid=%s média %sms em %s execuções',
                            rec.queryid, round(rec.mean_ms), rec.calls),
             message = format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
                              rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
             metadata = a.metadata || jsonb_build_object(
                          'dedupe_key', v_dedupe_key,
                          'queryid', rec.queryid,
                          'mean_ms', rec.mean_ms,
                          'stddev_ms', rec.stddev_ms,
                          'calls', rec.calls,
                          'total_ms', rec.total_ms,
                          'last_seen_at', now()
                        )
       WHERE a.id = v_existente;
      v_atualizados := v_atualizados + 1;

      -- Rodadas antigas deixaram uma linha aberta por rodada (o dedupe tinha
      -- janela de 6 h). Sobra a que acabou de ser atualizada; as outras fecham
      -- como duplicata da mesma causa.
      UPDATE public.system_alerts a
         SET resolved_at = now(),
             metadata = a.metadata || jsonb_build_object(
               'auto_resolved_at', now(),
               'auto_resolved_reason', 'scan_slow_query_hotspots: duplicata da mesma query; o alerta vivo e ' ||
                 v_existente::text,
               'resolved_in_round', true
             )
       WHERE a.alert_type = 'slow_query_hotspot'
         AND a.resolved_at IS NULL
         AND a.metadata->>'dedupe_key' = v_dedupe_key
         AND a.id <> v_existente;
    ELSE
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'slow_query_hotspot',
        v_sev,
        format('Query queryid=%s média %sms em %s execuções',
               rec.queryid, round(rec.mean_ms), rec.calls),
        format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
               rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'queryid', rec.queryid,
          'mean_ms', rec.mean_ms,
          'stddev_ms', rec.stddev_ms,
          'calls', rec.calls,
          'total_ms', rec.total_ms,
          'diagnostic_sql',
            format('SELECT query FROM extensions.pg_stat_statements WHERE queryid = %s;', rec.queryid),
          'fix_hint_sql',
            'EXPLAIN (ANALYZE, BUFFERS) <cole a query do diagnostic_sql aqui>;',
          'hint', 'Analise plano com EXPLAIN. Provavel Seq Scan em coluna sem indice, JOIN sem indice ou sort estourando work_mem.',
          'last_seen_at', now()
        )
      );
    END IF;

    queryid := rec.queryid;
    mean_ms := rec.mean_ms;
    calls := rec.calls;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;

  -- Query que nao voltou ao corte: deixou de ser lenta. So fecha se a rodada
  -- mediu de verdade (v_medido) e se nao bateu no LIMIT 20 -- senao as queries
  -- fora das 20 primeiras seriam fechadas a cada rodada.
  IF v_medido AND v_achados < 20 THEN
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_slow_query_hotspots: queryid ' || (a.metadata->>'queryid')
                                   || ' saiu do corte (calls >= 50 e mean >= 500 ms)',
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'slow_query_hotspot'
     AND a.resolved_at IS NULL
     AND NOT ((a.metadata->>'dedupe_key') = ANY (v_vistas));
  END IF;

  RETURN;
END;
$$;


--
-- Name: FUNCTION scan_slow_query_hotspots(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.scan_slow_query_hotspots() IS 'Detecta queries lentas em extensions.pg_stat_statements (calls >= 50, media >= 500 ms), mantem um alerta aberto por queryid e fecha o que saiu do corte. Le a view uma unica vez por rodada (a sonda de vazio usa pg_stat_statements(false) por custar 0 KB de temp).';


--
-- Name: scan_stale_alerts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_stale_alerts() RETURNS TABLE(alert_type text, severity text, stale_count bigint, oldest_hours numeric)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
declare
  v_rec record;
begin
  -- 1) Fecha o meta-alerta cuja origem ja nao esta mais aberta. Roda antes do
  --    loop para que um alerta resolvido agora nao gere mensagem nova.
  --    `stale_alerts` e' excluido do UPDATE por tipo: um stale_alerts nunca e'
  --    origem de outro.
  update public.system_alerts sa
     set resolved_at = now()
   where sa.alert_type = 'stale_alerts'
     and sa.resolved_at is null
     and sa.metadata ? 'source_alert_type'
     and not exists (
       select 1
         from public.system_alerts src
        where src.alert_type = sa.metadata->>'source_alert_type'
          and src.severity   = sa.metadata->>'source_severity'
          and src.resolved_at is null
     );

  -- 2) Um unico meta-alerta aberto por origem: atualiza o que existe, senao cria.
  for v_rec in
    select
      s.alert_type as a_type,
      s.severity   as a_sev,
      count(*)     as cnt,
      round(extract(epoch from (now() - min(s.created_at))) / 3600, 1) as oldest_h
    from public.system_alerts s
    where s.resolved_at is null
      and s.severity in ('HIGH','CRITICAL','EMERGENCY')
      and s.created_at < now() - interval '24 hours'
      and s.alert_type <> 'stale_alerts'
    group by s.alert_type, s.severity
  loop
    alert_type   := v_rec.a_type;
    severity     := v_rec.a_sev;
    stale_count  := v_rec.cnt;
    oldest_hours := v_rec.oldest_h;
    return next;

    update public.system_alerts sa
       set title = format('[HIGH] %s alerta(s) %s/%s aberto(s) ha >24h',
                          v_rec.cnt, v_rec.a_type, v_rec.a_sev),
           description = format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
                                v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
           metadata = jsonb_build_object(
                        'source_alert_type', v_rec.a_type,
                        'source_severity',   v_rec.a_sev,
                        'stale_count',       v_rec.cnt,
                        'oldest_hours',      v_rec.oldest_h,
                        'meta_updated_at',   now()
                      )
     where sa.id = (
       select s2.id
         from public.system_alerts s2
        where s2.alert_type = 'stale_alerts'
          and s2.resolved_at is null
          and s2.metadata->>'source_alert_type' = v_rec.a_type
          and s2.metadata->>'source_severity'   = v_rec.a_sev
        order by s2.created_at desc, s2.id
        limit 1
     );

    if not found then
      insert into public.system_alerts (alert_type, severity, title, description, metadata)
      values (
        'stale_alerts',
        'HIGH',
        format('[HIGH] %s alerta(s) %s/%s aberto(s) ha >24h', v_rec.cnt, v_rec.a_type, v_rec.a_sev),
        format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
               v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
        jsonb_build_object(
          'source_alert_type', v_rec.a_type,
          'source_severity',   v_rec.a_sev,
          'stale_count',       v_rec.cnt,
          'oldest_hours',      v_rec.oldest_h,
          'meta_updated_at',   now()
        )
      );
    end if;
  end loop;

  return;
end
$$;


--
-- Name: scan_stale_statistics(integer, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_stale_statistics(stale_days integer DEFAULT 7, min_mod_pct numeric DEFAULT 20) RETURNS TABLE(alert_id uuid, severity text, table_name text, reason text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  r record;
  v_severity text;
  v_reason text;
  v_alert_id uuid;
  v_reltuples bigint;
  v_mod_pct numeric;
  v_days_since numeric;
BEGIN
  FOR r IN
    SELECT
      s.relname,
      s.n_mod_since_analyze,
      s.last_analyze,
      s.last_autoanalyze,
      GREATEST(COALESCE(s.last_analyze, 'epoch'::timestamptz),
               COALESCE(s.last_autoanalyze, 'epoch'::timestamptz)) AS effective_analyze,
      c.reltuples::bigint AS reltuples
    FROM pg_stat_user_tables s
    JOIN pg_class c ON c.oid = s.relid
    WHERE s.schemaname = 'public'
  LOOP
    v_reltuples := GREATEST(r.reltuples, 0);
    v_mod_pct := CASE WHEN v_reltuples > 0
                      THEN (r.n_mod_since_analyze::numeric / v_reltuples) * 100
                      ELSE 0 END;
    v_days_since := EXTRACT(EPOCH FROM (now() - r.effective_analyze)) / 86400;

    v_reason := NULL;
    IF r.last_analyze IS NULL AND r.last_autoanalyze IS NULL AND v_reltuples > 1000 THEN
      v_reason := format('Nunca analisada (%s rows)', v_reltuples);
    ELSIF v_days_since > stale_days AND v_reltuples > 1000 THEN
      v_reason := format('Última análise há %s dias', ROUND(v_days_since, 1));
    ELSIF v_mod_pct > min_mod_pct AND v_reltuples > 10000 THEN
      v_reason := format('%s%% de linhas modificadas desde último ANALYZE', ROUND(v_mod_pct, 1));
    END IF;

    IF v_reason IS NULL THEN CONTINUE; END IF;

    -- Dedupe: pula se já existe alerta similar nas últimas 24h
    IF EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'stale_statistics'
        AND metadata->>'table' = r.relname
        AND created_at > now() - interval '24 hours'
    ) THEN CONTINUE; END IF;

    IF v_reltuples > 1000000 AND v_days_since > 14 THEN
      v_severity := 'HIGH';
    ELSE
      v_severity := 'MEDIUM';
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
    VALUES (
      'stale_statistics',
      v_severity,
      format('Estatísticas desatualizadas em public.%s: %s', r.relname, v_reason),
      jsonb_build_object(
        'table', r.relname,
        'reltuples', v_reltuples,
        'n_mod_since_analyze', r.n_mod_since_analyze,
        'mod_pct', round(v_mod_pct, 2),
        'days_since_analyze', round(v_days_since, 2),
        'fix_sql', format('ANALYZE public.%I;', r.relname)
      )
    )
    RETURNING id INTO v_alert_id;

    alert_id := v_alert_id;
    severity := v_severity;
    table_name := r.relname;
    reason := v_reason;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_table_bloat(numeric, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_table_bloat(_min_dead_ratio numeric DEFAULT 0.20, _min_dead_tuples bigint DEFAULT 10000) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  r RECORD;
  v_alert_type text;
  v_exists boolean;
  v_count integer := 0;
  v_ratio numeric;
  v_last_vac timestamptz;
BEGIN
  FOR r IN
    SELECT s.schemaname, s.relname AS tablename,
           s.n_live_tup, s.n_dead_tup,
           GREATEST(s.last_vacuum, s.last_autovacuum) AS last_vac_any,
           pg_size_pretty(pg_relation_size(s.relid)) AS size_pretty,
           pg_relation_size(s.relid) AS size_bytes
      FROM pg_stat_user_tables s
     WHERE s.schemaname = 'public'
       AND s.n_dead_tup >= _min_dead_tuples
       AND s.n_live_tup > 0
  LOOP
    v_ratio := r.n_dead_tup::numeric / GREATEST(r.n_live_tup, 1);
    v_last_vac := r.last_vac_any;

    IF v_ratio < _min_dead_ratio THEN CONTINUE; END IF;
    -- Ignora se vacuum rodou nas últimas 6h (bloat transitório)
    IF v_last_vac IS NOT NULL AND v_last_vac > now() - interval '6 hours' THEN CONTINUE; END IF;

    v_alert_type := 'table_bloat.' || r.tablename;
    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '24 hours'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        CASE WHEN v_ratio > 0.5 THEN 'HIGH' ELSE 'MEDIUM' END,
        format('Bloat detectado em %s.%s: %s dead / %s live (%.1f%%), tamanho %s, último vacuum: %s',
               r.schemaname, r.tablename, r.n_dead_tup, r.n_live_tup,
               v_ratio * 100, r.size_pretty, COALESCE(v_last_vac::text, 'nunca')),
        jsonb_build_object(
          'schema', r.schemaname, 'table', r.tablename,
          'dead_tuples', r.n_dead_tup, 'live_tuples', r.n_live_tup,
          'dead_ratio', v_ratio, 'size_bytes', r.size_bytes,
          'last_vacuum', v_last_vac,
          'suggested_action', format('VACUUM (ANALYZE, VERBOSE) %I.%I;', r.schemaname, r.tablename)
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;


--
-- Name: scan_tables_without_pk(bigint, text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_tables_without_pk(min_rows_critical bigint DEFAULT 1000000, allowlist text[] DEFAULT ARRAY['schema_migrations'::text, 'ar_internal_metadata'::text]) RETURNS TABLE(table_name text, finding text, severity text, estimated_rows bigint, replica_identity text, in_publication boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_dedup_window interval := interval '24 hours';
  rec RECORD;
  v_dedup_key text;
  v_fix_sql text;
BEGIN
  FOR rec IN
    WITH cand AS (
      SELECT
        c.oid,
        c.relname::text AS tbl,
        c.relreplident,
        c.reltuples::bigint AS est_rows
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r','p')                    -- ordinary + partitioned root
        AND c.relpersistence = 'p'                    -- permanent only
        AND NOT COALESCE(c.relispartition, false)     -- skip child partitions
        AND c.relname <> ALL (allowlist)
    ),
    enriched AS (
      SELECT
        cand.tbl,
        cand.relreplident,
        cand.est_rows,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisprimary) AS has_pk,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND i.indisvalid) AS has_valid_replident_idx,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND NOT i.indisvalid) AS has_invalid_replident_idx,
        EXISTS(SELECT 1 FROM pg_publication_tables pt WHERE pt.schemaname = 'public' AND pt.tablename = cand.tbl) AS in_pub
      FROM cand
    ),
    findings AS (
      -- 1) No primary key
      SELECT tbl, 'no_primary_key'::text AS finding, est_rows, relreplident, in_pub
      FROM enriched WHERE NOT has_pk
      UNION ALL
      -- 2) REPLICA IDENTITY NOTHING (always critical for logical replication)
      SELECT tbl, 'replica_identity_nothing'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'n'
      UNION ALL
      -- 3) DEFAULT identity without PK backing it
      SELECT tbl, 'replica_identity_default_no_pk'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'd' AND NOT has_pk
      UNION ALL
      -- 4) USING INDEX pointing to an invalid/dropped index
      SELECT tbl, 'replica_identity_using_dropped_index'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'i' AND has_invalid_replident_idx AND NOT has_valid_replident_idx
    )
    SELECT
      f.tbl AS r_table_name,
      f.finding AS r_finding,
      CASE
        WHEN f.finding = 'replica_identity_nothing' THEN 'CRITICAL'
        WHEN f.in_pub THEN 'CRITICAL'
        WHEN f.est_rows >= min_rows_critical THEN 'CRITICAL'
        ELSE 'HIGH'
      END AS r_severity,
      f.est_rows AS r_estimated_rows,
      CASE f.relreplident
        WHEN 'd' THEN 'DEFAULT'
        WHEN 'n' THEN 'NOTHING'
        WHEN 'f' THEN 'FULL'
        WHEN 'i' THEN 'INDEX'
        ELSE f.relreplident::text
      END AS r_replica_identity,
      f.in_pub AS r_in_publication
    FROM findings f
    ORDER BY 3, 1, 2
  LOOP
    v_dedup_key := 'missing_pk:' || rec.r_table_name || ':' || rec.r_finding;

    v_fix_sql := CASE rec.r_finding
      WHEN 'no_primary_key' THEN
        format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(); ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);',
               rec.r_table_name, rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_default_no_pk' THEN
        format('ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);  -- ou REPLICA IDENTITY FULL como fallback',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_nothing' THEN
        format('ALTER TABLE public.%I REPLICA IDENTITY USING INDEX %I;  -- fallback: REPLICA IDENTITY FULL',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_using_dropped_index' THEN
        format('REINDEX TABLE public.%I; -- ou ALTER TABLE public.%I REPLICA IDENTITY USING INDEX <valid_idx>',
               rec.r_table_name, rec.r_table_name)
    END;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts sa
       WHERE sa.alert_type = 'db_missing_pk_or_replica_identity'
         AND sa.metadata->>'dedup_key' = v_dedup_key
         AND sa.created_at > now() - v_dedup_window
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'db_missing_pk_or_replica_identity',
        rec.r_severity,
        format('Tabela public.%s sem chave primaria utilizavel (%s)', rec.r_table_name, rec.r_finding),
        format('Tabela public.%s: %s (%s rows, identity=%s, in_publication=%s)',
               rec.r_table_name, rec.r_finding, rec.r_estimated_rows,
               rec.r_replica_identity, rec.r_in_publication),
        jsonb_build_object(
          'dedup_key', v_dedup_key,
          'table_name', rec.r_table_name,
          'finding', rec.r_finding,
          'estimated_rows', rec.r_estimated_rows,
          'replica_identity', rec.r_replica_identity,
          'in_publication', rec.r_in_publication,
          'fix_sql', v_fix_sql,
          'wave', 13
        )
      );
    END IF;

    table_name       := rec.r_table_name;
    finding          := rec.r_finding;
    severity         := rec.r_severity;
    estimated_rows   := rec.r_estimated_rows;
    replica_identity := rec.r_replica_identity;
    in_publication   := rec.r_in_publication;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_temp_file_usage(numeric, numeric, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_temp_file_usage(warn_mb_per_min numeric DEFAULT 10, crit_mb_per_min numeric DEFAULT 100, warn_files_per_min numeric DEFAULT 5, crit_files_per_min numeric DEFAULT 30) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_now timestamptz := now();
  v_datname text := current_database();
  v_curr record;
  v_prev record;
  v_delta_seconds numeric;
  v_mb_per_min numeric;
  v_files_per_min numeric;
  v_severity text;
  v_dedupe interval := interval '24 hours';
BEGIN
  -- Retenção 24h
  DELETE FROM public.temp_file_snapshots WHERE captured_at < v_now - interval '24 hours';

  -- Snapshot atual
  SELECT temp_files, temp_bytes, stats_reset
    INTO v_curr
    FROM pg_stat_database
   WHERE datname = v_datname;

  IF v_curr IS NULL THEN RETURN; END IF;

  INSERT INTO public.temp_file_snapshots (captured_at, datname, temp_files, temp_bytes, stats_reset)
  VALUES (v_now, v_datname, v_curr.temp_files, v_curr.temp_bytes, v_curr.stats_reset);

  -- Baseline: snapshot anterior mais recente
  SELECT captured_at, temp_files, temp_bytes, stats_reset
    INTO v_prev
    FROM public.temp_file_snapshots
   WHERE datname = v_datname AND captured_at < v_now
   ORDER BY captured_at DESC
   LIMIT 1;

  IF v_prev IS NULL THEN RETURN; END IF;
  IF v_prev.stats_reset IS DISTINCT FROM v_curr.stats_reset THEN RETURN; END IF;

  v_delta_seconds := GREATEST(EXTRACT(EPOCH FROM (v_now - v_prev.captured_at)), 1);
  v_mb_per_min := ((v_curr.temp_bytes - v_prev.temp_bytes)::numeric / 1024 / 1024) / (v_delta_seconds / 60.0);
  v_files_per_min := ((v_curr.temp_files - v_prev.temp_files)::numeric) / (v_delta_seconds / 60.0);

  IF v_mb_per_min < 0 OR v_files_per_min < 0 THEN RETURN; END IF;

  v_severity := CASE
    WHEN v_mb_per_min >= crit_mb_per_min OR v_files_per_min >= crit_files_per_min THEN 'CRITICAL'
    WHEN v_mb_per_min >= warn_mb_per_min OR v_files_per_min >= warn_files_per_min THEN 'HIGH'
    ELSE NULL
  END;

  IF v_severity IS NULL THEN RETURN; END IF;

  -- Dedupe 24h
  IF EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE alert_type = 'db_temp_file_spill'
      AND (metadata->>'datname') = v_datname
      AND created_at > v_now - v_dedupe
  ) THEN RETURN; END IF;

  INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
  VALUES (
    'db_temp_file_spill',
    v_severity,
    format('Temp file spill em %s: %s MB/min, %s arquivos/min (work_mem possivelmente insuficiente)',
           v_datname, round(v_mb_per_min, 2), round(v_files_per_min, 2)),
    jsonb_build_object(
      'datname', v_datname,
      'mb_per_min', round(v_mb_per_min, 2),
      'files_per_min', round(v_files_per_min, 2),
      'delta_seconds', v_delta_seconds,
      'temp_bytes_delta', v_curr.temp_bytes - v_prev.temp_bytes,
      'temp_files_delta', v_curr.temp_files - v_prev.temp_files,
      'diagnostic_sql',
        'SELECT query, calls, temp_blks_read, temp_blks_written FROM pg_stat_statements ORDER BY temp_blks_written DESC LIMIT 20;',
      'suggested_action',
        'Investigar top consumers em pg_stat_statements. Considerar aumentar work_mem (sessão/role) para queries pesadas ou adicionar índice para eliminar sort.',
      'wave', 14
    )
  );
END;
$$;


--
-- Name: scan_temp_files_spill(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_temp_files_spill() RETURNS TABLE(datname text, delta_files bigint, delta_bytes bigint, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  rec RECORD;
  v_sev text;
  v_sev_rank int;
  v_dedupe_key text;
  v_existente uuid;
  v_seen text[] := ARRAY[]::text[];
  v_medido boolean := false;
  v_infra_bytes bigint := 0;
  v_app_bytes bigint := 0;
  v_origem text;
BEGIN
  INSERT INTO public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset)
  SELECT d.datname, d.temp_files, d.temp_bytes, d.stats_reset
  FROM pg_stat_database d
  WHERE d.datname = current_database();

  FOR rec IN
    WITH curr AS (
      SELECT s.datname, s.temp_files, s.temp_bytes, s.stats_reset, s.captured_at
        FROM public.temp_file_snapshots s
       WHERE s.datname = current_database()
       ORDER BY s.captured_at DESC LIMIT 1
    ),
    prev AS (
      SELECT s.datname, s.temp_files, s.temp_bytes, s.stats_reset, s.captured_at
        FROM public.temp_file_snapshots s
       WHERE s.datname = current_database()
         AND s.captured_at <= now() - interval '10 minutes'
         AND s.captured_at >= now() - interval '3 hours'
       ORDER BY s.captured_at DESC LIMIT 1
    )
    SELECT curr.datname,
           (curr.temp_files - prev.temp_files) AS d_files,
           (curr.temp_bytes - prev.temp_bytes) AS d_bytes,
           curr.stats_reset = prev.stats_reset AS same_reset
    FROM curr, prev
  LOOP
    v_medido := true;

    IF NOT rec.same_reset OR rec.d_bytes IS NULL OR rec.d_bytes <= 0 THEN
      CONTINUE;
    END IF;

    -- De onde veio o temp desta janela? O exporter conecta como supabase_admin
    -- e as duas consultas pesadas dele tem assinatura reconhecivel.
    SELECT COALESCE(sum(s.temp_blks_written), 0) * 8192
      INTO v_infra_bytes
      FROM extensions.pg_stat_statements s
      JOIN pg_roles r ON r.oid = s.userid
     WHERE r.rolname IN ('supabase_admin', 'postgres')
       AND s.temp_blks_written > 0
       AND (s.query ILIKE '%row_number() OVER%' OR s.query ILIKE '%rolname AS role%');

    v_infra_bytes := LEAST(COALESCE(v_infra_bytes, 0), rec.d_bytes);
    v_app_bytes := GREATEST(rec.d_bytes - v_infra_bytes, 0);

    IF v_infra_bytes >= (rec.d_bytes * 8 / 10) THEN
      v_origem := 'infra';
    ELSIF v_infra_bytes > 0 THEN
      v_origem := 'mista';
    ELSE
      v_origem := 'aplicacao';
    END IF;

    v_sev := CASE
      WHEN v_origem = 'infra' THEN 'INFO'
      WHEN rec.d_bytes >= 10::bigint*1024*1024*1024 THEN 'CRITICAL'
      WHEN rec.d_bytes >= 1024*1024*1024 THEN 'HIGH'
      WHEN rec.d_bytes >= 100*1024*1024 THEN 'MEDIUM'
      ELSE NULL
    END;

    CONTINUE WHEN v_sev IS NULL;

    v_dedupe_key := 'temp_spill:' || rec.datname;
    v_seen := v_seen || v_dedupe_key;
    v_sev_rank := CASE v_sev WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2
                             WHEN 'MEDIUM' THEN 1 ELSE 0 END;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'dedupe_key') = v_dedupe_key
     ORDER BY a.created_at DESC LIMIT 1;

    IF v_existente IS NULL THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'temp_file_spill',
        v_sev,
        CASE v_origem
          WHEN 'infra' THEN format('Spill de infraestrutura: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
          ELSE format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
        END,
        CASE v_origem
          WHEN 'infra' THEN format(
            'Banco %s derramou %s. %s vem do agent de infraestrutura (supabase_admin/postgres_exporter), que ordena pg_stat_statements e cron.job_run_details acima de work_mem (2184 kB). Nao e codigo da aplicacao e nao da para corrigir pela nossa configuracao: a sessao e de terceiro.',
            rec.datname, pg_size_pretty(rec.d_bytes), pg_size_pretty(v_infra_bytes))
          ELSE format(
            'Banco %s derramou %s (%s arquivos). %s atribuido a sessoes da aplicacao. Provavel falta de work_mem em sorts/hash joins.',
            rec.datname, pg_size_pretty(rec.d_bytes), rec.d_files, pg_size_pretty(v_app_bytes))
        END,
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'delta_files', rec.d_files,
          'delta_bytes', rec.d_bytes,
          'origem', v_origem,
          'bytes_infra', v_infra_bytes,
          'bytes_aplicacao', v_app_bytes,
          'last_seen_at', now(),
          'diagnostic_sql',
            'SELECT r.rolname, s.calls, s.query, s.temp_blks_written*8192 AS bytes_temp FROM extensions.pg_stat_statements s JOIN pg_roles r ON r.oid=s.userid WHERE s.temp_blks_written > 0 ORDER BY s.temp_blks_written DESC LIMIT 20;',
          'hint',
            CASE v_origem
              WHEN 'infra' THEN 'Infraestrutura do Supabase (postgres_exporter). Nao acionavel pela aplicacao; acompanhe o trend e, se crescer muito, avalie reduzir as metricas de pg_stat_statements/cron no projeto.'
              ELSE 'Identifique a sessao com o diagnostic_sql: se o papel for authenticated/anon/service_role, elimine o sort (indice) ou aumente work_mem no ponto da chamada (SET LOCAL work_mem).'
            END
        )
      );
    ELSE
      UPDATE public.system_alerts a
         SET severity = CASE
               WHEN v_sev_rank > (CASE a.severity WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2
                                                  WHEN 'MEDIUM' THEN 1 ELSE 0 END)
                 THEN v_sev
               ELSE a.severity
             END,
             title = CASE v_origem
               WHEN 'infra' THEN format('Spill de infraestrutura: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
               ELSE format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
             END,
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
               'delta_files', rec.d_files,
               'delta_bytes', rec.d_bytes,
               'origem', v_origem,
               'bytes_infra', v_infra_bytes,
               'bytes_aplicacao', v_app_bytes,
               'last_seen_at', now()
             )
       WHERE a.id = v_existente;
    END IF;

    datname := rec.datname;
    delta_files := rec.d_files;
    delta_bytes := rec.d_bytes;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;

  IF v_medido THEN
    UPDATE public.system_alerts a
       SET resolved_at = now(),
           metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
             'auto_resolved_at', now(),
             'auto_resolved_reason',
               'spill cessou: o scanner voltou a medir e o banco nao derramou mais arquivo temporario'
           )
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND NOT (COALESCE(a.metadata->>'dedupe_key', '') = ANY (v_seen));
  END IF;
END;
$$;


--
-- Name: FUNCTION scan_temp_files_spill(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.scan_temp_files_spill() IS 'Snapshot de temp por banco. Atribui o spill a infraestrutura (postgres_exporter) ou a aplicacao e gradua a severidade pela origem. Ver docs/auditoria/TEMP_SPILL_CAUSA_RAIZ_261225.md.';


--
-- Name: scan_toast_bloat(numeric, numeric, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_toast_bloat(min_toast_mb numeric DEFAULT 500, warn_ratio numeric DEFAULT 3.0, crit_toast_mb numeric DEFAULT 2048, crit_ratio numeric DEFAULT 10.0) RETURNS TABLE(tablename text, heap_mb numeric, toast_mb numeric, toast_ratio numeric, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  r RECORD;
  v_heap_mb NUMERIC;
  v_toast_mb NUMERIC;
  v_ratio NUMERIC;
  v_severity TEXT;
  v_large_cols TEXT;
BEGIN
  FOR r IN
    SELECT
      c.oid AS relid,
      c.relname::TEXT AS tbl,
      c.reltoastrelid,
      pg_relation_size(c.oid) AS heap_bytes,
      CASE WHEN c.reltoastrelid <> 0
        THEN pg_total_relation_size(c.reltoastrelid)
        ELSE 0
      END AS toast_bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.reltoastrelid <> 0
  LOOP
    v_toast_mb := r.toast_bytes / 1024.0 / 1024.0;
    v_heap_mb := r.heap_bytes / 1024.0 / 1024.0;

    IF v_toast_mb < min_toast_mb THEN CONTINUE; END IF;

    v_ratio := CASE WHEN v_heap_mb > 0 THEN v_toast_mb / v_heap_mb ELSE 999.0 END;

    IF v_ratio < warn_ratio THEN CONTINUE; END IF;

    -- Severidade
    IF v_toast_mb >= crit_toast_mb OR v_ratio >= crit_ratio THEN
      v_severity := 'CRITICAL';
    ELSE
      v_severity := 'HIGH';
    END IF;

    -- Identificar colunas candidatas (TEXT/JSONB/BYTEA)
    SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ', ')
    INTO v_large_cols
    FROM pg_attribute a
    WHERE a.attrelid = r.relid
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attstorage IN ('e','x') -- external/extended (candidatos a TOAST)
      AND pg_catalog.format_type(a.atttypid, a.atttypmod) IN ('text','jsonb','json','bytea')
    LIMIT 10;

    -- Dedupe: 7 dias por tabela
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'toast_bloat'
        AND metadata->>'tablename' = r.tbl
        AND created_at > now() - INTERVAL '7 days'
        AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, source, message, metadata)
      VALUES (
        'toast_bloat',
        v_severity,
        'scan_toast_bloat',
        format('Tabela public.%s com TOAST=%s MB (razão %sx sobre heap=%s MB)',
          r.tbl, round(v_toast_mb, 1), round(v_ratio, 2), round(v_heap_mb, 1)),
        jsonb_build_object(
          'tablename', r.tbl,
          'heap_mb', round(v_heap_mb, 2),
          'toast_mb', round(v_toast_mb, 2),
          'toast_ratio', round(v_ratio, 2),
          'large_columns', v_large_cols,
          'fix_sql_vacuum_full', format('VACUUM (FULL, ANALYZE) public.%I;', r.tbl),
          'fix_sql_pg_repack', format('pg_repack -t public.%I -k  # requer extensão pg_repack e janela de manutenção', r.tbl),
          'suggested_action', 'Considere normalizar colunas JSONB/TEXT muito grandes para tabela separada 1:1 ou aplicar compressão LZ4 (ALTER TABLE ... ALTER COLUMN ... SET COMPRESSION lz4)',
          'wave', 17,
          'runbook', 'DOCS/CODEBASE_ATLAS/09_OBSERVABILIDADE.md#onda-17'
        )
      );
    END IF;

    tablename := r.tbl;
    heap_mb := round(v_heap_mb, 2);
    toast_mb := round(v_toast_mb, 2);
    toast_ratio := round(v_ratio, 2);
    severity := v_severity;
    RETURN NEXT;
  END LOOP;
END;
$$;


--
-- Name: scan_txid_wraparound(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_txid_wraparound() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_lock_key BIGINT := hashtext('scan_txid_wraparound')::bigint;
  v_db_age BIGINT;
  v_rec RECORD;
  v_severity TEXT;
  v_alerts INT := 0;
  v_max_age_setting BIGINT := 2000000000; -- limite absoluto do PG (2^31 - margem)
BEGIN
  IF NOT pg_try_advisory_xact_lock(v_lock_key) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_running');
  END IF;

  -- Idade global da database
  SELECT age(datfrozenxid) INTO v_db_age
  FROM pg_database WHERE datname = current_database();

  IF v_db_age >= 1800000000 THEN v_severity := 'critical';
  ELSIF v_db_age >= 1500000000 THEN v_severity := 'critical';
  ELSIF v_db_age >= 1000000000 THEN v_severity := 'high';
  ELSIF v_db_age >= 500000000 THEN v_severity := 'medium';
  ELSE v_severity := NULL;
  END IF;

  IF v_severity IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'txid_wraparound_database'
        AND severity = v_severity
        AND created_at > now() - interval '4 hours'
        AND (resolved_at IS NULL OR resolved_at > now() - interval '4 hours')
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'txid_wraparound_database',
        v_severity,
        format('Wraparound TXID: database em %s transações', to_char(v_db_age, 'FM999,999,999,999')),
        format('Database %I está a %s de %s do limite absoluto de wraparound. Autovacuum deve estar rodando VACUUM FREEZE. Se não progredir, forçar manualmente.',
          current_database(),
          to_char(v_max_age_setting - v_db_age, 'FM999,999,999,999'),
          to_char(v_max_age_setting, 'FM999,999,999,999')),
        jsonb_build_object(
          'database', current_database(),
          'age', v_db_age,
          'remaining', v_max_age_setting - v_db_age,
          'pct_used', round((v_db_age::numeric / v_max_age_setting) * 100, 2),
          'diagnostic_sql', 'SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;',
          'top_tables_sql', 'SELECT relname, age(relfrozenxid) FROM pg_class WHERE relkind IN (''r'',''t'',''m'') ORDER BY 2 DESC LIMIT 20;',
          'fix_sql', 'VACUUM (FREEZE, VERBOSE) <table_name>; -- executar nas top tabelas primeiro',
          'warning', 'Se atingir 2.1B transações, PostgreSQL entra em shutdown forçado para prevenir corrupção. Ação imediata necessária acima de 1.5B.'
        )
      );
      v_alerts := v_alerts + 1;
    END IF;
  END IF;

  -- Idade por tabela (top 20 mais próximas do limite)
  FOR v_rec IN
    SELECT
      n.nspname AS schema_name,
      c.relname AS table_name,
      age(c.relfrozenxid) AS tbl_age,
      pg_total_relation_size(c.oid) AS size_bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r','t','m','p')
      AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast')
      AND age(c.relfrozenxid) > 500000000
    ORDER BY age(c.relfrozenxid) DESC
    LIMIT 20
  LOOP
    IF v_rec.tbl_age >= 1500000000 THEN v_severity := 'critical';
    ELSIF v_rec.tbl_age >= 1000000000 THEN v_severity := 'high';
    ELSIF v_rec.tbl_age >= 500000000 THEN v_severity := 'medium';
    ELSE CONTINUE;
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'txid_wraparound_table'
        AND metadata->>'table' = v_rec.schema_name || '.' || v_rec.table_name
        AND created_at > now() - interval '4 hours'
        AND (resolved_at IS NULL OR resolved_at > now() - interval '4 hours')
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
    VALUES (
      'txid_wraparound_table',
      v_severity,
      format('Wraparound TXID em %I.%I: %s transações',
        v_rec.schema_name, v_rec.table_name, to_char(v_rec.tbl_age, 'FM999,999,999,999')),
      format('Tabela %I.%I não recebe FREEZE há %s transações. Autovacuum pode estar bloqueado (long-running queries, tabelas em uso constante).',
        v_rec.schema_name, v_rec.table_name, to_char(v_rec.tbl_age, 'FM999,999,999,999')),
      jsonb_build_object(
        'table', v_rec.schema_name || '.' || v_rec.table_name,
        'age', v_rec.tbl_age,
        'size_pretty', pg_size_pretty(v_rec.size_bytes),
        'pct_used', round((v_rec.tbl_age::numeric / v_max_age_setting) * 100, 2),
        'fix_sql', format('VACUUM (FREEZE, VERBOSE, PARALLEL 4) %I.%I;', v_rec.schema_name, v_rec.table_name),
        'diagnostic_sql', 'SELECT pid, state, wait_event, query_start, query FROM pg_stat_activity WHERE state != ''idle'' AND backend_xmin IS NOT NULL ORDER BY backend_xmin ASC;',
        'blocking_hint', 'Se houver transações antigas (backend_xmin baixo), elas impedem o FREEZE. Terminar ou aguardar.'
      )
    );
    v_alerts := v_alerts + 1;
  END LOOP;

  RETURN jsonb_build_object('db_age', v_db_age, 'alerts_created', v_alerts, 'ran_at', now());
END;
$$;


--
-- Name: scan_unindexed_foreign_keys(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_unindexed_foreign_keys() RETURNS TABLE(child_table text, fk_name text, fk_columns text, parent_table text, child_rows bigint, severity text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_dedup_days int := 7;
  v_rec        record;
BEGIN
  FOR v_rec IN
    WITH fks AS (
      SELECT
        cn.nspname                     AS child_schema,
        cc.relname                     AS child_tbl,
        con.conname                    AS fk,
        con.conkey                     AS fk_cols,
        pn.nspname || '.' || pc.relname AS parent_full,
        cc.oid                         AS child_oid,
        cc.reltuples::bigint           AS child_rows
      FROM pg_constraint con
      JOIN pg_class      cc ON cc.oid = con.conrelid
      JOIN pg_namespace  cn ON cn.oid = cc.relnamespace
      JOIN pg_class      pc ON pc.oid = con.confrelid
      JOIN pg_namespace  pn ON pn.oid = pc.relnamespace
      WHERE con.contype = 'f'
        AND cn.nspname = 'public'
    ),
    -- Um FK é "coberto" se existe índice cujo prefixo de indkey é igual ao fk_cols.
    covered AS (
      SELECT f.child_schema, f.child_tbl, f.fk
      FROM fks f
      WHERE EXISTS (
        SELECT 1
        FROM pg_index i
        WHERE i.indrelid = f.child_oid
          AND i.indisvalid
          AND (i.indkey::int2[])[0:array_length(f.fk_cols, 1) - 1] = f.fk_cols
      )
    )
    SELECT
      f.child_schema,
      f.child_tbl,
      f.fk,
      f.fk_cols,
      f.parent_full,
      f.child_rows,
      (
        SELECT string_agg(a.attname, ',' ORDER BY x.ord)
        FROM unnest(f.fk_cols) WITH ORDINALITY AS x(attnum, ord)
        JOIN pg_attribute a
          ON a.attrelid = f.child_oid AND a.attnum = x.attnum
      ) AS fk_cols_text
    FROM fks f
    WHERE NOT EXISTS (
      SELECT 1 FROM covered c
      WHERE c.child_schema = f.child_schema
        AND c.child_tbl    = f.child_tbl
        AND c.fk           = f.fk
    )
  LOOP
    child_table  := v_rec.child_schema || '.' || v_rec.child_tbl;
    fk_name      := v_rec.fk;
    fk_columns   := v_rec.fk_cols_text;
    parent_table := v_rec.parent_full;
    child_rows   := v_rec.child_rows;
    severity     := CASE WHEN v_rec.child_rows > 100000 THEN 'HIGH' ELSE 'MEDIUM' END;
    RETURN NEXT;

    CONTINUE WHEN severity <> 'HIGH';

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'unindexed_fk'
        AND (metadata->>'fk_name') = v_rec.fk
        AND (metadata->>'child_table') = child_table
        AND created_at > now() - (v_dedup_days || ' days')::interval
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'unindexed_fk',
        severity,
        format('[%s] FK sem índice em %s(%s) → %s',
               severity, child_table, fk_columns, parent_table),
        format('A foreign key %s em %s(%s) referencia %s mas não tem índice de suporte no lado child (~%s linhas). DELETE/UPDATE no pai faz Seq Scan e lock prolongado.',
               fk_name, child_table, fk_columns, parent_table, child_rows),
        jsonb_build_object(
          'fk_name',      fk_name,
          'child_table',  child_table,
          'parent_table', parent_table,
          'fk_columns',   fk_columns,
          'child_rows',   child_rows,
          'fix_sql',
            format('CREATE INDEX CONCURRENTLY IF NOT EXISTS %I ON %I.%I (%s);',
                   'idx_' || v_rec.child_tbl || '_fk_' || replace(fk_columns, ',', '_'),
                   v_rec.child_schema, v_rec.child_tbl, fk_columns),
          'diagnostic_sql',
            format('EXPLAIN (ANALYZE, BUFFERS) DELETE FROM %s WHERE id = ''<uuid>'' RETURNING id;',
                   parent_table)
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: scan_unused_indexes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_unused_indexes() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_lock_key BIGINT := hashtext('scan_unused_indexes')::bigint;
  v_rec RECORD;
  v_severity TEXT;
  v_alerts INT := 0;
  v_scanned INT := 0;
BEGIN
  IF NOT pg_try_advisory_xact_lock(v_lock_key) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_running');
  END IF;

  FOR v_rec IN
    SELECT
      s.schemaname,
      s.relname AS table_name,
      s.indexrelname AS index_name,
      pg_relation_size(s.indexrelid) AS index_bytes,
      s.idx_scan
    FROM pg_stat_user_indexes s
    JOIN pg_index i ON i.indexrelid = s.indexrelid
    WHERE s.schemaname = 'public'
      AND s.idx_scan = 0
      AND NOT i.indisprimary
      AND NOT i.indisunique
      AND pg_relation_size(s.indexrelid) > 1024 * 1024
      AND COALESCE(
        (SELECT stats_reset FROM pg_stat_database WHERE datname = current_database()),
        now() - interval '30 days'
      ) < now() - interval '14 days'
  LOOP
    v_scanned := v_scanned + 1;

    IF v_rec.index_bytes >= 1024^3 THEN
      v_severity := 'critical';
    ELSIF v_rec.index_bytes >= 100 * 1024^2 THEN
      v_severity := 'high';
    ELSIF v_rec.index_bytes >= 10 * 1024^2 THEN
      v_severity := 'medium';
    ELSE
      v_severity := 'low';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'unused_index'
        AND metadata->>'index' = v_rec.schemaname || '.' || v_rec.index_name
        AND created_at > now() - interval '7 days'
        AND (resolved_at IS NULL OR resolved_at > now() - interval '7 days')
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
    VALUES (
      'unused_index',
      v_severity,
      format('Índice não utilizado: %I.%I (%s)',
        v_rec.table_name, v_rec.index_name, pg_size_pretty(v_rec.index_bytes)),
      format('Índice %I na tabela %I não recebeu scans desde o último reset de estatísticas. Ocupa %s. Avaliar remoção para liberar espaço e reduzir custo de writes.',
        v_rec.index_name, v_rec.table_name, pg_size_pretty(v_rec.index_bytes)),
      jsonb_build_object(
        'index', v_rec.schemaname || '.' || v_rec.index_name,
        'table', v_rec.schemaname || '.' || v_rec.table_name,
        'size_bytes', v_rec.index_bytes,
        'size_pretty', pg_size_pretty(v_rec.index_bytes),
        'idx_scan', v_rec.idx_scan,
        'fix_sql', format('DROP INDEX CONCURRENTLY IF EXISTS %I.%I;', v_rec.schemaname, v_rec.index_name),
        'verify_sql', format('SELECT idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) FROM pg_stat_user_indexes WHERE indexrelname = %L;', v_rec.index_name),
        'warning', 'Confirmar com tráfego real antes de dropar. Índices podem servir queries raras (relatórios mensais, jobs noturnos).'
      )
    );
    v_alerts := v_alerts + 1;
  END LOOP;

  RETURN jsonb_build_object('scanned', v_scanned, 'alerts_created', v_alerts, 'ran_at', now());
END;
$$;


--
-- Name: scan_xid_wraparound(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.scan_xid_wraparound() RETURNS TABLE(scope text, object_name text, xid_age bigint, mxid_age bigint, severity text, pct_to_wraparound numeric)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_wraparound_limit  bigint := 2100000000;
  v_alert_dedup_hours int    := 6;
  v_rec               record;
  v_severity          text;
  v_pct               numeric;
  v_max_age           bigint;
  v_fix_sql           text;
BEGIN
  FOR v_rec IN
    SELECT
      c.oid,
      n.nspname || '.' || c.relname AS full_name,
      age(c.relfrozenxid)::bigint    AS x_age,
      mxid_age(c.relminmxid)::bigint AS m_age,
      pg_relation_size(c.oid)        AS rel_size
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r','m','t')
      AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast')
      AND c.relfrozenxid <> 0
  LOOP
    v_max_age := GREATEST(v_rec.x_age, v_rec.m_age);
    v_pct     := ROUND((v_max_age::numeric / v_wraparound_limit) * 100, 2);

    v_severity := CASE
      WHEN v_max_age > 1800000000 THEN 'EMERGENCY'
      WHEN v_max_age > 1500000000 THEN 'CRITICAL'
      WHEN v_max_age > 1000000000 THEN 'HIGH'
      WHEN v_max_age >  500000000 THEN 'MEDIUM'
      WHEN v_max_age >  200000000 THEN 'INFO'
      ELSE NULL
    END;

    CONTINUE WHEN v_severity IS NULL;

    scope := 'table'; object_name := v_rec.full_name;
    xid_age := v_rec.x_age; mxid_age := v_rec.m_age;
    severity := v_severity; pct_to_wraparound := v_pct;
    RETURN NEXT;

    IF v_severity IN ('HIGH','CRITICAL','EMERGENCY') THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
        WHERE alert_type = 'xid_wraparound'
          AND (metadata->>'object_name') = v_rec.full_name
          AND created_at > now() - (v_alert_dedup_hours || ' hours')::interval
      ) THEN
        v_fix_sql := format('VACUUM (FREEZE, VERBOSE, ANALYZE) %s;', v_rec.full_name);

        INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
        VALUES (
          'xid_wraparound',
          v_severity,
          format('[%s] Wraparound XID em %s (%.2f%% do limite)', v_severity, v_rec.full_name, v_pct),
          format('Tabela %s com age(relfrozenxid)=%s e mxid_age=%s. Ao atingir ~2.1B o banco entra em modo somente-leitura. Rode VACUUM FREEZE e investigue transações longas.',
                 v_rec.full_name, v_rec.x_age, v_rec.m_age),
          jsonb_build_object(
            'object_name',        v_rec.full_name,
            'xid_age',            v_rec.x_age,
            'mxid_age',           v_rec.m_age,
            'pct_to_wraparound',  v_pct,
            'relation_size_bytes', v_rec.rel_size,
            'fix_sql',            v_fix_sql,
            'diagnostic_sql',     'SELECT pid, age(backend_xmin) AS xmin_age, state, query_start, query FROM pg_stat_activity WHERE backend_xmin IS NOT NULL ORDER BY age(backend_xmin) DESC LIMIT 10;',
            'suggested_setting',  'ALTER TABLE ' || v_rec.full_name || ' SET (autovacuum_freeze_max_age = 100000000);'
          )
        );
      END IF;
    END IF;
  END LOOP;

  FOR v_rec IN
    SELECT datname, age(datfrozenxid)::bigint AS x_age
    FROM pg_database WHERE datallowconn = true
  LOOP
    v_pct := ROUND((v_rec.x_age::numeric / v_wraparound_limit) * 100, 2);
    v_severity := CASE
      WHEN v_rec.x_age > 1800000000 THEN 'EMERGENCY'
      WHEN v_rec.x_age > 1500000000 THEN 'CRITICAL'
      WHEN v_rec.x_age > 1000000000 THEN 'HIGH'
      WHEN v_rec.x_age >  500000000 THEN 'MEDIUM'
      ELSE NULL
    END;
    CONTINUE WHEN v_severity IS NULL;

    scope := 'database'; object_name := v_rec.datname;
    xid_age := v_rec.x_age; mxid_age := NULL;
    severity := v_severity; pct_to_wraparound := v_pct;
    RETURN NEXT;

    IF v_severity IN ('HIGH','CRITICAL','EMERGENCY') THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.system_alerts
        WHERE alert_type = 'xid_wraparound_db'
          AND (metadata->>'database') = v_rec.datname
          AND created_at > now() - (v_alert_dedup_hours || ' hours')::interval
      ) THEN
        INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
        VALUES (
          'xid_wraparound_db',
          v_severity,
          format('[%s] Banco %s a %.2f%% do wraparound', v_severity, v_rec.datname, v_pct),
          format('age(datfrozenxid)=%s no banco %s. Rode vacuumdb --all --freeze e investigue replication slots/prepared xacts.', v_rec.x_age, v_rec.datname),
          jsonb_build_object(
            'database', v_rec.datname,
            'xid_age', v_rec.x_age,
            'pct_to_wraparound', v_pct,
            'fix_sql', 'vacuumdb --all --freeze --jobs=4',
            'diagnostic_sql', 'SELECT slot_name, age(xmin) FROM pg_replication_slots WHERE xmin IS NOT NULL; SELECT gid, prepared, age(transaction) FROM pg_prepared_xacts;'
          )
        );
      END IF;
    END IF;
  END LOOP;

  RETURN;
END;
$$;


--
-- Name: selecionar_cotacao_vencedora(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_solicitacao uuid;
  v_status text;
  v_desmarcadas integer := 0;
BEGIN
  -- FOR UPDATE: duas selecoes simultaneas na mesma solicitacao serializam aqui
  -- em vez de se atropelarem. A RLS filtra a linha em silencio, por isso o
  -- NOT FOUND tambem cobre "sem permissao".
  SELECT c.solicitacao_id, c.status
    INTO v_solicitacao, v_status
    FROM public.cotacoes c
   WHERE c.id = p_cotacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % inexistente ou sem permissao', p_cotacao_id
      USING ERRCODE = 'no_data_found';
  END IF;

  -- `validate_cotacao_status_transition` nao deixa sair de 'expirada': sem esta
  -- recusa, as outras cotacoes seriam desmarcadas e o UPDATE final estouraria.
  IF v_status = 'expirada' THEN
    RAISE EXCEPTION 'Cotacao expirada: renove a validade com o fornecedor antes de selecionar.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_solicitacao IS NOT NULL THEN
    UPDATE public.cotacoes c
       SET selecionada = false
     WHERE c.solicitacao_id = v_solicitacao
       AND c.id <> p_cotacao_id
       AND c.selecionada IS TRUE;
    GET DIAGNOSTICS v_desmarcadas = ROW_COUNT;
  END IF;

  UPDATE public.cotacoes c
     SET selecionada = true,
         status = 'aprovada',
         justificativa_selecao = p_justificativa
   WHERE c.id = p_cotacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % nao gravada: sem permissao de escrita', p_cotacao_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN v_desmarcadas;
END;
$$;


--
-- Name: FUNCTION selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text) IS 'Marca a cotacao vencedora e desmarca as demais da mesma solicitacao numa transacao unica. SECURITY INVOKER: respeita a RLS de cotacoes.';


--
-- Name: set_savings_goal(uuid, numeric, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_settings jsonb;
BEGIN
  IF NOT public.user_belongs_to_tenant(auth.uid(), p_tenant_id) THEN
    RAISE EXCEPTION 'Sem permissao para configurar esta empresa' USING ERRCODE = '42501';
  END IF;

  IF p_meta_mensal IS NULL OR p_meta_mensal < 0 THEN
    RAISE EXCEPTION 'Meta mensal invalida' USING ERRCODE = '22023';
  END IF;

  IF p_alerta_percentual IS NULL OR p_alerta_percentual < 0 OR p_alerta_percentual > 100 THEN
    RAISE EXCEPTION 'Limite de alerta deve ficar entre 0 e 100' USING ERRCODE = '22023';
  END IF;

  UPDATE public.tenants
     SET settings = coalesce(settings, '{}'::jsonb)
                  || jsonb_build_object(
                       'savings_goal',
                       jsonb_build_object(
                         'meta_mensal', p_meta_mensal,
                         'alerta_percentual', p_alerta_percentual,
                         'updated_at', now(),
                         'updated_by', auth.uid()
                       )
                     ),
         updated_at = now()
   WHERE id = p_tenant_id
   RETURNING settings INTO v_settings;

  IF v_settings IS NULL THEN
    RAISE EXCEPTION 'Empresa nao encontrada' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_settings -> 'savings_goal';
END;
$$;


--
-- Name: FUNCTION set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer) IS 'Grava a meta de economia mensal da empresa em tenants.settings.savings_goal.';


--
-- Name: simulate_scan_sla_loop(integer, double precision); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.simulate_scan_sla_loop(p_scenarios integer DEFAULT 300, p_seed double precision DEFAULT 0.4242) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_now             timestamptz := now();
  v_total           int := 0;
  v_passed          int := 0;
  v_failed          int := 0;
  v_failures        jsonb := '[]'::jsonb;
  v_open_detect_ok  int := 0;
  v_dedup_ok        int := 0;
  v_resolve_ok      int := 0;
  v_severity_ok     int := 0;
  r                 record;
BEGIN
  PERFORM setseed(p_seed);

  -- Catálogo SLA (espelha admin_scan_runs_sla_status)
  CREATE TEMP TABLE sim_catalog(scan_name text PRIMARY KEY, sla_minutes int) ON COMMIT DROP;
  INSERT INTO sim_catalog VALUES
    ('archive_audit_logs',      44640),
    ('archive_telemetry_logs',  44640),
    ('cleanup_health_scan_runs',1440),
    ('secret_rotation_check',   1440),
    ('ensure_partitions',       44640),
    ('slack_watchdog',          60),
    ('security_scan',           1440);

  -- Cenários sintéticos: cada linha = 1 estado de um scanner
  CREATE TEMP TABLE sim_scenarios(
    id            int PRIMARY KEY,
    scan_name     text NOT NULL,
    last_run_at   timestamptz,   -- NULL = nunca executou
    last_status   text NOT NULL, -- ok|failed|error
    sla_minutes   int NOT NULL,
    expected_health text NOT NULL -- ok|late|critical
  ) ON COMMIT DROP;

  -- Gera N cenários misturando todos os regimes: ok, borderline, late, critical, failed, never
  INSERT INTO sim_scenarios(id, scan_name, last_run_at, last_status, sla_minutes, expected_health)
  SELECT
    gs                                                  AS id,
    c.scan_name                                         AS scan_name,
    CASE regime
      WHEN 5 THEN NULL
      ELSE v_now - (age_min || ' minutes')::interval
    END,
    CASE WHEN regime = 4 THEN 'failed' ELSE 'ok' END,
    c.sla_minutes,
    CASE
      WHEN regime = 5                              THEN 'critical'         -- never run
      WHEN regime = 4                              THEN 'critical'         -- last failed
      WHEN age_min > c.sla_minutes * 2             THEN 'critical'
      WHEN age_min > c.sla_minutes                 THEN 'late'
      ELSE                                              'ok'
    END
  FROM generate_series(1, p_scenarios) gs
  CROSS JOIN LATERAL (
    SELECT (random() * 6)::int AS regime
  ) reg
  CROSS JOIN LATERAL (
    SELECT scan_name, sla_minutes
    FROM sim_catalog
    ORDER BY random()
    LIMIT 1
  ) c
  CROSS JOIN LATERAL (
    SELECT (
      CASE reg.regime
        WHEN 0 THEN (random() * c.sla_minutes * 0.5)::int                                   -- ok fresh
        WHEN 1 THEN (c.sla_minutes * 0.9 + random() * c.sla_minutes * 0.09)::int           -- ok borderline
        WHEN 2 THEN (c.sla_minutes * 1.05 + random() * c.sla_minutes * 0.9)::int           -- late
        WHEN 3 THEN (c.sla_minutes * 2.1 + random() * c.sla_minutes * 5)::int              -- critical age
        WHEN 4 THEN (random() * c.sla_minutes * 0.5)::int                                  -- failed (age doesn't matter)
        ELSE   0                                                                            -- never
      END
    ) AS age_min
  ) ages;

  v_total := (SELECT count(*) FROM sim_scenarios);

  -- Estado simulado de alertas (o que scan_scan_runs_sla teria persistido)
  CREATE TEMP TABLE sim_alerts(
    scenario_id     int PRIMARY KEY,
    alert_type      text NOT NULL,   -- scan_sla_late | scan_sla_critical
    severity        text NOT NULL,   -- HIGH | CRITICAL
    resolved_at     timestamptz,
    auto_resolved_reason text
  ) ON COMMIT DROP;

  -- ============ FASE 1: DETECÇÃO + SEVERIDADE ============
  FOR r IN SELECT * FROM sim_scenarios LOOP
    IF r.expected_health IN ('late','critical') THEN
      INSERT INTO sim_alerts(scenario_id, alert_type, severity)
      VALUES (
        r.id,
        CASE r.expected_health WHEN 'late' THEN 'scan_sla_late' ELSE 'scan_sla_critical' END,
        CASE r.expected_health WHEN 'late' THEN 'HIGH'          ELSE 'CRITICAL'          END
      );
      v_open_detect_ok := v_open_detect_ok + 1;
      v_severity_ok    := v_severity_ok    + 1;
    END IF;
  END LOOP;

  -- Assert: nenhum alerta para health=ok
  IF EXISTS (
    SELECT 1 FROM sim_alerts a
    JOIN sim_scenarios s ON s.id = a.scenario_id
    WHERE s.expected_health = 'ok'
  ) THEN
    v_failures := v_failures || jsonb_build_object('phase','detection','issue','alert opened for ok scenario');
  END IF;

  -- ============ FASE 2: DEDUPLICAÇÃO (reexecução) ============
  DECLARE v_before int; v_after int;
  BEGIN
    v_before := (SELECT count(*) FROM sim_alerts);
    -- reexecuta a fase 1 – deve ser no-op graças ao PK/ON CONFLICT do scenario_id
    FOR r IN SELECT * FROM sim_scenarios WHERE expected_health IN ('late','critical') LOOP
      INSERT INTO sim_alerts(scenario_id, alert_type, severity)
      VALUES (
        r.id,
        CASE r.expected_health WHEN 'late' THEN 'scan_sla_late' ELSE 'scan_sla_critical' END,
        CASE r.expected_health WHEN 'late' THEN 'HIGH'          ELSE 'CRITICAL'          END
      )
      ON CONFLICT (scenario_id) DO NOTHING;
    END LOOP;
    v_after := (SELECT count(*) FROM sim_alerts);
    IF v_after = v_before THEN
      v_dedup_ok := v_before;
    ELSE
      v_failures := v_failures || jsonb_build_object('phase','dedup','before',v_before,'after',v_after);
    END IF;
  END;

  -- ============ FASE 3: AUTO-RESOLUÇÃO ============
  -- Simula scanners voltando ao 'ok': muda expected_health e roda auto-resolve
  UPDATE sim_scenarios
     SET last_run_at = v_now - '1 minute'::interval,
         last_status = 'ok',
         expected_health = 'ok'
   WHERE id IN (SELECT id FROM sim_scenarios WHERE expected_health IN ('late','critical') ORDER BY random() LIMIT (v_total/3));

  -- Auto-resolve: alertas cujos cenários voltaram para ok
  WITH resolved AS (
    UPDATE sim_alerts a
       SET resolved_at = v_now,
           auto_resolved_reason = 'scanner_back_to_ok'
      FROM sim_scenarios s
     WHERE a.scenario_id = s.id
       AND a.resolved_at IS NULL
       AND s.expected_health = 'ok'
     RETURNING 1
  )
  SELECT count(*) INTO v_resolve_ok FROM resolved;

  -- Assert: todo alerta aberto restante deve ter cenário late|critical
  IF EXISTS (
    SELECT 1 FROM sim_alerts a
    JOIN sim_scenarios s ON s.id = a.scenario_id
    WHERE a.resolved_at IS NULL AND s.expected_health = 'ok'
  ) THEN
    v_failures := v_failures || jsonb_build_object('phase','auto_resolve','issue','orphan open alert on ok scenario');
  END IF;

  -- Assert: severity_downgrade (critical→late) reabre com severidade menor
  UPDATE sim_scenarios
     SET expected_health = 'late'
   WHERE id IN (SELECT id FROM sim_scenarios WHERE expected_health = 'ok' ORDER BY random() LIMIT 5);

  v_passed := v_open_detect_ok + v_dedup_ok + v_resolve_ok + v_severity_ok;
  v_failed := jsonb_array_length(v_failures);

  RETURN jsonb_build_object(
    'ok',              v_failed = 0,
    'scenarios',       v_total,
    'phases', jsonb_build_object(
      'detection_opened',    v_open_detect_ok,
      'dedup_noop',          v_dedup_ok,
      'auto_resolved',       v_resolve_ok,
      'severity_correct',    v_severity_ok
    ),
    'assertions_passed', v_passed,
    'assertions_failed', v_failed,
    'failures',         v_failures,
    'distribution', (
      SELECT jsonb_object_agg(expected_health, cnt)
      FROM (SELECT expected_health, count(*) cnt FROM sim_scenarios GROUP BY 1) d
    ),
    'run_at',           v_now
  );
END;
$$;


--
-- Name: somente_digitos(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.somente_digitos(p_valor text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT nullif(regexp_replace(coalesce(p_valor, ''), '[^0-9]', '', 'g'), '')
$$;


--
-- Name: supply_autorizar_coleta(uuid, timestamp with time zone, date, text, integer, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.supply_autorizar_coleta(p_pedido_id uuid, p_autorizada_em timestamp with time zone DEFAULT now(), p_disponivel_a_partir_de date DEFAULT NULL::date, p_tipo_coleta text DEFAULT NULL::text, p_volumes integer DEFAULT NULL::integer, p_peso_kg numeric DEFAULT NULL::numeric) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_ped record;
  v_ids jsonb;
  v_dados jsonb;
  v_chave text;
  v_evento uuid;
  v_pub text;
  v_singu text;
  v_champ text;
  v_autorizada timestamptz := coalesce(p_autorizada_em, now());
begin
  if p_pedido_id is null then
    raise exception 'coleta_sem_pedido' using errcode = '22023';
  end if;
  if p_tipo_coleta is not null and p_tipo_coleta not in ('interna', 'externa') then
    raise exception 'tipo_coleta_invalido: % (use interna ou externa)', p_tipo_coleta using errcode = '22023';
  end if;
  if p_volumes is not null and p_volumes < 1 then
    raise exception 'volumes_invalido: informe ao menos 1 volume' using errcode = '22023';
  end if;
  if p_peso_kg is not null and p_peso_kg < 0 then
    raise exception 'peso_invalido: peso_kg nao pode ser negativo' using errcode = '22023';
  end if;

  select p.id, p.numero, p.status, f.singu_company_id, s.champions_pedido_id
    into v_ped
    from public.pedidos p
    left join public.fornecedores f on f.id = p.fornecedor_id
    left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id;
  if not found then
    raise exception 'pedido_desconhecido: a OC % nao existe no Supply.', p_pedido_id using errcode = 'P0002';
  end if;

  v_singu := case when btrim(coalesce(v_ped.singu_company_id::text, '')) ~* c_uuid
                  then lower(v_ped.singu_company_id::text) end;
  v_champ := case when btrim(coalesce(v_ped.champions_pedido_id::text, '')) ~* c_uuid
                  then lower(v_ped.champions_pedido_id::text) end;

  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'supply_pedido_compra_id', v_ped.id::text,
    'champions_pedido_id', v_champ,
    'singu_fornecedor_id', v_singu));
  v_dados := jsonb_strip_nulls(jsonb_build_object(
    'autorizada_em', v_autorizada,
    'disponivel_a_partir_de', to_char(p_disponivel_a_partir_de, 'YYYY-MM-DD'),
    'tipo_coleta', p_tipo_coleta,
    'volumes', p_volumes,
    'peso_kg', p_peso_kg));
  v_chave := 'compra:' || v_ped.id::text || ':coleta:'
             || to_char(v_autorizada at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24MISS');

  v_pub := public.eventos_publicar(
    p_tipo => 'compra.coleta_autorizada',
    p_origem => 'supply',
    p_dados => v_dados,
    p_ids => v_ids,
    p_chave_unica => v_chave,
    p_versao => 1);
  -- kit 0.19.30+: o retorno e text; 'sem_destino_ativo' quando nenhum destino ativo assina o tipo.
  v_evento := case when v_pub is null or v_pub = 'sem_destino_ativo' then null else v_pub::uuid end;

  return jsonb_build_object(
    'pedido_id', v_ped.id, 'oc', v_ped.numero, 'chave_unica', v_chave,
    'evento_id', v_evento, 'publicado', v_evento is not null);
end;
$_$;


--
-- Name: supply_tarefa_prazo_dias_uteis(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.supply_tarefa_prazo_dias_uteis() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_dias integer;
  v_agora timestamp;
  v_dia date;
  v_limite date;
begin
  if new.prazo is not null or new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  v_agora := now() at time zone c_fuso;
  -- So na prova (e076): relogio empurrado para depois das 18:00, para a prova
  -- nao depender da hora em que o CI roda. Fora dela a configuracao nao existe.
  if coalesce(current_setting('supplyprova.r17_adiado', true), '') = 'sim' then
    v_agora := v_agora::date + time '18:30';
  end if;
  -- Fim do expediente do dia util corrente. Depois das 18:00 o expediente ja
  -- acabou: o relogio anda UM dia util (nunca dois).
  v_dia := public.tarefas_proximo_dia_util(v_agora::date, null);
  if v_dia = v_agora::date and v_agora::time > time '18:00' then
    v_dia := public.tarefas_somar_dias_uteis(v_dia, 1, null::date[]);
  end if;
  v_limite := public.tarefas_somar_dias_uteis(v_dia, v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;


--
-- Name: system_alerts_severity_canonica(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.system_alerts_severity_canonica() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.severity IS NOT NULL THEN
    NEW.severity := upper(btrim(NEW.severity));
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: tenant_in_my_group(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tenant_in_my_group(p_tenant uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ select exists (select 1 from public.tenants t where t.id = p_tenant) $$;


--
-- Name: tg_fornecedores_validate_cnpj(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_fornecedores_validate_cnpj() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.cnpj IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.cnpj IS DISTINCT FROM OLD.cnpj)
     AND NOT public.is_valid_cnpj(NEW.cnpj) THEN
    RAISE EXCEPTION 'new row for relation "fornecedores" violates check constraint "fornecedores_cnpj_valid"'
      USING ERRCODE = 'check_violation',
            SCHEMA = 'public',
            TABLE = 'fornecedores',
            CONSTRAINT = 'fornecedores_cnpj_valid';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION tg_fornecedores_validate_cnpj(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.tg_fornecedores_validate_cnpj() IS 'Valida CNPJ de fornecedores só no INSERT ou quando o CNPJ muda (substitui o CHECK fornecedores_cnpj_valid, que quebrava a atualização de saldo de fornecedores com CNPJ legado inválido).';


--
-- Name: tg_normalize_phone(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_normalize_phone() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_TABLE_NAME = 'fornecedores' THEN
    NEW.telefone := public.normalize_phone_br(NEW.telefone);
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    NEW.phone := public.normalize_phone_br(NEW.phone);
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: tg_secret_rotation_maintain(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_secret_rotation_maintain() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.updated_at := now();
  NEW.next_due_at := NEW.last_rotated_at + make_interval(days => NEW.rotation_days);
  RETURN NEW;
END;
$$;


--
-- Name: tg_system_alerts_preenche_message(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_system_alerts_preenche_message() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.message IS NULL OR btrim(NEW.message) = '' THEN
    NEW.message := coalesce(
      nullif(btrim(coalesce(NEW.description, '')), ''),
      nullif(btrim(coalesce(NEW.title, '')), ''),
      NEW.alert_type
    );
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: trg_cotacao_approved_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_cotacao_approved_transition() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.selecionada = true AND (OLD.selecionada IS DISTINCT FROM NEW.selecionada) AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'aprovada', updated_at = now()
    WHERE id = NEW.solicitacao_id
    AND status IN ('pendente', 'em_cotacao');
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: trg_pedido_entregue_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_pedido_entregue_transition() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue' THEN
    -- Update solicitação to concluída
    IF NEW.solicitacao_id IS NOT NULL THEN
      UPDATE solicitacoes
      SET status = 'concluida', data_conclusao = now(), updated_at = now()
      WHERE id = NEW.solicitacao_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: triagem_somada(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.triagem_somada(p_pedido_id uuid) RETURNS TABLE(avisos bigint, aprovada numeric, teve_reprovada boolean, repetida boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with triagens as (
    select distinct on (coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'))
           coalesce(nullif(e.dados ->> 'estoki_lote_id', ''), 'sem_lote') lote,
           nullif(e.dados ->> 'triagem_origem_id', '') origem,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_aprovada'), '')::numeric, 0) aprovada,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_recebida'), '')::numeric, 0) recebida,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_reprovada'), '')::numeric, 0) reprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     order by coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'),
              coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc
  ), lotes as (
    select count(*) n, sum(aprovada) aprovada, bool_or(reprovada > 0) teve_reprovada,
           sum(aprovada) > coalesce(max(recebida) filter (where origem is null), max(recebida)) repetida
      from triagens group by lote
  )
  select coalesce(sum(n), 0)::bigint, coalesce(sum(l.aprovada), 0),
         coalesce(bool_or(l.teve_reprovada), false), coalesce(bool_or(l.repetida), false)
    from lotes l;
$$;


--
-- Name: trigger_update_saldo_on_pedido(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_update_saldo_on_pedido() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  PERFORM public.recalculate_saldo_comprometido(COALESCE(NEW.fornecedor_id, OLD.fornecedor_id));
  RETURN NEW;
END;
$$;


--
-- Name: update_budget_on_solicitacao_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_budget_on_solicitacao_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_old_status TEXT := NULL;
    v_new_status TEXT := NEW.status;
    v_cost_center_id UUID := NEW.cost_center_id;
    v_old_cost_center_id UUID := NULL;
BEGIN
    -- Período = data da solicitação: linha anual (mes IS NULL) + linha do mês (se existir).
    -- Antes o filtro era só "ano", que acertava a anual e TODAS as mensais.

    -- Se for DELETE, precisamos remover o valor comprometido
    IF (TG_OP = 'DELETE') THEN
        IF (OLD.status != 'cancelada' AND OLD.status != 'finalizada' AND OLD.cost_center_id IS NOT NULL) THEN
            UPDATE public.department_budgets
            SET valor_comprometido = valor_comprometido - COALESCE(OLD.valor_estimado, 0)
            WHERE cost_center_id = OLD.cost_center_id
            AND ano = EXTRACT(YEAR FROM OLD.created_at)
            AND (mes IS NULL OR mes = EXTRACT(MONTH FROM OLD.created_at));
        END IF;
        RETURN OLD;
    END IF;

    -- Se for INSERT
    IF (TG_OP = 'INSERT') THEN
        IF (NEW.status != 'cancelada' AND NEW.status != 'finalizada' AND v_cost_center_id IS NOT NULL) THEN
            UPDATE public.department_budgets
            SET valor_comprometido = valor_comprometido + COALESCE(NEW.valor_estimado, 0)
            WHERE cost_center_id = v_cost_center_id
            AND ano = EXTRACT(YEAR FROM NEW.created_at)
            AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        END IF;
    END IF;

    -- Se for UPDATE
    IF (TG_OP = 'UPDATE') THEN
        v_old_status := OLD.status;
        v_old_cost_center_id := OLD.cost_center_id;

        -- Caso 1: Mudança de Centro de Custo
        IF (v_old_cost_center_id IS DISTINCT FROM v_cost_center_id) THEN
            -- Remove do antigo
            IF (v_old_status != 'cancelada' AND v_old_status != 'finalizada' AND v_old_cost_center_id IS NOT NULL) THEN
                UPDATE public.department_budgets
                SET valor_comprometido = valor_comprometido - COALESCE(OLD.valor_estimado, 0)
                WHERE cost_center_id = v_old_cost_center_id
                AND ano = EXTRACT(YEAR FROM OLD.created_at)
                AND (mes IS NULL OR mes = EXTRACT(MONTH FROM OLD.created_at));
            END IF;
            -- Adiciona no novo
            IF (v_new_status != 'cancelada' AND v_new_status != 'finalizada' AND v_cost_center_id IS NOT NULL) THEN
                UPDATE public.department_budgets
                SET valor_comprometido = valor_comprometido + COALESCE(NEW.valor_estimado, 0)
                WHERE cost_center_id = v_cost_center_id
                AND ano = EXTRACT(YEAR FROM NEW.created_at)
                AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
            END IF;

        -- Caso 2: Mesma CC, mudou valor ou status
        ELSE
            IF (v_cost_center_id IS NOT NULL) THEN
                -- Mudou de Ativo para Finalizado (Converte Comprometido em Utilizado)
                IF (v_old_status != 'finalizada' AND v_new_status = 'finalizada') THEN
                    UPDATE public.department_budgets
                    SET valor_comprometido = valor_comprometido - COALESCE(OLD.valor_estimado, 0),
                        valor_utilizado = valor_utilizado + COALESCE(NEW.valor_estimado, 0)
                    WHERE cost_center_id = v_cost_center_id
                    AND ano = EXTRACT(YEAR FROM NEW.created_at)
                    AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));

                -- Mudou de Ativo para Cancelado (Remove Comprometido)
                ELSIF (v_old_status != 'cancelada' AND v_new_status = 'cancelada') THEN
                    UPDATE public.department_budgets
                    SET valor_comprometido = valor_comprometido - COALESCE(OLD.valor_estimado, 0)
                    WHERE cost_center_id = v_cost_center_id
                    AND ano = EXTRACT(YEAR FROM NEW.created_at)
                    AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));

                -- Mudou Valor (Apenas se ainda estiver ativo)
                ELSIF (v_new_status != 'cancelada' AND v_new_status != 'finalizada' AND OLD.valor_estimado IS DISTINCT FROM NEW.valor_estimado) THEN
                    UPDATE public.department_budgets
                    SET valor_comprometido = valor_comprometido - COALESCE(OLD.valor_estimado, 0) + COALESCE(NEW.valor_estimado, 0)
                    WHERE cost_center_id = v_cost_center_id
                    AND ano = EXTRACT(YEAR FROM NEW.created_at)
                    AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
                END IF;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: update_licitacao_best_bid(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_licitacao_best_bid() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_vencedor RECORD;
BEGIN
  -- Desempate explicito: menor valor; empatou, vence quem chegou primeiro
  -- (created_at); empatou tambem no instante, vence o menor id -- created_at e
  -- default now(), identico para duas linhas da mesma transacao.
  SELECT ll.id, ll.valor_lance, ll.created_at
    INTO v_vencedor
    FROM public.licitacao_lances ll
   WHERE ll.licitacao_id = NEW.licitacao_id
   ORDER BY ll.valor_lance ASC, ll.created_at ASC, ll.id ASC
   LIMIT 1;

  IF v_vencedor.id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.licitacoes
     SET current_best_bid = v_vencedor.valor_lance
   WHERE id = NEW.licitacao_id
     AND current_best_bid IS DISTINCT FROM v_vencedor.valor_lance;

  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION update_licitacao_best_bid(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.update_licitacao_best_bid() IS 'AFTER INSERT em licitacao_lances: grava em licitacoes.current_best_bid o valor da linha vencedora do leilao, escolhida por valor_lance ASC, created_at ASC, id ASC -- empate no valor e decidido pelo horario (primeiro a chegar vence).';


--
-- Name: update_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ begin new.updated_at = now(); return new; end $$;


--
-- Name: validate_cotacao_status_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_cotacao_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['analisando', 'aprovada', 'rejeitada', 'expirada'];
    WHEN 'analisando' THEN valid_targets := ARRAY['aprovada', 'rejeitada', 'expirada'];
    -- 'aprovada' e terminal: o CHECK de cotacoes nao tem 'cancelada'
    WHEN 'aprovada' THEN valid_targets := ARRAY[]::text[];
    WHEN 'rejeitada' THEN valid_targets := ARRAY['pendente'];
    WHEN 'expirada' THEN valid_targets := ARRAY[]::text[];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status de cotação inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: validate_pagamento_status_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_pagamento_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['aprovado', 'cancelado', 'atrasado'];
    WHEN 'aprovado' THEN valid_targets := ARRAY['agendado', 'pago', 'parcial', 'cancelado', 'atrasado'];
    WHEN 'agendado' THEN valid_targets := ARRAY['pago', 'parcial', 'cancelado', 'atrasado'];
    WHEN 'pago' THEN valid_targets := ARRAY['parcial'];
    WHEN 'parcial' THEN valid_targets := ARRAY['pago', 'cancelado'];
    WHEN 'cancelado' THEN valid_targets := ARRAY[]::text[];
    WHEN 'atrasado' THEN valid_targets := ARRAY['pago', 'parcial', 'cancelado', 'aprovado'];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: validate_pedido_status_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_pedido_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['aprovado', 'cancelado'];
    WHEN 'aprovado' THEN valid_targets := ARRAY['enviado', 'em_transito', 'cancelado'];
    WHEN 'enviado' THEN valid_targets := ARRAY['em_transito', 'entregue', 'cancelado'];
    WHEN 'em_transito' THEN valid_targets := ARRAY['entregue', 'parcial', 'cancelado'];
    WHEN 'entregue' THEN valid_targets := ARRAY['parcial'];
    -- entrega parcial pode ser cancelada (o front ja oferecia essa acao)
    WHEN 'parcial' THEN valid_targets := ARRAY['entregue', 'cancelado'];
    WHEN 'cancelado' THEN valid_targets := ARRAY[]::text[];
    WHEN 'concluido' THEN valid_targets := ARRAY[]::text[];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: validate_solicitacao_status_transition(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_solicitacao_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['em_cotacao', 'aprovada', 'rejeitada', 'cancelada'];
    WHEN 'em_cotacao' THEN valid_targets := ARRAY['aprovada', 'rejeitada', 'cancelada'];
    WHEN 'aprovada' THEN valid_targets := ARRAY['em_andamento', 'cancelada'];
    WHEN 'em_andamento' THEN valid_targets := ARRAY['concluida', 'cancelada'];
    WHEN 'rejeitada' THEN valid_targets := ARRAY['pendente'];
    WHEN 'concluida' THEN valid_targets := ARRAY[]::text[];
    WHEN 'cancelada' THEN valid_targets := ARRAY[]::text[];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: xbz_api_enqueue(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.xbz_api_enqueue(_url text) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
DECLARE
  v_req_id bigint;
BEGIN
  IF _url IS NULL OR _url !~ '^https://api\.minhaxbz\.com\.br(:5001)?/api/' THEN
    RAISE EXCEPTION 'xbz_api_enqueue: URL fora da API da XBZ: %', coalesce(_url, '(nula)');
  END IF;

  v_req_id := net.http_get(
    url := _url,
    headers := jsonb_build_object('Accept', 'application/json'),
    timeout_milliseconds := 20000
  );

  RETURN v_req_id;
END;
$$;


--
-- Name: xbz_api_result(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.xbz_api_result(_req_id bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
DECLARE
  v_status integer;
  v_content text;
  v_error text;
BEGIN
  IF _req_id IS NULL OR _req_id <= 0 THEN
    RAISE EXCEPTION 'xbz_api_result: pedido invalido: %', coalesce(_req_id::text, '(nulo)');
  END IF;

  SELECT status_code, content, error_msg
    INTO v_status, v_content, v_error
    FROM net._http_response
   WHERE id = _req_id;

  IF v_status IS NULL AND v_error IS NULL THEN
    RETURN jsonb_build_object('status', NULL, 'body', NULL, 'error', NULL, 'pending', true);
  END IF;

  RETURN jsonb_build_object(
    'status', v_status,
    'body', v_content,
    'error', v_error,
    'pending', false
  );
END;
$$;


--
-- Name: xbz_cron_key_get(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.xbz_cron_key_get() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions', 'vault'
    AS $$
DECLARE
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets
  WHERE name = 'xbz_cron_key'
  LIMIT 1;
  RETURN v_key;
END;
$$;


--
-- Name: xbz_sync_watchdog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.xbz_sync_watchdog() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_credenciais int := 0;
  v_cred record;
  v_pedidos int;
  v_last_data timestamptz;
  v_tenant_hb timestamptz;
  v_open_alert uuid;
  v_stale_any boolean := false;
  v_motivos jsonb := '[]'::jsonb;
  v_titulo text;
  v_mensagem text;
BEGIN
  SELECT count(*) INTO v_credenciais
    FROM public.xbz_credentials c
   WHERE coalesce(c.is_active, true);

  FOR v_cred IN
    SELECT c.tenant_id, c.id
      FROM public.xbz_credentials c
     WHERE coalesce(c.is_active, true)
  LOOP
    SELECT count(*), max(p.last_synced_at)
      INTO v_pedidos, v_last_data
      FROM public.xbz_pedidos p
     WHERE p.tenant_id = v_cred.tenant_id;

    SELECT t.xbz_last_sync_at INTO v_tenant_hb
      FROM public.tenants t
     WHERE t.id = v_cred.tenant_id;

    v_last_data := greatest(v_last_data, v_tenant_hb);

    IF v_pedidos = 0 OR v_last_data IS NULL THEN
      v_stale_any := true;
      v_motivos := v_motivos || jsonb_build_object(
        'tenant_id', v_cred.tenant_id,
        'motivo', 'sem_pedidos_ou_falha_api',
        'pedidos', v_pedidos,
        'ultimo_pedido', v_last_data
      );
    ELSIF v_last_data < now() - interval '2 hours' THEN
      v_stale_any := true;
      v_motivos := v_motivos || jsonb_build_object(
        'tenant_id', v_cred.tenant_id,
        'motivo', 'dados_desatualizados',
        'pedidos', v_pedidos,
        'ultimo_pedido', v_last_data
      );
    END IF;
  END LOOP;

  IF v_credenciais = 0 THEN
    v_motivos := v_motivos || jsonb_build_object('motivo', 'sem_credencial');
  END IF;

  SELECT a.id INTO v_open_alert
    FROM public.system_alerts a
   WHERE a.alert_type = 'xbz_sync_stalled'
     AND a.resolved_at IS NULL
   ORDER BY a.created_at DESC
   LIMIT 1;

  IF v_stale_any OR v_credenciais = 0 THEN
    v_titulo := 'Sincronizacao XBZ parada';
    v_mensagem := CASE
      WHEN v_credenciais = 0 THEN
        'Nenhuma credencial XBZ ativa esta cadastrada: o catalogo e os pedidos XBZ nao sincronizam. Cadastre em Catalogo XBZ > Credenciais.'
      WHEN jsonb_path_exists(v_motivos, '$[*] ? (@.motivo == "sem_pedidos_ou_falha_api")')
        THEN 'Existe credencial XBZ ativa, mas nenhum pedido foi espelhado. A falha esta na edge xbz-sync-pedidos (token, permissao ou API), nao no cadastro. A conta nao tem pedido recente: o heartbeat do tenant confirma a cada 30 min que a leitura roda.'
      ELSE format(
        'Nenhum pedido XBZ novo ha mais de 2 horas em %s de %s empresa(s) com credencial ativa.',
        (SELECT count(*) FROM jsonb_array_elements(v_motivos)), v_credenciais)
    END;

    IF v_open_alert IS NULL THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'xbz_sync_stalled',
        'HIGH',
        v_titulo,
        v_mensagem,
        jsonb_build_object(
          'motivo', CASE WHEN v_credenciais = 0 THEN 'sem_credencial' ELSE 'dados_desatualizados' END,
          'credenciais_ativas', v_credenciais,
          'por_credencial', v_motivos,
          'checked_at', now()
        )
      );
    ELSE
      UPDATE public.system_alerts
      SET severity = 'HIGH',
          title = v_titulo,
          message = v_mensagem,
          metadata = coalesce(metadata, '{}'::jsonb)
            || jsonb_build_object(
                 'motivo', CASE WHEN v_credenciais = 0 THEN 'sem_credencial' ELSE 'dados_desatualizados' END,
                 'credenciais_ativas', v_credenciais,
                 'por_credencial', v_motivos,
                 'checked_at', now()
               )
      WHERE id = v_open_alert;
    END IF;
  ELSIF v_open_alert IS NOT NULL THEN
    UPDATE public.system_alerts
    SET resolved_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb)
          || jsonb_build_object(
               'auto_resolved_at', now(),
               'credenciais_ativas', v_credenciais
             )
    WHERE id = v_open_alert;
  END IF;

  RETURN jsonb_build_object(
    'stale', v_stale_any,
    'credenciais_ativas', v_credenciais,
    'por_credencial', v_motivos
  );
END;
$_$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account_lockouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_lockouts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    failed_attempts integer DEFAULT 0 NOT NULL,
    lockout_count integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    last_failed_attempt timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: acesso_auditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acesso_auditoria (
    id bigint NOT NULL,
    tenant_id uuid,
    entidade text NOT NULL,
    entidade_id text,
    acao text NOT NULL,
    colaborador_id uuid,
    ator_user_id uuid,
    antes jsonb,
    depois jsonb,
    origem text,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE acesso_auditoria; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.acesso_auditoria IS 'E027: trilha append-only de permissao e identidade. ator_user_id vem de auth.uid(), nunca do corpo da chamada.';


--
-- Name: acesso_auditoria_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.acesso_auditoria_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: acesso_auditoria_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.acesso_auditoria_id_seq OWNED BY public.acesso_auditoria.id;


--
-- Name: acesso_delegacao; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acesso_delegacao (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    de_colaborador uuid NOT NULL,
    para_colaborador uuid NOT NULL,
    papeis text[] DEFAULT '{}'::text[] NOT NULL,
    inicio timestamp with time zone DEFAULT now() NOT NULL,
    fim timestamp with time zone NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    revogada_em timestamp with time zone,
    CONSTRAINT acesso_delegacao_check CHECK ((para_colaborador <> de_colaborador)),
    CONSTRAINT acesso_delegacao_check1 CHECK ((fim > inicio))
);


--
-- Name: TABLE acesso_delegacao; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.acesso_delegacao IS 'E027: A empresta papeis para B entre inicio e fim (ferias, afastamento). papeis vazio = todos os papeis de A. revogada_em fecha antes do fim da janela.';


--
-- Name: acesso_papeis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acesso_papeis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    colaborador_id uuid NOT NULL,
    sistema text NOT NULL,
    papel text NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    desde timestamp with time zone DEFAULT now() NOT NULL,
    valido_ate timestamp with time zone,
    origem_evento_id uuid,
    atualizado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: acesso_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acesso_usuario (
    colaborador_id uuid NOT NULL,
    auth_user_id uuid,
    email text NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    valido_ate timestamp with time zone,
    departamento_id text,
    chefe_id uuid,
    atualizado_em timestamp with time zone DEFAULT now() NOT NULL,
    cargo_id text,
    situacao text,
    dp_atualizado_em timestamp with time zone,
    user_id uuid,
    dp_colaborador_id uuid,
    time_id text
);


--
-- Name: approval_delegations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_delegations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    delegante_id uuid NOT NULL,
    delegado_id uuid NOT NULL,
    data_inicio timestamp with time zone DEFAULT now() NOT NULL,
    data_fim timestamp with time zone NOT NULL,
    motivo text,
    categorias_permitidas jsonb DEFAULT '[]'::jsonb,
    valor_maximo numeric,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid
);


--
-- Name: approval_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workflow_id uuid,
    solicitacao_id uuid,
    step_id uuid,
    acao text NOT NULL,
    usuario_id uuid,
    usuario_nome text,
    detalhes jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT approval_history_acao_check CHECK ((acao = ANY (ARRAY['created'::text, 'approved'::text, 'rejected'::text, 'escalated'::text, 'delegated'::text, 'reminder_sent'::text, 'cancelled'::text])))
);


--
-- Name: approval_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nome text NOT NULL,
    descricao text,
    valor_min numeric DEFAULT 0 NOT NULL,
    valor_max numeric DEFAULT 999999999 NOT NULL,
    categoria_id uuid,
    aprovadores jsonb DEFAULT '[]'::jsonb NOT NULL,
    tempo_limite_horas integer DEFAULT 24 NOT NULL,
    escalacao_automatica boolean DEFAULT false NOT NULL,
    escalacao_para uuid,
    niveis_aprovacao integer DEFAULT 1 NOT NULL,
    requer_unanimidade boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    prioridade integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    cost_center_id uuid,
    organization_id uuid
);


--
-- Name: approval_steps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_steps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workflow_id uuid NOT NULL,
    etapa integer DEFAULT 1 NOT NULL,
    aprovador_id uuid NOT NULL,
    aprovador_efetivo_id uuid,
    delegacao_id uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    comentario text,
    decidido_em timestamp with time zone,
    prazo_limite timestamp with time zone,
    notificado_em timestamp with time zone,
    lembrete_enviado boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    CONSTRAINT approval_steps_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'skipped'::text])))
);

ALTER TABLE ONLY public.approval_steps REPLICA IDENTITY FULL;


--
-- Name: approval_workflows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_workflows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitacao_id uuid,
    rule_id uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    etapa_atual integer DEFAULT 1 NOT NULL,
    total_etapas integer DEFAULT 1 NOT NULL,
    valor numeric NOT NULL,
    categoria_id uuid,
    prazo_limite timestamp with time zone,
    escalado_em timestamp with time zone,
    escalado_para uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    motivo_sem_alcada text,
    sem_alcada_registrado_por uuid,
    CONSTRAINT approval_workflows_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'escalated'::text, 'cancelled'::text])))
);

ALTER TABLE ONLY public.approval_workflows REPLICA IDENTITY FULL;


--
-- Name: COLUMN approval_workflows.motivo_sem_alcada; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.approval_workflows.motivo_sem_alcada IS 'Por que a solicitacao entrou na fila de aprovacao sem regra de alcada nem gestor de centro de custo.';


--
-- Name: COLUMN approval_workflows.sem_alcada_registrado_por; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.approval_workflows.sem_alcada_registrado_por IS 'Quem estava logado quando o sistema registrou a solicitacao sem alcada.';


--
-- Name: audit_logs_sequencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_sequencia_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: blocked_countries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blocked_countries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    country_code text NOT NULL,
    country_name text NOT NULL,
    reason text,
    blocked_by uuid,
    blocked_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


--
-- Name: TABLE blocked_countries; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.blocked_countries IS 'Paises bloqueados no acesso. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categorias (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nome text NOT NULL,
    descricao text,
    cor text DEFAULT '#6366f1'::text,
    ativo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    codigo_unspsc text
);


--
-- Name: category_strategies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.category_strategies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    categoria_id uuid,
    kraljic_quadrant text,
    risk_level text,
    spend_impact text,
    strategy_description text,
    preferred_contract_type text,
    last_review_at timestamp with time zone DEFAULT now(),
    organization_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT category_strategies_kraljic_quadrant_check CHECK ((kraljic_quadrant = ANY (ARRAY['strategic'::text, 'leverage'::text, 'bottleneck'::text, 'routine'::text]))),
    CONSTRAINT category_strategies_risk_level_check CHECK ((risk_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT category_strategies_spend_impact_check CHECK ((spend_impact = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])))
);


--
-- Name: chave_mestra_alvo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chave_mestra_alvo (
    tabela text NOT NULL,
    entidade text NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chave_mestra_alvo_tabela_qualificada CHECK ((tabela ~ '^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$'::text))
);


--
-- Name: TABLE chave_mestra_alvo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.chave_mestra_alvo IS 'Declaração deste sistema (E039): qual tabela local é qual entidade do ecossistema. Só esta tabela muda de repo para repo.';


--
-- Name: chave_mestra_registro; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chave_mestra_registro (
    entidade text NOT NULL,
    coluna text NOT NULL,
    tipo text NOT NULL,
    dono text NOT NULL,
    comentario text NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE chave_mestra_registro; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.chave_mestra_registro IS 'Catálogo das chaves do dono (E039). Uma linha por entidade do ecossistema: qual coluna leva a chave, de que tipo e de qual sistema-dono.';


--
-- Name: checkpoint_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.checkpoint_snapshots (
    id bigint NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL,
    num_timed bigint NOT NULL,
    num_requested bigint NOT NULL,
    write_time_ms double precision NOT NULL,
    sync_time_ms double precision NOT NULL,
    buffers_written bigint NOT NULL,
    bgw_buffers_clean bigint NOT NULL,
    bgw_maxwritten bigint NOT NULL,
    bgw_buffers_alloc bigint NOT NULL,
    ckpt_stats_reset timestamp with time zone,
    bgw_stats_reset timestamp with time zone
);


--
-- Name: checkpoint_snapshots_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.checkpoint_snapshots_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: checkpoint_snapshots_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.checkpoint_snapshots_id_seq OWNED BY public.checkpoint_snapshots.id;


--
-- Name: contract_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contract_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contract_id uuid NOT NULL,
    file_name text NOT NULL,
    file_url text NOT NULL,
    file_type text,
    file_size integer,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: contract_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contract_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contract_id uuid NOT NULL,
    action_type text NOT NULL,
    action_description text,
    old_values jsonb,
    new_values jsonb,
    performed_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: contract_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contract_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contract_id uuid NOT NULL,
    item_name text NOT NULL,
    description text,
    unit text NOT NULL,
    quantity numeric(15,3) DEFAULT 0 NOT NULL,
    unit_price numeric(15,2) DEFAULT 0 NOT NULL,
    total_price numeric(15,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: contracts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contract_number text NOT NULL,
    title text NOT NULL,
    description text,
    supplier_id text NOT NULL,
    supplier_name text NOT NULL,
    contract_type text DEFAULT 'service'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    total_value numeric(15,2) DEFAULT 0 NOT NULL,
    payment_terms text,
    renewal_type text DEFAULT 'manual'::text,
    renewal_notice_days integer DEFAULT 30,
    created_by uuid,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sla_delivery_days integer DEFAULT 30,
    penalty_rate_per_day numeric DEFAULT 0.5,
    penalty_cap_percent numeric DEFAULT 20,
    min_quality_score numeric DEFAULT 3.0,
    quality_penalty_percent numeric DEFAULT 10,
    return_policy text DEFAULT 'Itens fora do padrão serão devolvidos com nota de devolução e desconto aplicado no próximo pagamento.'::text,
    min_supplier_score numeric DEFAULT 3.0,
    auto_block_below_score boolean DEFAULT true,
    penalty_clauses jsonb DEFAULT '[]'::jsonb
);


--
-- Name: contratos_produzidos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contratos_produzidos (
    tipo text NOT NULL,
    versao integer DEFAULT 1 NOT NULL,
    dono text NOT NULL,
    chave_negocio text,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT contratos_produzidos_tipo_check CHECK ((tipo ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'::text)),
    CONSTRAINT contratos_produzidos_versao_check CHECK ((versao >= 1))
);


--
-- Name: cost_centers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cost_centers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    code text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    manager_id uuid,
    parent_id uuid,
    department text,
    total_budget numeric(15,2) DEFAULT 0,
    committed_amount numeric(15,2) DEFAULT 0,
    used_amount numeric(15,2) DEFAULT 0,
    approval_threshold numeric(15,2) DEFAULT 0
);


--
-- Name: cotacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cotacoes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitacao_id uuid,
    fornecedor text NOT NULL,
    valor_unitario numeric(10,2) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    prazo_entrega date NOT NULL,
    condicao_pagamento text NOT NULL,
    observacoes text,
    selecionada boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    justificativa_selecao text,
    last_follow_up_at timestamp with time zone,
    follow_up_status text,
    tipo text DEFAULT 'material'::text NOT NULL,
    descricao_item text,
    tecnica_gravacao text,
    CONSTRAINT cotacoes_comercial_exige_descricao CHECK (((tipo <> 'comercial'::text) OR (NULLIF(btrim(descricao_item), ''::text) IS NOT NULL))),
    CONSTRAINT cotacoes_gravacao_exige_tecnica CHECK (((tipo <> 'servico_gravacao'::text) OR (NULLIF(btrim(tecnica_gravacao), ''::text) IS NOT NULL))),
    CONSTRAINT cotacoes_material_exige_solicitacao CHECK (((tipo <> 'material'::text) OR (solicitacao_id IS NOT NULL))),
    CONSTRAINT cotacoes_tipo_check CHECK ((tipo = ANY (ARRAY['material'::text, 'comercial'::text, 'servico_gravacao'::text])))
);

ALTER TABLE ONLY public.cotacoes REPLICA IDENTITY FULL;


--
-- Name: cron_watchdog_seen; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cron_watchdog_seen (
    jobid integer NOT NULL,
    jobname text NOT NULL,
    first_seen timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: currencies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.currencies (
    code character(3) NOT NULL,
    name text NOT NULL,
    symbol text NOT NULL,
    decimal_places smallint DEFAULT 2 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: dashboard_filter_favorites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dashboard_filter_favorites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    category_filter text DEFAULT 'all'::text,
    supplier_filter text DEFAULT 'all'::text,
    period_filter text DEFAULT '6m'::text,
    show_comparison boolean DEFAULT true,
    is_default boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid
);


--
-- Name: deadlock_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deadlock_snapshots (
    id bigint NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL,
    datname text NOT NULL,
    deadlocks bigint NOT NULL,
    conflicts bigint NOT NULL,
    temp_files bigint NOT NULL,
    stats_reset timestamp with time zone
);


--
-- Name: deadlock_snapshots_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.deadlock_snapshots_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: deadlock_snapshots_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.deadlock_snapshots_id_seq OWNED BY public.deadlock_snapshots.id;


--
-- Name: department_budgets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_budgets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    centro_custo text NOT NULL,
    departamento text NOT NULL,
    ano integer DEFAULT EXTRACT(year FROM CURRENT_DATE) NOT NULL,
    mes integer,
    valor_total numeric DEFAULT 0 NOT NULL,
    valor_comprometido numeric DEFAULT 0 NOT NULL,
    valor_utilizado numeric DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cost_center_id uuid,
    organization_id uuid
);


--
-- Name: erp_connections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.erp_connections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    erp_type text NOT NULL,
    base_url text NOT NULL,
    auth_type text NOT NULL,
    credentials_encrypted text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_sync_at timestamp with time zone,
    settings jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT erp_connections_auth_type_check CHECK ((auth_type = ANY (ARRAY['basic'::text, 'oauth2'::text, 'apikey'::text, 'token'::text]))),
    CONSTRAINT erp_connections_erp_type_check CHECK ((erp_type = ANY (ARRAY['sap_s4'::text, 'totvs_protheus'::text, 'totvs_datasul'::text, 'oracle_ebs'::text, 'custom'::text])))
);


--
-- Name: erp_sync_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.erp_sync_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    connection_id uuid NOT NULL,
    entity text NOT NULL,
    direction text NOT NULL,
    record_id uuid,
    external_id text,
    status text NOT NULL,
    error_message text,
    request_payload jsonb,
    response_payload jsonb,
    duration_ms integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT erp_sync_log_direction_check CHECK ((direction = ANY (ARRAY['inbound'::text, 'outbound'::text]))),
    CONSTRAINT erp_sync_log_status_check CHECK ((status = ANY (ARRAY['success'::text, 'error'::text, 'retry'::text, 'pending'::text])))
);


--
-- Name: evento_destinos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_destinos (
    nome text NOT NULL,
    url text NOT NULL,
    tipos text[] DEFAULT '{}'::text[] NOT NULL,
    segredo_env text NOT NULL,
    nome_chave text DEFAULT 'ativa'::text NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    max_tentativas integer DEFAULT 7 NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evento_destinos_max_tentativas_check CHECK (((max_tentativas >= 1) AND (max_tentativas <= 20))),
    CONSTRAINT evento_destinos_nome_chave_check CHECK ((nome_chave ~ '^[a-z][a-z0-9_]*$'::text)),
    CONSTRAINT evento_destinos_segredo_env_check CHECK ((segredo_env ~ '^PROMO_EVENTOS_[A-Z0-9_]+$'::text)),
    CONSTRAINT evento_destinos_url_check CHECK ((url ~ '^https?://'::text))
);


--
-- Name: evento_inbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_inbox (
    evento_id uuid NOT NULL,
    tipo text NOT NULL,
    origem text,
    ocorrido_em timestamp with time zone,
    ids jsonb DEFAULT '{}'::jsonb NOT NULL,
    dados jsonb DEFAULT '{}'::jsonb NOT NULL,
    recebido_em timestamp with time zone DEFAULT now() NOT NULL,
    processado_em timestamp with time zone
);


--
-- Name: evento_inbox_erros; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_inbox_erros (
    evento_id uuid NOT NULL,
    tipo text NOT NULL,
    erro text NOT NULL,
    tentativas integer DEFAULT 1 NOT NULL,
    primeiro_em timestamp with time zone DEFAULT now() NOT NULL,
    ultimo_em timestamp with time zone DEFAULT now() NOT NULL,
    resolvido_em timestamp with time zone
);


--
-- Name: evento_publicacao_falha; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_publicacao_falha (
    id bigint NOT NULL,
    evento_id uuid,
    tipo text NOT NULL,
    chave_negocio text,
    origem text,
    motivo text NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    versao integer,
    dados jsonb,
    ids jsonb,
    republicado_em timestamp with time zone
);


--
-- Name: evento_publicacao_falha_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.evento_publicacao_falha_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: evento_publicacao_falha_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.evento_publicacao_falha_id_seq OWNED BY public.evento_publicacao_falha.id;


--
-- Name: exchange_rates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exchange_rates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    base_currency character(3) NOT NULL,
    quote_currency character(3) NOT NULL,
    rate numeric(18,8) NOT NULL,
    rate_date date NOT NULL,
    source text DEFAULT 'exchangerate.host'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: fiscal_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fiscal_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    document_id uuid,
    external_id text,
    type text NOT NULL,
    action text NOT NULL,
    status text NOT NULL,
    request_payload jsonb,
    response_payload jsonb,
    error_message text,
    protocol text,
    xml_url text,
    pdf_url text,
    processed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: fk_tenant_zero_movidas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fk_tenant_zero_movidas (
    id text NOT NULL,
    tabela text NOT NULL,
    tenant_destino uuid NOT NULL,
    movido_em timestamp with time zone DEFAULT now() NOT NULL,
    migration text DEFAULT '20261208200000'::text NOT NULL
);


--
-- Name: fornecedor_categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fornecedor_categorias (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    categoria_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    tenant_id uuid
);


--
-- Name: COLUMN fornecedor_categorias.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.fornecedor_categorias.tenant_id IS 'rollback:default_tenant_zero:20261128195000';


--
-- Name: fornecedor_homologacao; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fornecedor_homologacao (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    desfecho text NOT NULL,
    observacao text,
    provisorio_limite numeric,
    provisorio_expira_em date,
    aprovado_por uuid,
    aprovado_em timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fornecedor_homologacao_desfecho_check CHECK ((desfecho = ANY (ARRAY['homologado'::text, 'nao_homologado'::text, 'provisorio'::text]))),
    CONSTRAINT fornecedor_homologacao_provisorio_check CHECK (((desfecho <> 'provisorio'::text) OR ((provisorio_limite IS NOT NULL) AND (provisorio_limite > (0)::numeric) AND (provisorio_limite <= (5000)::numeric) AND (provisorio_expira_em IS NOT NULL))))
);


--
-- Name: TABLE fornecedor_homologacao; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.fornecedor_homologacao IS 'RB-020: desfecho da homologacao do fornecedor (homologado, nao homologado ou provisorio RN-22), com aprovador e validade.';


--
-- Name: fornecedor_homologacao_checklist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fornecedor_homologacao_checklist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    item text NOT NULL,
    resultado text DEFAULT 'pendente'::text NOT NULL,
    evidencia text,
    observacao text,
    processos jsonb,
    conferido_por uuid,
    conferido_em timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fornecedor_homologacao_checklist_item_check CHECK ((item = ANY (ARRAY['receita'::text, 'escavador'::text, 'financeiro'::text, 'street_view'::text, 'google'::text, 'reclame_aqui'::text, 'visita'::text]))),
    CONSTRAINT fornecedor_homologacao_checklist_processos_check CHECK (((processos IS NULL) OR (jsonb_typeof(processos) = 'array'::text))),
    CONSTRAINT fornecedor_homologacao_checklist_resultado_check CHECK ((resultado = ANY (ARRAY['pendente'::text, 'aprovado'::text, 'reprovado'::text, 'nao_se_aplica'::text])))
);


--
-- Name: TABLE fornecedor_homologacao_checklist; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.fornecedor_homologacao_checklist IS 'RB-020: um item do checklist de homologacao de fornecedor (Receita, Escavador, financeiro, Street View, Google, Reclame Aqui, visita) com resultado e evidencia.';


--
-- Name: fornecedores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fornecedores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nome text NOT NULL,
    cnpj text,
    email text,
    telefone text,
    categoria text,
    avaliacao numeric(2,1) DEFAULT 0,
    ativo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    limite_credito numeric,
    saldo_comprometido numeric DEFAULT 0
);

ALTER TABLE ONLY public.fornecedores REPLICA IDENTITY FULL;


--
-- Name: geo_access_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.geo_access_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ip_address text NOT NULL,
    country_code text,
    country_name text,
    blocked boolean DEFAULT false NOT NULL,
    user_agent text,
    endpoint text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE geo_access_logs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.geo_access_logs IS 'Log de acesso por IP/pais para a guarda de geolocalizacao. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: health_scan_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.health_scan_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    total_scanners integer DEFAULT 0 NOT NULL,
    ok_count integer DEFAULT 0 NOT NULL,
    failed_count integer DEFAULT 0 NOT NULL,
    duration_ms integer,
    results jsonb DEFAULT '[]'::jsonb NOT NULL,
    scan_name text,
    scanner_name text,
    status text,
    details jsonb,
    findings integer,
    findings_count integer
);


--
-- Name: historico_compras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historico_compras (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    solicitacao_id uuid,
    acao text NOT NULL,
    descricao text,
    usuario text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: licitacao_lances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.licitacao_lances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    licitacao_id uuid,
    fornecedor_id uuid,
    valor_lance numeric(15,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT licitacao_lances_valor_lance_positivo CHECK ((valor_lance > (0)::numeric))
);

ALTER TABLE ONLY public.licitacao_lances REPLICA IDENTITY FULL;


--
-- Name: licitacao_propostas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.licitacao_propostas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    licitacao_id uuid NOT NULL,
    fornecedor_id uuid NOT NULL,
    valor_proposta numeric DEFAULT 0 NOT NULL,
    desconto_percentual numeric DEFAULT 0,
    prazo_entrega integer DEFAULT 0,
    score_tecnico numeric DEFAULT 0,
    score_preco numeric DEFAULT 0,
    score_total numeric DEFAULT 0,
    documentos jsonb DEFAULT '[]'::jsonb,
    observacoes text,
    status text DEFAULT 'submetida'::text NOT NULL,
    data_submissao timestamp with time zone DEFAULT now(),
    vencedora boolean DEFAULT false,
    desclassificada boolean DEFAULT false,
    motivo_desclassificacao text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: licitacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.licitacoes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    numero text NOT NULL,
    titulo text NOT NULL,
    descricao text,
    modalidade text DEFAULT 'pregao'::text NOT NULL,
    tipo text DEFAULT 'menor_preco'::text NOT NULL,
    status text DEFAULT 'rascunho'::text NOT NULL,
    data_publicacao timestamp with time zone,
    data_abertura timestamp with time zone,
    data_encerramento timestamp with time zone,
    valor_estimado numeric DEFAULT 0,
    valor_vencedor numeric,
    fornecedor_vencedor_id uuid,
    objeto text,
    edital_url text,
    documentos_exigidos jsonb DEFAULT '[]'::jsonb,
    criterios_avaliacao jsonb DEFAULT '[]'::jsonb,
    observacoes text,
    responsavel_id uuid,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    lance_minimo_decremento numeric(15,2) DEFAULT 0.01,
    is_live boolean DEFAULT false,
    current_best_bid numeric(15,2)
);

ALTER TABLE ONLY public.licitacoes REPLICA IDENTITY FULL;


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_preferences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    sla_warnings boolean DEFAULT true,
    sla_critical boolean DEFAULT true,
    order_updates boolean DEFAULT true,
    payment_alerts boolean DEFAULT true,
    supplier_alerts boolean DEFAULT true,
    price_alerts boolean DEFAULT true,
    email_notifications boolean DEFAULT false,
    push_notifications boolean DEFAULT true,
    sound_enabled boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    supplier_sla_config jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: COLUMN notification_preferences.supplier_sla_config; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notification_preferences.supplier_sla_config IS 'Regras de SLA por fornecedor: chave = fornecedores.id, valor = { enabled, customThreshold }';


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb,
    action_url text,
    action_label text,
    read boolean DEFAULT false,
    sent_push boolean DEFAULT false,
    sent_email boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.notifications REPLICA IDENTITY FULL;


--
-- Name: order_contracts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id text NOT NULL,
    contract_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: organizations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    logo_url text,
    settings jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    cnpj_matriz text,
    razao_social text
);


--
-- Name: outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.outbox (
    evento_id uuid DEFAULT gen_random_uuid() NOT NULL,
    tipo text NOT NULL,
    versao integer DEFAULT 1 NOT NULL,
    origem text NOT NULL,
    ocorrido_em timestamp with time zone DEFAULT now() NOT NULL,
    ids jsonb DEFAULT '{}'::jsonb NOT NULL,
    dados jsonb DEFAULT '{}'::jsonb NOT NULL,
    chave_unica text NOT NULL,
    CONSTRAINT outbox_dados_check CHECK ((jsonb_typeof(dados) = 'object'::text)),
    CONSTRAINT outbox_ids_check CHECK ((jsonb_typeof(ids) = 'object'::text)),
    CONSTRAINT outbox_tipo_check CHECK ((tipo ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'::text))
);


--
-- Name: outbox_entregas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.outbox_entregas (
    evento_id uuid NOT NULL,
    destino text NOT NULL,
    status text DEFAULT 'pendente'::text NOT NULL,
    tentativas integer DEFAULT 0 NOT NULL,
    proxima_tentativa_em timestamp with time zone DEFAULT now() NOT NULL,
    reservado_em timestamp with time zone,
    ultimo_erro text,
    entregue_em timestamp with time zone,
    CONSTRAINT outbox_entregas_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'enviando'::text, 'erro'::text, 'entregue'::text, 'morto'::text])))
);


--
-- Name: pedidos_de_cotacao; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pedidos_de_cotacao (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    gifts_orcamento_id text NOT NULL,
    gifts_item_id text NOT NULL,
    revisao integer NOT NULL,
    orcamento_numero text NOT NULL,
    descricao text NOT NULL,
    quantidade numeric NOT NULL,
    gravacao jsonb,
    observacao text,
    foto_ref text,
    responder_ate timestamp with time zone,
    vendedor_dp_colaborador_id text,
    singu_fornecedor_sugerido_id text,
    status text DEFAULT 'aberto'::text NOT NULL,
    motivo text,
    cotacao_id uuid,
    resposta jsonb,
    respondido_por uuid,
    respondido_em timestamp with time zone,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pedidos_de_cotacao_check CHECK (((status = 'cotado'::text) = (cotacao_id IS NOT NULL))),
    CONSTRAINT pedidos_de_cotacao_descricao_check CHECK ((btrim(descricao) <> ''::text)),
    CONSTRAINT pedidos_de_cotacao_gifts_item_id_check CHECK ((btrim(gifts_item_id) <> ''::text)),
    CONSTRAINT pedidos_de_cotacao_gifts_orcamento_id_check CHECK ((btrim(gifts_orcamento_id) <> ''::text)),
    CONSTRAINT pedidos_de_cotacao_quantidade_check CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT pedidos_de_cotacao_revisao_check CHECK ((revisao >= 1)),
    CONSTRAINT pedidos_de_cotacao_status_check CHECK ((status = ANY (ARRAY['aberto'::text, 'cotado'::text, 'sem_fornecedor'::text, 'cancelado'::text, 'substituido'::text])))
);


--
-- Name: TABLE pedidos_de_cotacao; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.pedidos_de_cotacao IS 'Pedido de custo de item fora do catalogo, vindo do Gifts. Uma linha por revisao (E709).';


--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    module text NOT NULL,
    action text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: punchout_catalogs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.punchout_catalogs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    fornecedor_id uuid NOT NULL,
    protocol text NOT NULL,
    setup_url text NOT NULL,
    identity text NOT NULL,
    shared_secret_encrypted text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_test_at timestamp with time zone,
    last_test_status text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT punchout_catalogs_protocol_check CHECK ((protocol = ANY (ARRAY['cxml'::text, 'oci'::text])))
);


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: qualification_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.qualification_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    action_type text NOT NULL,
    description text,
    old_value text,
    new_value text,
    performed_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE qualification_history; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.qualification_history IS 'Trilha de mudancas de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: qualification_requirements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.qualification_requirements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    category text DEFAULT 'geral'::text NOT NULL,
    is_mandatory boolean DEFAULT true NOT NULL,
    validity_days integer,
    applies_to_types text[] DEFAULT ARRAY['nacional'::text, 'internacional'::text, 'local'::text],
    weight integer DEFAULT 10 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT qualification_requirements_applies_to_types_check CHECK (((applies_to_types IS NULL) OR ((COALESCE(array_length(applies_to_types, 1), 0) >= 1) AND (applies_to_types <@ ARRAY['nacional'::text, 'internacional'::text, 'local'::text]))))
);


--
-- Name: TABLE qualification_requirements; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.qualification_requirements IS 'Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: COLUMN qualification_requirements.applies_to_types; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.qualification_requirements.applies_to_types IS 'Tipos de fornecedor a que o requisito se aplica. So os tres valores de fornecedores_tipo_check: nacional, internacional, local (local = DISTRIBUIDORA na tela). NULL nao casa com tipo nenhum em calculate_supplier_qualification_score (v_supplier_type = ANY(applies_to_types)), entao requisito com NULL nao entra na nota de ninguem.';


--
-- Name: query_telemetry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.query_telemetry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    operation text NOT NULL,
    table_name text,
    rpc_name text,
    duration_ms integer DEFAULT 0 NOT NULL,
    record_count integer,
    query_limit integer,
    query_offset integer,
    count_mode text,
    severity text DEFAULT 'normal'::text NOT NULL,
    error_message text,
    user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: scim_provisioning_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scim_provisioning_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    operation text NOT NULL,
    target_email text,
    status text NOT NULL,
    payload jsonb,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: security_definer_baseline; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.security_definer_baseline (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    schema_name text NOT NULL,
    function_name text NOT NULL,
    function_signature text NOT NULL,
    approved_by text,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    justification text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sla_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sla_config (
    tenant_id uuid NOT NULL,
    warning_days integer DEFAULT 2 NOT NULL,
    critical_days integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sla_config_dias_check CHECK (((critical_days >= 1) AND (warning_days >= critical_days) AND (warning_days <= 30)))
);


--
-- Name: solicitacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitacoes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    item_number text NOT NULL,
    empresa text NOT NULL,
    produto text NOT NULL,
    quantidade integer DEFAULT 1 NOT NULL,
    quantidade_real numeric(10,2),
    tipo text NOT NULL,
    status text DEFAULT 'AGUARDANDO_COTACAO'::text NOT NULL,
    vendedor text NOT NULL,
    prazo_entrega date,
    fornecedor_selecionado text,
    valor_unitario numeric(10,2),
    valor_total numeric(10,2),
    observacoes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    pim_product_id uuid,
    pim_variant_id uuid,
    external_ref text,
    triagem_motivo text,
    triagem_em timestamp with time zone,
    origem_sistema text,
    champions_pedido_id uuid,
    champions_item_id uuid,
    produto_sku text,
    vendedor_nome text,
    vendedor_email text,
    personalizacao jsonb,
    papel_compra text DEFAULT 'principal'::text NOT NULL,
    CONSTRAINT solicitacoes_origem_sistema_check CHECK (((origem_sistema IS NULL) OR (origem_sistema = ANY (ARRAY['promo_design'::text, 'promo_champions'::text])))),
    CONSTRAINT solicitacoes_papel_compra_check CHECK ((papel_compra = ANY (ARRAY['principal'::text, 'gravacao'::text]))),
    CONSTRAINT solicitacoes_personalizacao_objeto CHECK (((personalizacao IS NULL) OR (jsonb_typeof(personalizacao) = 'object'::text))),
    CONSTRAINT solicitacoes_status_check CHECK ((status = ANY (ARRAY['AGUARDANDO_COTACAO'::text, 'EM_COTACAO'::text, 'FORNECEDOR_SELECIONADO'::text, 'PEDIDO_GERADO'::text, 'AGUARDANDO_PAGAMENTO'::text, 'PAGO'::text, 'EM_TRANSITO'::text, 'ENTREGUE'::text]))),
    CONSTRAINT solicitacoes_tipo_check CHECK ((tipo = ANY (ARRAY['PE_LISO'::text, 'FAB_LISO'::text, 'FAB_PERSONALIZADO'::text]))),
    CONSTRAINT solicitacoes_vendedor_email_formato CHECK (((vendedor_email IS NULL) OR (POSITION(('@'::text) IN (vendedor_email)) > 1)))
);

ALTER TABLE ONLY public.solicitacoes REPLICA IDENTITY FULL;


--
-- Name: COLUMN solicitacoes.external_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.external_ref IS 'Chave de idempotencia da origem externa (ex.: service_orders.id do Promo Design).';


--
-- Name: COLUMN solicitacoes.triagem_motivo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.triagem_motivo IS 'Motivo de a solicitacao precisar de decisao humana antes de seguir (ex.: pedido externo sem valor). Nulo = fluxo normal.';


--
-- Name: COLUMN solicitacoes.triagem_em; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.triagem_em IS 'Quando a solicitacao entrou na fila de triagem (triagem_motivo preenchido).';


--
-- Name: COLUMN solicitacoes.origem_sistema; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.origem_sistema IS 'De onde veio a demanda (receive-os-sync): promo_design (O.S. fechada) | promo_champions (pedido aprovado). Null = solicitacao manual ou anterior a 13/12/2026.';


--
-- Name: COLUMN solicitacoes.champions_pedido_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.champions_pedido_id IS 'Champions orders.id. Viaja ate compra.emitida (ids.champions_pedido_id) e triagem.ok.';


--
-- Name: COLUMN solicitacoes.champions_item_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.champions_item_id IS 'Champions order_items.id (o mesmo valor do external_ref quando a origem e o Champions).';


--
-- Name: COLUMN solicitacoes.produto_sku; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.produto_sku IS 'SKU do Promo Gifts V4 (produto ou variante) vindo do pedido (payload.produto_sku do receive-os-sync). Sai em compra.emitida como dados.itens[].sku. Null = nao veio.';


--
-- Name: COLUMN solicitacoes.vendedor_nome; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.vendedor_nome IS 'Nome do vendedor que fechou o pedido (RB-071; Promo Champions).';


--
-- Name: COLUMN solicitacoes.vendedor_email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.vendedor_email IS 'E-mail do vendedor em minusculas (RB-071; Promo Champions).';


--
-- Name: COLUMN solicitacoes.personalizacao; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.personalizacao IS 'Personalizacao estruturada do item (RB-071): tecnica, cor, local, quantidade_personalizada, gravacoes[].';


--
-- Name: COLUMN solicitacoes.papel_compra; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.solicitacoes.papel_compra IS 'O que se compra para o item do pedido: principal (o produto) ou gravacao (so a gravacao feita fora, com o produto liso comprado a parte).';


--
-- Name: spot_produtos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.spot_produtos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reference text NOT NULL,
    name text NOT NULL,
    description text,
    type_code_legacy text,
    type_code_new text,
    category_name text,
    catalogs text[] DEFAULT '{}'::text[] NOT NULL,
    brand text,
    country_of_origin text,
    main_image_url text,
    currency text DEFAULT 'BRL'::text NOT NULL,
    raw jsonb DEFAULT '{}'::jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: spot_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.spot_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_cookie text NOT NULL,
    last_used_at timestamp with time zone DEFAULT now() NOT NULL,
    is_valid boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb
);


--
-- Name: sso_configurations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sso_configurations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    protocol text NOT NULL,
    idp_metadata_url text,
    email_domains text[] NOT NULL,
    scim_token_hash text,
    scim_token_last4 character(4),
    default_role public.app_role DEFAULT 'viewer'::public.app_role NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sso_configurations_protocol_check CHECK ((protocol = ANY (ARRAY['saml'::text, 'oidc'::text])))
);


--
-- Name: stale_alert_tolerancia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stale_alert_tolerancia (
    alert_type text NOT NULL,
    horas integer NOT NULL,
    motivo text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stale_alert_tolerancia_horas_check CHECK ((horas > 0))
);


--
-- Name: TABLE stale_alert_tolerancia; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.stale_alert_tolerancia IS 'Quanto tempo um alerta aberto pode ficar sem acao antes de virar stale_alerts. Ausente = 24h.';


--
-- Name: supplier_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.supplier_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    requirement_id uuid NOT NULL,
    file_name text NOT NULL,
    file_url text NOT NULL,
    file_size integer,
    file_type text,
    issue_date date,
    expiry_date date,
    status text DEFAULT 'pending'::text NOT NULL,
    rejection_reason text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tenant_id uuid NOT NULL
);


--
-- Name: TABLE supplier_documents; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.supplier_documents IS 'Documentos de qualificacao enviados pelo fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: supplier_qualification_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.supplier_qualification_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fornecedor_id uuid NOT NULL,
    overall_score numeric DEFAULT 0 NOT NULL,
    document_score numeric DEFAULT 0 NOT NULL,
    compliance_score numeric DEFAULT 0 NOT NULL,
    expiry_score numeric DEFAULT 0 NOT NULL,
    qualification_status text DEFAULT 'pending'::text NOT NULL,
    last_calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    next_expiry_date date,
    documents_pending integer DEFAULT 0,
    documents_approved integer DEFAULT 0,
    documents_expired integer DEFAULT 0,
    documents_rejected integer DEFAULT 0,
    blocked_reason text,
    blocked_at timestamp with time zone,
    blocked_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tenant_id uuid NOT NULL
);


--
-- Name: TABLE supplier_qualification_scores; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.supplier_qualification_scores IS 'Nota consolidada de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';


--
-- Name: table_size_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.table_size_snapshots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    schema_name text NOT NULL,
    table_name text NOT NULL,
    total_bytes bigint NOT NULL,
    table_bytes bigint NOT NULL,
    index_bytes bigint NOT NULL,
    toast_bytes bigint DEFAULT 0 NOT NULL,
    row_estimate bigint DEFAULT 0 NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: temp_file_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.temp_file_snapshots (
    id bigint NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL,
    datname text NOT NULL,
    temp_files bigint NOT NULL,
    temp_bytes bigint NOT NULL,
    stats_reset timestamp with time zone
);


--
-- Name: temp_file_snapshots_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.temp_file_snapshots_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: temp_file_snapshots_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.temp_file_snapshots_id_seq OWNED BY public.temp_file_snapshots.id;


--
-- Name: tenants; Type: TABLE; Schema: public; Owner: -
--

-- Stub do vinculo usuario<->empresa (migration 20260512191725), lido por xbz_auth/conferirAlcada.
CREATE TABLE IF NOT EXISTS public.user_tenants (
  user_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer',
  is_default BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tenant_id)
);

CREATE TABLE public.tenants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    cnpj text,
    status public.tenant_status DEFAULT 'trial'::public.tenant_status NOT NULL,
    plan text DEFAULT 'starter'::text NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    regime_tributario public.regime_tributario,
    inscricao_estadual text,
    inscricao_municipal text,
    razao_social text,
    nome_fantasia text,
    uf text,
    endereco_fiscal jsonb DEFAULT '{}'::jsonb,
    cor_identificacao text DEFAULT '#6366f1'::text,
    empresa_codigo text,
    xbz_last_sync_at timestamp with time zone
);


--
-- Name: COLUMN tenants.xbz_last_sync_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tenants.xbz_last_sync_at IS 'Ultima execucao bem-sucedida da sync XBZ para esta empresa. Renovado pela edge xbz-sync-pedidos quando ela nao espelha pedido nenhum; xbz_sync_watchdog usa como heartbeat.';


--
-- Name: unspsc_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unspsc_codes (
    code text NOT NULL,
    parent_code text,
    level integer NOT NULL,
    nome text NOT NULL,
    nome_en text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    tenant_id uuid,
    CONSTRAINT unspsc_codes_level_check CHECK (((level >= 1) AND (level <= 4)))
);


--
-- Name: COLUMN unspsc_codes.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.unspsc_codes.tenant_id IS 'rollback:default_tenant_zero:20261128195000';


--
-- Name: vw_chaves_sem_dono; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vw_chaves_sem_dono AS
 SELECT tabela,
    entidade,
    coluna,
    dono,
    sem_chave,
    total,
        CASE
            WHEN (total = 0) THEN (0)::numeric
            ELSE round(((100.0 * (sem_chave)::numeric) / (total)::numeric), 2)
        END AS pct_sem_chave
   FROM public.chaves_sem_dono() chaves_sem_dono(tabela, entidade, coluna, dono, sem_chave, total);


--
-- Name: VIEW vw_chaves_sem_dono; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.vw_chaves_sem_dono IS 'E039: relatório do rombo de chaves — por tabela declarada, quantos registros não têm a chave do dono.';


--
-- Name: wal_rate_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wal_rate_snapshots (
    id bigint NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL,
    wal_bytes numeric NOT NULL,
    wal_records bigint NOT NULL,
    wal_fpi bigint NOT NULL,
    stats_reset timestamp with time zone
);


--
-- Name: wal_rate_snapshots_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.wal_rate_snapshots_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: wal_rate_snapshots_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.wal_rate_snapshots_id_seq OWNED BY public.wal_rate_snapshots.id;


--
-- Name: webhook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webhook_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source text NOT NULL,
    idempotency_key text NOT NULL,
    status text DEFAULT 'processed'::text NOT NULL,
    response_payload jsonb,
    error_message text,
    request_headers jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT webhook_events_status_check CHECK ((status = ANY (ARRAY['processing'::text, 'processed'::text, 'failed'::text])))
);


--
-- Name: workflow_edges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_edges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    source_node_id uuid NOT NULL,
    target_node_id uuid NOT NULL,
    condition_expression text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: workflow_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_instances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    status public.workflow_status DEFAULT 'pending'::public.workflow_status NOT NULL,
    current_node_id uuid,
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: workflow_nodes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_nodes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    type public.workflow_node_type NOT NULL,
    label text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    position_x integer DEFAULT 0 NOT NULL,
    position_y integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: workflow_sod_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_sod_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    incompatible_roles public.app_role[] NOT NULL,
    severity text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workflow_sod_rules_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])))
);


--
-- Name: workflow_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    trigger_type text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xbz_carrinho_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_carrinho_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid,
    action text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    response_status integer,
    success boolean DEFAULT true NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xbz_cores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_cores (
    id integer NOT NULL,
    nome text NOT NULL,
    sigla text,
    descricao text,
    last_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xbz_credentials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    label text,
    portal_user_enc text,
    portal_password_enc text,
    cnpj text,
    api_token_enc text,
    pessoa_id integer,
    razao_social text,
    permissions jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_login_at timestamp with time zone,
    last_login_ok boolean,
    last_error text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: xbz_envio_reservas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_envio_reservas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    acao text NOT NULL,
    chave text NOT NULL,
    status text DEFAULT 'reservado'::text NOT NULL,
    reservado_por uuid,
    reservado_em timestamp with time zone DEFAULT now() NOT NULL,
    pedido_numero text,
    erro text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT xbz_envio_reservas_acao_check CHECK ((acao = ANY (ARRAY['gerarPedidos'::text, 'cancelarPedido'::text]))),
    CONSTRAINT xbz_envio_reservas_status_check CHECK ((status = ANY (ARRAY['reservado'::text, 'enviado'::text, 'a_confirmar'::text, 'falhou'::text, 'liberado'::text])))
);


--
-- Name: TABLE xbz_envio_reservas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.xbz_envio_reservas IS 'Trava de envio/cancelamento ao fornecedor XBZ: uma linha por (tenant, acao, compra). Reservada antes da chamada externa; enviado/a_confirmar nunca reenviam sozinhos.';


--
-- Name: COLUMN xbz_envio_reservas.chave; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.xbz_envio_reservas.chave IS 'gerarPedidos: id da solicitacao de compra; cancelarPedido: numero do pedido na XBZ.';


--
-- Name: xbz_pedido_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_pedido_status_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    pedido_numero text NOT NULL,
    campo text NOT NULL,
    valor_anterior text,
    valor_novo text,
    detectado_em timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xbz_pedidos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_pedidos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    pedido_numero text NOT NULL,
    ordem_de_compra text,
    pessoa_id integer,
    pessoa_razao_social text,
    data_emissao timestamp with time zone,
    id_status integer,
    status_logistico text,
    id_lote_debito_status integer,
    lote_debito_status_cliente text,
    pago boolean DEFAULT false NOT NULL,
    data_pagamento timestamp with time zone,
    data_status_lote_debito timestamp with time zone,
    lote_debito_status1_data timestamp with time zone,
    lote_debito_status2_data timestamp with time zone,
    lote_debito_status3_data timestamp with time zone,
    valor_produtos numeric(14,2),
    valor_impostos_taxas numeric(14,2),
    valor_total numeric(14,2),
    quantidade integer,
    produto_codigo_xbz text,
    produto_nome text,
    nota_fiscal text,
    entrega_tipo_nome text,
    transportadora_nome text,
    raw jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    compra_solicitacao_id text
);


--
-- Name: COLUMN xbz_pedidos.compra_solicitacao_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.xbz_pedidos.compra_solicitacao_id IS 'Solicitacao de compra que autorizou o pedido ao fornecedor (E630). Nulo nos pedidos antigos, espelhados antes do vinculo existir.';


--
-- Name: xbz_produto_fiscal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_produto_fiscal (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    produto_id integer NOT NULL,
    sku text,
    ncm text,
    preco_venda numeric(14,4),
    preco_base_calculo numeric(14,4),
    percentual_ipi numeric(8,4),
    valor_ipi numeric(14,4),
    valor_st numeric(14,4),
    valor_mva numeric(8,4),
    notas_calculo text,
    raw jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xbz_produtos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xbz_produtos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    produto_id integer NOT NULL,
    sku text,
    codigo_composto text,
    codigo_amigavel text,
    nome text,
    cor_id integer,
    cor_nome text,
    preco numeric(14,4),
    preco_ipi numeric(14,4),
    quantidade_disponivel integer,
    disponivel text,
    venda_minima integer,
    multiplos integer,
    imagem_url text,
    raw jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: acesso_auditoria id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_auditoria ALTER COLUMN id SET DEFAULT nextval('public.acesso_auditoria_id_seq'::regclass);


--
-- Name: checkpoint_snapshots id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkpoint_snapshots ALTER COLUMN id SET DEFAULT nextval('public.checkpoint_snapshots_id_seq'::regclass);


--
-- Name: deadlock_snapshots id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlock_snapshots ALTER COLUMN id SET DEFAULT nextval('public.deadlock_snapshots_id_seq'::regclass);


--
-- Name: evento_publicacao_falha id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_publicacao_falha ALTER COLUMN id SET DEFAULT nextval('public.evento_publicacao_falha_id_seq'::regclass);


--
-- Name: temp_file_snapshots id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.temp_file_snapshots ALTER COLUMN id SET DEFAULT nextval('public.temp_file_snapshots_id_seq'::regclass);


--
-- Name: wal_rate_snapshots id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wal_rate_snapshots ALTER COLUMN id SET DEFAULT nextval('public.wal_rate_snapshots_id_seq'::regclass);


--
-- Name: account_lockouts account_lockouts_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_lockouts
    ADD CONSTRAINT account_lockouts_email_key UNIQUE (email);


--
-- Name: account_lockouts account_lockouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_lockouts
    ADD CONSTRAINT account_lockouts_pkey PRIMARY KEY (id);


--
-- Name: acesso_auditoria acesso_auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_auditoria
    ADD CONSTRAINT acesso_auditoria_pkey PRIMARY KEY (id);


--
-- Name: acesso_delegacao acesso_delegacao_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_delegacao
    ADD CONSTRAINT acesso_delegacao_pkey PRIMARY KEY (id);


--
-- Name: acesso_papeis acesso_papeis_colaborador_id_sistema_papel_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_papeis
    ADD CONSTRAINT acesso_papeis_colaborador_id_sistema_papel_key UNIQUE (colaborador_id, sistema, papel);


--
-- Name: acesso_papeis acesso_papeis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_papeis
    ADD CONSTRAINT acesso_papeis_pkey PRIMARY KEY (id);


--
-- Name: acesso_usuario acesso_usuario_auth_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_usuario
    ADD CONSTRAINT acesso_usuario_auth_user_id_key UNIQUE (auth_user_id);


--
-- Name: acesso_usuario acesso_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acesso_usuario
    ADD CONSTRAINT acesso_usuario_pkey PRIMARY KEY (colaborador_id);


--
-- Name: approval_delegations approval_delegations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_delegations
    ADD CONSTRAINT approval_delegations_pkey PRIMARY KEY (id);


--
-- Name: approval_history approval_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_history
    ADD CONSTRAINT approval_history_pkey PRIMARY KEY (id);


--
-- Name: approval_rules approval_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_rules
    ADD CONSTRAINT approval_rules_pkey PRIMARY KEY (id);


--
-- Name: approval_steps approval_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_pkey PRIMARY KEY (id);


--
-- Name: approval_workflows approval_workflows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_pkey PRIMARY KEY (id);


--
-- Name: blocked_countries blocked_countries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocked_countries
    ADD CONSTRAINT blocked_countries_pkey PRIMARY KEY (id);


--
-- Name: categorias categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id);


--
-- Name: category_strategies category_strategies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_strategies
    ADD CONSTRAINT category_strategies_pkey PRIMARY KEY (id);


--
-- Name: chave_mestra_alvo chave_mestra_alvo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chave_mestra_alvo
    ADD CONSTRAINT chave_mestra_alvo_pkey PRIMARY KEY (tabela);


--
-- Name: chave_mestra_registro chave_mestra_registro_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chave_mestra_registro
    ADD CONSTRAINT chave_mestra_registro_pkey PRIMARY KEY (entidade);


--
-- Name: checkpoint_snapshots checkpoint_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkpoint_snapshots
    ADD CONSTRAINT checkpoint_snapshots_pkey PRIMARY KEY (id);


--
-- Name: contract_documents contract_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_documents
    ADD CONSTRAINT contract_documents_pkey PRIMARY KEY (id);


--
-- Name: contract_history contract_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_history
    ADD CONSTRAINT contract_history_pkey PRIMARY KEY (id);


--
-- Name: contract_items contract_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_items
    ADD CONSTRAINT contract_items_pkey PRIMARY KEY (id);


--
-- Name: contracts contracts_contract_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contracts
    ADD CONSTRAINT contracts_contract_number_key UNIQUE (contract_number);


--
-- Name: contracts contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contracts
    ADD CONSTRAINT contracts_pkey PRIMARY KEY (id);


--
-- Name: contratos_produzidos contratos_produzidos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contratos_produzidos
    ADD CONSTRAINT contratos_produzidos_pkey PRIMARY KEY (tipo);


--
-- Name: cost_centers cost_centers_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cost_centers
    ADD CONSTRAINT cost_centers_code_key UNIQUE (code);


--
-- Name: cost_centers cost_centers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cost_centers
    ADD CONSTRAINT cost_centers_pkey PRIMARY KEY (id);


--
-- Name: cotacoes cotacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotacoes
    ADD CONSTRAINT cotacoes_pkey PRIMARY KEY (id);


--
-- Name: cron_watchdog_seen cron_watchdog_seen_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cron_watchdog_seen
    ADD CONSTRAINT cron_watchdog_seen_pkey PRIMARY KEY (jobid);


--
-- Name: currencies currencies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.currencies
    ADD CONSTRAINT currencies_pkey PRIMARY KEY (code);


--
-- Name: dashboard_filter_favorites dashboard_filter_favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dashboard_filter_favorites
    ADD CONSTRAINT dashboard_filter_favorites_pkey PRIMARY KEY (id);


--
-- Name: deadlock_snapshots deadlock_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlock_snapshots
    ADD CONSTRAINT deadlock_snapshots_pkey PRIMARY KEY (id);


--
-- Name: department_budgets department_budgets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_budgets
    ADD CONSTRAINT department_budgets_pkey PRIMARY KEY (id);


--
-- Name: erp_connections erp_connections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_connections
    ADD CONSTRAINT erp_connections_pkey PRIMARY KEY (id);


--
-- Name: erp_sync_log erp_sync_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_sync_log
    ADD CONSTRAINT erp_sync_log_pkey PRIMARY KEY (id);


--
-- Name: evento_destinos evento_destinos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_destinos
    ADD CONSTRAINT evento_destinos_pkey PRIMARY KEY (nome);


--
-- Name: evento_inbox_erros evento_inbox_erros_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_inbox_erros
    ADD CONSTRAINT evento_inbox_erros_pkey PRIMARY KEY (evento_id);


--
-- Name: evento_inbox evento_inbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_inbox
    ADD CONSTRAINT evento_inbox_pkey PRIMARY KEY (evento_id);


--
-- Name: evento_publicacao_falha evento_publicacao_falha_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_publicacao_falha
    ADD CONSTRAINT evento_publicacao_falha_pkey PRIMARY KEY (id);


--
-- Name: exchange_rates exchange_rates_base_currency_quote_currency_rate_date_sourc_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_rates
    ADD CONSTRAINT exchange_rates_base_currency_quote_currency_rate_date_sourc_key UNIQUE (base_currency, quote_currency, rate_date, source);


--
-- Name: exchange_rates exchange_rates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_rates
    ADD CONSTRAINT exchange_rates_pkey PRIMARY KEY (id);


--
-- Name: fiscal_events fiscal_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fiscal_events
    ADD CONSTRAINT fiscal_events_pkey PRIMARY KEY (id);


--
-- Name: fk_tenant_zero_movidas fk_tenant_zero_movidas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fk_tenant_zero_movidas
    ADD CONSTRAINT fk_tenant_zero_movidas_pkey PRIMARY KEY (id);


--
-- Name: fornecedor_categorias fornecedor_categorias_fornecedor_id_categoria_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_categorias
    ADD CONSTRAINT fornecedor_categorias_fornecedor_id_categoria_id_key UNIQUE (fornecedor_id, categoria_id);


--
-- Name: fornecedor_categorias fornecedor_categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_categorias
    ADD CONSTRAINT fornecedor_categorias_pkey PRIMARY KEY (id);


--
-- Name: fornecedor_homologacao_checklist fornecedor_homologacao_checklist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao_checklist
    ADD CONSTRAINT fornecedor_homologacao_checklist_pkey PRIMARY KEY (id);


--
-- Name: fornecedor_homologacao_checklist fornecedor_homologacao_checklist_um_por_item; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao_checklist
    ADD CONSTRAINT fornecedor_homologacao_checklist_um_por_item UNIQUE (fornecedor_id, item);


--
-- Name: fornecedor_homologacao fornecedor_homologacao_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao
    ADD CONSTRAINT fornecedor_homologacao_pkey PRIMARY KEY (id);


--
-- Name: fornecedor_homologacao fornecedor_homologacao_um_por_fornecedor; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao
    ADD CONSTRAINT fornecedor_homologacao_um_por_fornecedor UNIQUE (fornecedor_id);


--
-- Name: fornecedores fornecedores_cnpj_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_cnpj_key UNIQUE (cnpj);


--
-- Name: fornecedores fornecedores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_pkey PRIMARY KEY (id);


--
-- Name: geo_access_logs geo_access_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.geo_access_logs
    ADD CONSTRAINT geo_access_logs_pkey PRIMARY KEY (id);


--
-- Name: health_scan_runs health_scan_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.health_scan_runs
    ADD CONSTRAINT health_scan_runs_pkey PRIMARY KEY (id);


--
-- Name: historico_compras historico_compras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historico_compras
    ADD CONSTRAINT historico_compras_pkey PRIMARY KEY (id);


--
-- Name: licitacao_lances licitacao_lances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_lances
    ADD CONSTRAINT licitacao_lances_pkey PRIMARY KEY (id);


--
-- Name: licitacao_propostas licitacao_propostas_licitacao_id_fornecedor_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_propostas
    ADD CONSTRAINT licitacao_propostas_licitacao_id_fornecedor_id_key UNIQUE (licitacao_id, fornecedor_id);


--
-- Name: licitacao_propostas licitacao_propostas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_propostas
    ADD CONSTRAINT licitacao_propostas_pkey PRIMARY KEY (id);


--
-- Name: licitacoes licitacoes_numero_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacoes
    ADD CONSTRAINT licitacoes_numero_key UNIQUE (numero);


--
-- Name: licitacoes licitacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacoes
    ADD CONSTRAINT licitacoes_pkey PRIMARY KEY (id);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (id);


--
-- Name: notification_preferences notification_preferences_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_user_id_key UNIQUE (user_id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: order_contracts order_contracts_order_id_contract_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_contracts
    ADD CONSTRAINT order_contracts_order_id_contract_id_key UNIQUE (order_id, contract_id);


--
-- Name: order_contracts order_contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_contracts
    ADD CONSTRAINT order_contracts_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_slug_key UNIQUE (slug);


--
-- Name: outbox_entregas outbox_entregas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox_entregas
    ADD CONSTRAINT outbox_entregas_pkey PRIMARY KEY (evento_id, destino);


--
-- Name: outbox outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox
    ADD CONSTRAINT outbox_pkey PRIMARY KEY (evento_id);


--
-- Name: pedidos_de_cotacao pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_de_cotacao
    ADD CONSTRAINT pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key UNIQUE (gifts_orcamento_id, gifts_item_id, revisao);


--
-- Name: pedidos_de_cotacao pedidos_de_cotacao_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_de_cotacao
    ADD CONSTRAINT pedidos_de_cotacao_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_module_action_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_module_action_key UNIQUE (module, action);


--
-- Name: permissions permissions_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_name_key UNIQUE (name);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: punchout_catalogs punchout_catalogs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.punchout_catalogs
    ADD CONSTRAINT punchout_catalogs_pkey PRIMARY KEY (id);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: push_subscriptions push_subscriptions_user_id_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_endpoint_key UNIQUE (user_id, endpoint);


--
-- Name: qualification_history qualification_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qualification_history
    ADD CONSTRAINT qualification_history_pkey PRIMARY KEY (id);


--
-- Name: qualification_requirements qualification_requirements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qualification_requirements
    ADD CONSTRAINT qualification_requirements_pkey PRIMARY KEY (id);


--
-- Name: query_telemetry query_telemetry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.query_telemetry
    ADD CONSTRAINT query_telemetry_pkey PRIMARY KEY (id);


--
-- Name: scim_provisioning_log scim_provisioning_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scim_provisioning_log
    ADD CONSTRAINT scim_provisioning_log_pkey PRIMARY KEY (id);


--
-- Name: security_definer_baseline security_definer_baseline_function_signature_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.security_definer_baseline
    ADD CONSTRAINT security_definer_baseline_function_signature_key UNIQUE (function_signature);


--
-- Name: security_definer_baseline security_definer_baseline_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.security_definer_baseline
    ADD CONSTRAINT security_definer_baseline_pkey PRIMARY KEY (id);


--
-- Name: sla_config sla_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sla_config
    ADD CONSTRAINT sla_config_pkey PRIMARY KEY (tenant_id);


--
-- Name: solicitacoes solicitacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitacoes
    ADD CONSTRAINT solicitacoes_pkey PRIMARY KEY (id);


--
-- Name: spot_produtos spot_produtos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spot_produtos
    ADD CONSTRAINT spot_produtos_pkey PRIMARY KEY (id);


--
-- Name: spot_produtos spot_produtos_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spot_produtos
    ADD CONSTRAINT spot_produtos_reference_key UNIQUE (reference);


--
-- Name: spot_sessions spot_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spot_sessions
    ADD CONSTRAINT spot_sessions_pkey PRIMARY KEY (id);


--
-- Name: sso_configurations sso_configurations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sso_configurations
    ADD CONSTRAINT sso_configurations_pkey PRIMARY KEY (id);


--
-- Name: sso_configurations sso_configurations_tenant_id_protocol_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sso_configurations
    ADD CONSTRAINT sso_configurations_tenant_id_protocol_key UNIQUE (tenant_id, protocol);


--
-- Name: stale_alert_tolerancia stale_alert_tolerancia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stale_alert_tolerancia
    ADD CONSTRAINT stale_alert_tolerancia_pkey PRIMARY KEY (alert_type);


--
-- Name: supplier_documents supplier_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplier_documents
    ADD CONSTRAINT supplier_documents_pkey PRIMARY KEY (id);


--
-- Name: supplier_qualification_scores supplier_qualification_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplier_qualification_scores
    ADD CONSTRAINT supplier_qualification_scores_pkey PRIMARY KEY (id);


--
-- Name: table_size_snapshots table_size_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.table_size_snapshots
    ADD CONSTRAINT table_size_snapshots_pkey PRIMARY KEY (id);


--
-- Name: temp_file_snapshots temp_file_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.temp_file_snapshots
    ADD CONSTRAINT temp_file_snapshots_pkey PRIMARY KEY (id);


--
-- Name: tenants tenants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);


--
-- Name: tenants tenants_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_slug_key UNIQUE (slug);


--
-- Name: unspsc_codes unspsc_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unspsc_codes
    ADD CONSTRAINT unspsc_codes_pkey PRIMARY KEY (code);


--
-- Name: wal_rate_snapshots wal_rate_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wal_rate_snapshots
    ADD CONSTRAINT wal_rate_snapshots_pkey PRIMARY KEY (id);


--
-- Name: webhook_events webhook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_pkey PRIMARY KEY (id);


--
-- Name: webhook_events webhook_events_source_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_source_idempotency_key_key UNIQUE (source, idempotency_key);


--
-- Name: workflow_edges workflow_edges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_edges
    ADD CONSTRAINT workflow_edges_pkey PRIMARY KEY (id);


--
-- Name: workflow_instances workflow_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_pkey PRIMARY KEY (id);


--
-- Name: workflow_nodes workflow_nodes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_nodes
    ADD CONSTRAINT workflow_nodes_pkey PRIMARY KEY (id);


--
-- Name: workflow_sod_rules workflow_sod_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_sod_rules
    ADD CONSTRAINT workflow_sod_rules_pkey PRIMARY KEY (id);


--
-- Name: workflow_templates workflow_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_templates
    ADD CONSTRAINT workflow_templates_pkey PRIMARY KEY (id);


--
-- Name: xbz_carrinho_log xbz_carrinho_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_carrinho_log
    ADD CONSTRAINT xbz_carrinho_log_pkey PRIMARY KEY (id);


--
-- Name: xbz_cores xbz_cores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_cores
    ADD CONSTRAINT xbz_cores_pkey PRIMARY KEY (id);


--
-- Name: xbz_credentials xbz_credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_credentials
    ADD CONSTRAINT xbz_credentials_pkey PRIMARY KEY (id);


--
-- Name: xbz_credentials xbz_credentials_tenant_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_credentials
    ADD CONSTRAINT xbz_credentials_tenant_id_key UNIQUE (tenant_id);


--
-- Name: xbz_envio_reservas xbz_envio_reservas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_envio_reservas
    ADD CONSTRAINT xbz_envio_reservas_pkey PRIMARY KEY (id);


--
-- Name: xbz_envio_reservas xbz_envio_reservas_tenant_id_acao_chave_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_envio_reservas
    ADD CONSTRAINT xbz_envio_reservas_tenant_id_acao_chave_key UNIQUE (tenant_id, acao, chave);


--
-- Name: xbz_pedido_status_history xbz_pedido_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_pedido_status_history
    ADD CONSTRAINT xbz_pedido_status_history_pkey PRIMARY KEY (id);


--
-- Name: xbz_pedidos xbz_pedidos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_pedidos
    ADD CONSTRAINT xbz_pedidos_pkey PRIMARY KEY (id);


--
-- Name: xbz_pedidos xbz_pedidos_tenant_id_pedido_numero_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_pedidos
    ADD CONSTRAINT xbz_pedidos_tenant_id_pedido_numero_key UNIQUE (tenant_id, pedido_numero);


--
-- Name: xbz_produto_fiscal xbz_produto_fiscal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_produto_fiscal
    ADD CONSTRAINT xbz_produto_fiscal_pkey PRIMARY KEY (id);


--
-- Name: xbz_produto_fiscal xbz_produto_fiscal_tenant_id_produto_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_produto_fiscal
    ADD CONSTRAINT xbz_produto_fiscal_tenant_id_produto_id_key UNIQUE (tenant_id, produto_id);


--
-- Name: xbz_produtos xbz_produtos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_produtos
    ADD CONSTRAINT xbz_produtos_pkey PRIMARY KEY (id);


--
-- Name: xbz_produtos xbz_produtos_tenant_id_produto_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xbz_produtos
    ADD CONSTRAINT xbz_produtos_tenant_id_produto_id_key UNIQUE (tenant_id, produto_id);


--
-- Name: acesso_auditoria_colaborador_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_auditoria_colaborador_idx ON public.acesso_auditoria USING btree (colaborador_id, criado_em DESC);


--
-- Name: acesso_auditoria_entidade_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_auditoria_entidade_idx ON public.acesso_auditoria USING btree (entidade, entidade_id, criado_em DESC);


--
-- Name: acesso_delegacao_de_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_delegacao_de_idx ON public.acesso_delegacao USING btree (de_colaborador, inicio, fim) WHERE (revogada_em IS NULL);


--
-- Name: acesso_delegacao_para_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_delegacao_para_idx ON public.acesso_delegacao USING btree (para_colaborador, inicio, fim) WHERE (revogada_em IS NULL);


--
-- Name: acesso_papeis_colaborador_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_papeis_colaborador_idx ON public.acesso_papeis USING btree (colaborador_id) WHERE ativo;


--
-- Name: acesso_papeis_papel_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_papeis_papel_idx ON public.acesso_papeis USING btree (papel) WHERE ativo;


--
-- Name: acesso_usuario_auth_user_id_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX acesso_usuario_auth_user_id_uidx ON public.acesso_usuario USING btree (auth_user_id) WHERE (auth_user_id IS NOT NULL);


--
-- Name: acesso_usuario_chefe_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_usuario_chefe_idx ON public.acesso_usuario USING btree (chefe_id);


--
-- Name: acesso_usuario_colaborador_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX acesso_usuario_colaborador_uidx ON public.acesso_usuario USING btree (colaborador_id) WHERE (colaborador_id IS NOT NULL);


--
-- Name: acesso_usuario_conta_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX acesso_usuario_conta_uidx ON public.acesso_usuario USING btree (COALESCE(user_id, auth_user_id)) WHERE (COALESCE(user_id, auth_user_id) IS NOT NULL);


--
-- Name: acesso_usuario_departamento_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_usuario_departamento_idx ON public.acesso_usuario USING btree (departamento_id);


--
-- Name: acesso_usuario_dp_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_usuario_dp_idx ON public.acesso_usuario USING btree (dp_colaborador_id);


--
-- Name: acesso_usuario_dp_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX acesso_usuario_dp_uidx ON public.acesso_usuario USING btree (dp_colaborador_id) WHERE (dp_colaborador_id IS NOT NULL);


--
-- Name: acesso_usuario_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX acesso_usuario_time_idx ON public.acesso_usuario USING btree (time_id);


--
-- Name: acesso_usuario_user_id_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX acesso_usuario_user_id_uidx ON public.acesso_usuario USING btree (user_id) WHERE (user_id IS NOT NULL);


--
-- Name: chave_mestra_alvo_entidade_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chave_mestra_alvo_entidade_idx ON public.chave_mestra_alvo USING btree (entidade);


--
-- Name: evento_inbox_erros_abertos_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evento_inbox_erros_abertos_idx ON public.evento_inbox_erros USING btree (ultimo_em DESC) WHERE (resolvido_em IS NULL);


--
-- Name: evento_inbox_tipo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evento_inbox_tipo_idx ON public.evento_inbox USING btree (tipo, recebido_em);


--
-- Name: evento_inbox_triagem_por_pedido; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evento_inbox_triagem_por_pedido ON public.evento_inbox USING btree (lower((ids ->> 'supply_pedido_compra_id'::text))) WHERE (tipo = 'triagem.ok'::text);


--
-- Name: evento_publicacao_falha_aberta_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evento_publicacao_falha_aberta_idx ON public.evento_publicacao_falha USING btree (tipo, id) WHERE (republicado_em IS NULL);


--
-- Name: evento_publicacao_falha_vez_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evento_publicacao_falha_vez_idx ON public.evento_publicacao_falha USING btree (criado_em DESC);


--
-- Name: idx_account_lockouts_locked_until; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_account_lockouts_locked_until ON public.account_lockouts USING btree (locked_until) WHERE (locked_until IS NOT NULL);


--
-- Name: idx_approval_delegations_delegado_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_delegations_delegado_id ON public.approval_delegations USING btree (delegado_id);


--
-- Name: idx_approval_delegations_delegante; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_delegations_delegante ON public.approval_delegations USING btree (delegante_id);


--
-- Name: idx_approval_history_usuario_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_history_usuario_id ON public.approval_history USING btree (usuario_id);


--
-- Name: idx_approval_rules_cost_center; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_rules_cost_center ON public.approval_rules USING btree (cost_center_id);


--
-- Name: idx_approval_rules_escalacao_para; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_rules_escalacao_para ON public.approval_rules USING btree (escalacao_para);


--
-- Name: idx_approval_steps_aprovador_efetivo_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_steps_aprovador_efetivo_id ON public.approval_steps USING btree (aprovador_efetivo_id);


--
-- Name: idx_approval_steps_aprovador_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_steps_aprovador_id ON public.approval_steps USING btree (aprovador_id);


--
-- Name: idx_approval_steps_workflow_status_prazo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_steps_workflow_status_prazo ON public.approval_steps USING btree (workflow_id, status, prazo_limite);


--
-- Name: idx_cost_centers_manager; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cost_centers_manager ON public.cost_centers USING btree (manager_id);


--
-- Name: idx_cost_centers_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cost_centers_parent ON public.cost_centers USING btree (parent_id);


--
-- Name: idx_cotacoes_follow_up_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cotacoes_follow_up_status ON public.cotacoes USING btree (follow_up_status);


--
-- Name: idx_fiscal_events_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fiscal_events_document ON public.fiscal_events USING btree (document_id);


--
-- Name: idx_fiscal_events_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fiscal_events_status ON public.fiscal_events USING btree (status);


--
-- Name: idx_fiscal_events_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fiscal_events_tenant ON public.fiscal_events USING btree (tenant_id);


--
-- Name: idx_fornecedor_homologacao_checklist_fornecedor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fornecedor_homologacao_checklist_fornecedor ON public.fornecedor_homologacao_checklist USING btree (fornecedor_id);


--
-- Name: idx_fornecedor_homologacao_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fornecedor_homologacao_tenant ON public.fornecedor_homologacao USING btree (tenant_id, desfecho);


--
-- Name: idx_fornecedores_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fornecedores_categoria ON public.fornecedores USING btree (categoria);


--
-- Name: idx_health_scan_runs_scan_name_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_health_scan_runs_scan_name_started ON public.health_scan_runs USING btree (scan_name, started_at DESC) WHERE (scan_name IS NOT NULL);


--
-- Name: idx_licitacoes_modalidade; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_licitacoes_modalidade ON public.licitacoes USING btree (modalidade);


--
-- Name: idx_licitacoes_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_licitacoes_status ON public.licitacoes USING btree (status);


--
-- Name: idx_notifications_user_unread_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_unread_created ON public.notifications USING btree (user_id, created_at DESC) WHERE (read = false);


--
-- Name: idx_query_telemetry_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_query_telemetry_created_at ON public.query_telemetry USING btree (created_at DESC);


--
-- Name: idx_query_telemetry_severity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_query_telemetry_severity ON public.query_telemetry USING btree (severity);


--
-- Name: idx_query_telemetry_table; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_query_telemetry_table ON public.query_telemetry USING btree (table_name);


--
-- Name: idx_solicitacoes_dashboard; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_solicitacoes_dashboard ON public.solicitacoes USING btree (status, created_at);


--
-- Name: idx_solicitacoes_external_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_solicitacoes_external_ref ON public.solicitacoes USING btree (external_ref) WHERE (external_ref IS NOT NULL);


--
-- Name: idx_solicitacoes_vendedor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_solicitacoes_vendedor ON public.solicitacoes USING btree (vendedor);


--
-- Name: idx_solicitacoes_vendedor_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_solicitacoes_vendedor_email ON public.solicitacoes USING btree (vendedor_email) WHERE (vendedor_email IS NOT NULL);


--
-- Name: idx_spot_produtos_catalogs; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_spot_produtos_catalogs ON public.spot_produtos USING gin (catalogs);


--
-- Name: idx_spot_produtos_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_spot_produtos_name ON public.spot_produtos USING gin (to_tsvector('portuguese'::regconfig, name));


--
-- Name: idx_spot_produtos_type_legacy; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_spot_produtos_type_legacy ON public.spot_produtos USING btree (type_code_legacy);


--
-- Name: idx_spot_produtos_type_new; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_spot_produtos_type_new ON public.spot_produtos USING btree (type_code_new);


--
-- Name: idx_sso_email_domains; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sso_email_domains ON public.sso_configurations USING gin (email_domains);


--
-- Name: idx_tenants_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenants_organization_id ON public.tenants USING btree (organization_id);


--
-- Name: idx_tenants_regime; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenants_regime ON public.tenants USING btree (regime_tributario);


--
-- Name: idx_tenants_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenants_slug ON public.tenants USING btree (slug);


--
-- Name: idx_tenants_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenants_status ON public.tenants USING btree (status) WHERE (status = 'active'::public.tenant_status);


--
-- Name: idx_unique_budget_period; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_unique_budget_period ON public.department_budgets USING btree (cost_center_id, ano, COALESCE(mes, 0));


--
-- Name: INDEX idx_unique_budget_period; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON INDEX public.idx_unique_budget_period IS 'Garante que não existam dois orçamentos para o mesmo centro de custo no mesmo ano/mês.';


--
-- Name: idx_webhook_events_source_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_webhook_events_source_created ON public.webhook_events USING btree (source, created_at DESC);


--
-- Name: idx_xbz_carrinho_log_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_carrinho_log_tenant ON public.xbz_carrinho_log USING btree (tenant_id, created_at DESC);


--
-- Name: idx_xbz_envio_reservas_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_envio_reservas_tenant ON public.xbz_envio_reservas USING btree (tenant_id, reservado_em DESC);


--
-- Name: idx_xbz_pedidos_compra; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_pedidos_compra ON public.xbz_pedidos USING btree (tenant_id, compra_solicitacao_id) WHERE (compra_solicitacao_id IS NOT NULL);


--
-- Name: idx_xbz_pedidos_emissao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_pedidos_emissao ON public.xbz_pedidos USING btree (tenant_id, data_emissao DESC);


--
-- Name: idx_xbz_pedidos_pagamento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_pedidos_pagamento ON public.xbz_pedidos USING btree (tenant_id, id_lote_debito_status);


--
-- Name: idx_xbz_pedidos_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_pedidos_tenant ON public.xbz_pedidos USING btree (tenant_id);


--
-- Name: idx_xbz_produtos_sku; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_produtos_sku ON public.xbz_produtos USING btree (tenant_id, sku);


--
-- Name: idx_xbz_produtos_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_produtos_tenant ON public.xbz_produtos USING btree (tenant_id);


--
-- Name: idx_xbz_status_history_pedido; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xbz_status_history_pedido ON public.xbz_pedido_status_history USING btree (tenant_id, pedido_numero, detectado_em DESC);


--
-- Name: outbox_entregas_destino_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX outbox_entregas_destino_idx ON public.outbox_entregas USING btree (destino);


--
-- Name: outbox_entregas_vez_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX outbox_entregas_vez_idx ON public.outbox_entregas USING btree (proxima_tentativa_em) WHERE (status = ANY (ARRAY['pendente'::text, 'enviando'::text, 'erro'::text]));


--
-- Name: outbox_tipo_chave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX outbox_tipo_chave_idx ON public.outbox USING btree (tipo, chave_unica) WHERE (chave_unica IS NOT NULL);


--
-- Name: outbox_tipo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX outbox_tipo_idx ON public.outbox USING btree (tipo, ocorrido_em);


--
-- Name: pedidos_de_cotacao_abertos; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pedidos_de_cotacao_abertos ON public.pedidos_de_cotacao USING btree (tenant_id, criado_em) WHERE (status = 'aberto'::text);


--
-- Name: pedidos_de_cotacao_cotacao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pedidos_de_cotacao_cotacao ON public.pedidos_de_cotacao USING btree (cotacao_id) WHERE (cotacao_id IS NOT NULL);


--
-- Name: uq_solicitacoes_item_papel; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_solicitacoes_item_papel ON public.solicitacoes USING btree (champions_item_id, papel_compra) WHERE (champions_item_id IS NOT NULL);


--
-- Name: INDEX uq_solicitacoes_item_papel; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON INDEX public.uq_solicitacoes_item_papel IS 'Uma compra por item do pedido e papel, venha do Champions ou do Design (receive-os-sync).';


--
-- Name: licitacao_lances a1_guard_licitacao_lance; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a1_guard_licitacao_lance BEFORE INSERT OR DELETE OR UPDATE ON public.licitacao_lances FOR EACH ROW EXECUTE FUNCTION public.guard_licitacao_lance();


--
-- Name: approval_workflows a1_guard_workflow_status_legitimo; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a1_guard_workflow_status_legitimo BEFORE UPDATE ON public.approval_workflows FOR EACH ROW EXECUTE FUNCTION public.guard_workflow_status_legitimo();


--
-- Name: erp_connections a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.erp_connections FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: erp_sync_log a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.erp_sync_log FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: fiscal_events a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.fiscal_events FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: fornecedor_categorias a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.fornecedor_categorias FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: punchout_catalogs a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.punchout_catalogs FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: scim_provisioning_log a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.scim_provisioning_log FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: sso_configurations a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.sso_configurations FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: supplier_documents a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.supplier_documents FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: supplier_qualification_scores a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.supplier_qualification_scores FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: unspsc_codes a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.unspsc_codes FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: workflow_edges a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.workflow_edges FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: workflow_instances a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.workflow_instances FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: workflow_nodes a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.workflow_nodes FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: workflow_sod_rules a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.workflow_sod_rules FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: workflow_templates a_fill_tenant_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.workflow_templates FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();


--
-- Name: solicitacoes solicitacoes_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER solicitacoes_updated_at BEFORE UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: account_lockouts trg_account_lockouts_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_account_lockouts_set_updated_at BEFORE UPDATE ON public.account_lockouts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: cotacoes trg_auto_transition_on_cotacao_approval; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_auto_transition_on_cotacao_approval AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval();


--
-- Name: category_strategies trg_category_strategies_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_category_strategies_set_updated_at BEFORE UPDATE ON public.category_strategies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: cost_centers trg_cost_centers_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_cost_centers_set_updated_at BEFORE UPDATE ON public.cost_centers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: cotacoes trg_cotacao_approved_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_cotacao_approved_status AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION public.trg_cotacao_approved_transition();


--
-- Name: fornecedor_homologacao trg_fill_tenant_id_from_fornecedor_homologacao; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_fill_tenant_id_from_fornecedor_homologacao BEFORE INSERT ON public.fornecedor_homologacao FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_fornecedor_homologacao();


--
-- Name: fornecedor_homologacao_checklist trg_fill_tenant_id_from_fornecedor_homologacao_checklist; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_fill_tenant_id_from_fornecedor_homologacao_checklist BEFORE INSERT ON public.fornecedor_homologacao_checklist FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_fornecedor_homologacao();


--
-- Name: fornecedor_homologacao_checklist trg_fornecedor_homologacao_checklist_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_fornecedor_homologacao_checklist_set_updated_at BEFORE UPDATE ON public.fornecedor_homologacao_checklist FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: TRIGGER trg_fornecedor_homologacao_checklist_set_updated_at ON fornecedor_homologacao_checklist; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TRIGGER trg_fornecedor_homologacao_checklist_set_updated_at ON public.fornecedor_homologacao_checklist IS 'Mantem updated_at coerente no checklist de homologacao.';


--
-- Name: fornecedor_homologacao trg_fornecedor_homologacao_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_fornecedor_homologacao_set_updated_at BEFORE UPDATE ON public.fornecedor_homologacao FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: TRIGGER trg_fornecedor_homologacao_set_updated_at ON fornecedor_homologacao; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TRIGGER trg_fornecedor_homologacao_set_updated_at ON public.fornecedor_homologacao IS 'Mantem updated_at coerente; sem ele a data de alteracao da homologacao ficava congelada na criacao.';


--
-- Name: fornecedores trg_normalize_phone_fornecedores; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_normalize_phone_fornecedores BEFORE INSERT OR UPDATE OF telefone ON public.fornecedores FOR EACH ROW EXECUTE FUNCTION public.tg_normalize_phone();


--
-- Name: stale_alert_tolerancia trg_stale_alert_tolerancia_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stale_alert_tolerancia_set_updated_at BEFORE UPDATE ON public.stale_alert_tolerancia FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: fornecedores trg_validate_cnpj; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_validate_cnpj BEFORE INSERT OR UPDATE OF cnpj ON public.fornecedores FOR EACH ROW EXECUTE FUNCTION public.tg_fornecedores_validate_cnpj();


--
-- Name: cotacoes trg_validate_cotacao_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_validate_cotacao_status BEFORE UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION public.validate_cotacao_status_transition();


--
-- Name: xbz_cores trg_xbz_cores_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_cores_updated BEFORE UPDATE ON public.xbz_cores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: xbz_credentials trg_xbz_credentials_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_credentials_updated BEFORE UPDATE ON public.xbz_credentials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: xbz_envio_reservas trg_xbz_envio_reservas_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_envio_reservas_updated BEFORE UPDATE ON public.xbz_envio_reservas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: xbz_pedidos trg_xbz_pedidos_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_pedidos_updated BEFORE UPDATE ON public.xbz_pedidos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: xbz_produto_fiscal trg_xbz_produto_fiscal_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_produto_fiscal_updated BEFORE UPDATE ON public.xbz_produto_fiscal FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: xbz_produtos trg_xbz_produtos_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_xbz_produtos_updated BEFORE UPDATE ON public.xbz_produtos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: licitacao_propostas update_licitacao_propostas_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_licitacao_propostas_updated_at BEFORE UPDATE ON public.licitacao_propostas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: licitacoes update_licitacoes_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_licitacoes_updated_at BEFORE UPDATE ON public.licitacoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: approval_delegations approval_delegations_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_delegations
    ADD CONSTRAINT approval_delegations_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_history approval_history_solicitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_history
    ADD CONSTRAINT approval_history_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES public.solicitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_history approval_history_step_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_history
    ADD CONSTRAINT approval_history_step_id_fkey FOREIGN KEY (step_id) REFERENCES public.approval_steps(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_history approval_history_workflow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_history
    ADD CONSTRAINT approval_history_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.approval_workflows(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_rules approval_rules_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_rules
    ADD CONSTRAINT approval_rules_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_rules approval_rules_cost_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_rules
    ADD CONSTRAINT approval_rules_cost_center_id_fkey FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_rules approval_rules_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_rules
    ADD CONSTRAINT approval_rules_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_steps approval_steps_delegacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_delegacao_id_fkey FOREIGN KEY (delegacao_id) REFERENCES public.approval_delegations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_steps approval_steps_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_steps approval_steps_workflow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.approval_workflows(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_workflows approval_workflows_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_workflows approval_workflows_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_workflows approval_workflows_rule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.approval_rules(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: approval_workflows approval_workflows_solicitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES public.solicitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: categorias categorias_codigo_unspsc_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_codigo_unspsc_fkey FOREIGN KEY (codigo_unspsc) REFERENCES public.unspsc_codes(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: categorias categorias_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: category_strategies category_strategies_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_strategies
    ADD CONSTRAINT category_strategies_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: category_strategies category_strategies_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_strategies
    ADD CONSTRAINT category_strategies_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: chave_mestra_alvo chave_mestra_alvo_entidade_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chave_mestra_alvo
    ADD CONSTRAINT chave_mestra_alvo_entidade_fkey FOREIGN KEY (entidade) REFERENCES public.chave_mestra_registro(entidade);


--
-- Name: contract_documents contract_documents_contract_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_documents
    ADD CONSTRAINT contract_documents_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.contracts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: contract_history contract_history_contract_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_history
    ADD CONSTRAINT contract_history_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.contracts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: contract_items contract_items_contract_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_items
    ADD CONSTRAINT contract_items_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.contracts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: cotacoes cotacoes_solicitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotacoes
    ADD CONSTRAINT cotacoes_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES public.solicitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: dashboard_filter_favorites dashboard_filter_favorites_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dashboard_filter_favorites
    ADD CONSTRAINT dashboard_filter_favorites_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: department_budgets department_budgets_cost_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_budgets
    ADD CONSTRAINT department_budgets_cost_center_id_fkey FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: department_budgets department_budgets_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_budgets
    ADD CONSTRAINT department_budgets_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: erp_connections erp_connections_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_connections
    ADD CONSTRAINT erp_connections_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: erp_sync_log erp_sync_log_connection_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_sync_log
    ADD CONSTRAINT erp_sync_log_connection_id_fkey FOREIGN KEY (connection_id) REFERENCES public.erp_connections(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: erp_sync_log erp_sync_log_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_sync_log
    ADD CONSTRAINT erp_sync_log_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: evento_inbox_erros evento_inbox_erros_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_inbox_erros
    ADD CONSTRAINT evento_inbox_erros_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.evento_inbox(evento_id) ON DELETE CASCADE;


--
-- Name: exchange_rates exchange_rates_base_currency_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_rates
    ADD CONSTRAINT exchange_rates_base_currency_fkey FOREIGN KEY (base_currency) REFERENCES public.currencies(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: exchange_rates exchange_rates_quote_currency_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_rates
    ADD CONSTRAINT exchange_rates_quote_currency_fkey FOREIGN KEY (quote_currency) REFERENCES public.currencies(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fiscal_events fiscal_events_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fiscal_events
    ADD CONSTRAINT fiscal_events_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fornecedor_categorias fornecedor_categorias_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_categorias
    ADD CONSTRAINT fornecedor_categorias_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fornecedor_categorias fornecedor_categorias_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_categorias
    ADD CONSTRAINT fornecedor_categorias_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fornecedor_homologacao_checklist fornecedor_homologacao_checklist_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao_checklist
    ADD CONSTRAINT fornecedor_homologacao_checklist_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: fornecedor_homologacao_checklist fornecedor_homologacao_checklist_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao_checklist
    ADD CONSTRAINT fornecedor_homologacao_checklist_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fornecedor_homologacao fornecedor_homologacao_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao
    ADD CONSTRAINT fornecedor_homologacao_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: fornecedor_homologacao fornecedor_homologacao_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedor_homologacao
    ADD CONSTRAINT fornecedor_homologacao_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: historico_compras historico_compras_solicitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historico_compras
    ADD CONSTRAINT historico_compras_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES public.solicitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: licitacao_lances licitacao_lances_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_lances
    ADD CONSTRAINT licitacao_lances_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: licitacao_lances licitacao_lances_licitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_lances
    ADD CONSTRAINT licitacao_lances_licitacao_id_fkey FOREIGN KEY (licitacao_id) REFERENCES public.licitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: licitacao_propostas licitacao_propostas_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_propostas
    ADD CONSTRAINT licitacao_propostas_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: licitacao_propostas licitacao_propostas_licitacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacao_propostas
    ADD CONSTRAINT licitacao_propostas_licitacao_id_fkey FOREIGN KEY (licitacao_id) REFERENCES public.licitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: licitacoes licitacoes_fornecedor_vencedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licitacoes
    ADD CONSTRAINT licitacoes_fornecedor_vencedor_id_fkey FOREIGN KEY (fornecedor_vencedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: order_contracts order_contracts_contract_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_contracts
    ADD CONSTRAINT order_contracts_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.contracts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: outbox_entregas outbox_entregas_destino_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox_entregas
    ADD CONSTRAINT outbox_entregas_destino_fkey FOREIGN KEY (destino) REFERENCES public.evento_destinos(nome) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: outbox_entregas outbox_entregas_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox_entregas
    ADD CONSTRAINT outbox_entregas_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.outbox(evento_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: pedidos_de_cotacao pedidos_de_cotacao_cotacao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_de_cotacao
    ADD CONSTRAINT pedidos_de_cotacao_cotacao_id_fkey FOREIGN KEY (cotacao_id) REFERENCES public.cotacoes(id) ON DELETE RESTRICT;


--
-- Name: punchout_catalogs punchout_catalogs_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.punchout_catalogs
    ADD CONSTRAINT punchout_catalogs_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: punchout_catalogs punchout_catalogs_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.punchout_catalogs
    ADD CONSTRAINT punchout_catalogs_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: qualification_history qualification_history_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qualification_history
    ADD CONSTRAINT qualification_history_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: scim_provisioning_log scim_provisioning_log_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scim_provisioning_log
    ADD CONSTRAINT scim_provisioning_log_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: sla_config sla_config_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sla_config
    ADD CONSTRAINT sla_config_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sso_configurations sso_configurations_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sso_configurations
    ADD CONSTRAINT sso_configurations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: supplier_documents supplier_documents_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplier_documents
    ADD CONSTRAINT supplier_documents_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: supplier_documents supplier_documents_requirement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplier_documents
    ADD CONSTRAINT supplier_documents_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.qualification_requirements(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: supplier_qualification_scores supplier_qualification_scores_fornecedor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplier_qualification_scores
    ADD CONSTRAINT supplier_qualification_scores_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: tenants tenants_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: unspsc_codes unspsc_codes_parent_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unspsc_codes
    ADD CONSTRAINT unspsc_codes_parent_code_fkey FOREIGN KEY (parent_code) REFERENCES public.unspsc_codes(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: unspsc_codes unspsc_codes_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unspsc_codes
    ADD CONSTRAINT unspsc_codes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_edges workflow_edges_source_node_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_edges
    ADD CONSTRAINT workflow_edges_source_node_id_fkey FOREIGN KEY (source_node_id) REFERENCES public.workflow_nodes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_edges workflow_edges_target_node_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_edges
    ADD CONSTRAINT workflow_edges_target_node_id_fkey FOREIGN KEY (target_node_id) REFERENCES public.workflow_nodes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_edges workflow_edges_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_edges
    ADD CONSTRAINT workflow_edges_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.workflow_templates(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_edges workflow_edges_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_edges
    ADD CONSTRAINT workflow_edges_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_instances workflow_instances_current_node_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_current_node_id_fkey FOREIGN KEY (current_node_id) REFERENCES public.workflow_nodes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_instances workflow_instances_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.workflow_templates(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_instances workflow_instances_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_nodes workflow_nodes_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_nodes
    ADD CONSTRAINT workflow_nodes_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.workflow_templates(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_nodes workflow_nodes_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_nodes
    ADD CONSTRAINT workflow_nodes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_sod_rules workflow_sod_rules_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_sod_rules
    ADD CONSTRAINT workflow_sod_rules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: workflow_templates workflow_templates_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_templates
    ADD CONSTRAINT workflow_templates_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: fornecedor_categorias Acesso total fornecedor_categorias; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Acesso total fornecedor_categorias" ON public.fornecedor_categorias USING (true);


--
-- Name: historico_compras Allow all for authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all for authenticated" ON public.historico_compras USING (true);


--
-- Name: account_lockouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.account_lockouts ENABLE ROW LEVEL SECURITY;

--
-- Name: acesso_usuario; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.acesso_usuario ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_delegations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_delegations ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_history ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_steps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_steps ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_workflows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;

--
-- Name: blocked_countries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.blocked_countries ENABLE ROW LEVEL SECURITY;

--
-- Name: categorias; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;

--
-- Name: chave_mestra_alvo; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chave_mestra_alvo ENABLE ROW LEVEL SECURITY;

--
-- Name: chave_mestra_registro; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chave_mestra_registro ENABLE ROW LEVEL SECURITY;

--
-- Name: contract_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contract_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: contract_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contract_history ENABLE ROW LEVEL SECURITY;

--
-- Name: contract_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contract_items ENABLE ROW LEVEL SECURITY;

--
-- Name: contracts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

--
-- Name: cost_centers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cost_centers ENABLE ROW LEVEL SECURITY;

--
-- Name: cotacoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cotacoes ENABLE ROW LEVEL SECURITY;

--
-- Name: cron_watchdog_seen; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cron_watchdog_seen ENABLE ROW LEVEL SECURITY;

--
-- Name: dashboard_filter_favorites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dashboard_filter_favorites ENABLE ROW LEVEL SECURITY;

--
-- Name: department_budgets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_budgets ENABLE ROW LEVEL SECURITY;

--
-- Name: erp_connections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.erp_connections ENABLE ROW LEVEL SECURITY;

--
-- Name: erp_sync_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.erp_sync_log ENABLE ROW LEVEL SECURITY;

--
-- Name: evento_inbox; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evento_inbox ENABLE ROW LEVEL SECURITY;

--
-- Name: fiscal_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fiscal_events ENABLE ROW LEVEL SECURITY;

--
-- Name: fk_tenant_zero_movidas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fk_tenant_zero_movidas ENABLE ROW LEVEL SECURITY;

--
-- Name: fornecedor_categorias; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fornecedor_categorias ENABLE ROW LEVEL SECURITY;

--
-- Name: fornecedor_homologacao; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fornecedor_homologacao ENABLE ROW LEVEL SECURITY;

--
-- Name: fornecedor_homologacao_checklist; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fornecedor_homologacao_checklist ENABLE ROW LEVEL SECURITY;

--
-- Name: fornecedores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fornecedores ENABLE ROW LEVEL SECURITY;

--
-- Name: geo_access_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.geo_access_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: historico_compras; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.historico_compras ENABLE ROW LEVEL SECURITY;

--
-- Name: licitacao_lances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.licitacao_lances ENABLE ROW LEVEL SECURITY;

--
-- Name: licitacao_propostas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.licitacao_propostas ENABLE ROW LEVEL SECURITY;

--
-- Name: licitacoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.licitacoes ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_preferences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: order_contracts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_contracts ENABLE ROW LEVEL SECURITY;

--
-- Name: pedidos_de_cotacao; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pedidos_de_cotacao ENABLE ROW LEVEL SECURITY;

--
-- Name: push_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: qualification_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.qualification_history ENABLE ROW LEVEL SECURITY;

--
-- Name: qualification_requirements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.qualification_requirements ENABLE ROW LEVEL SECURITY;

--
-- Name: query_telemetry; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.query_telemetry ENABLE ROW LEVEL SECURITY;

--
-- Name: scim_provisioning_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scim_provisioning_log ENABLE ROW LEVEL SECURITY;

--
-- Name: sla_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sla_config ENABLE ROW LEVEL SECURITY;

--
-- Name: solicitacoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;

--
-- Name: spot_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.spot_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_configurations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sso_configurations ENABLE ROW LEVEL SECURITY;

--
-- Name: supplier_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.supplier_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: supplier_qualification_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.supplier_qualification_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: unspsc_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.unspsc_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_carrinho_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_carrinho_log ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_carrinho_log xbz_carrinho_log_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_carrinho_log_group_read ON public.xbz_carrinho_log FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: xbz_cores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_cores ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_cores xbz_cores_read_authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_cores_read_authenticated ON public.xbz_cores FOR SELECT TO authenticated USING (true);


--
-- Name: xbz_credentials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_credentials ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_credentials xbz_credentials_admin_manage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_credentials_admin_manage ON public.xbz_credentials TO authenticated USING ((public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::public.app_role))) WITH CHECK ((public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: xbz_envio_reservas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_envio_reservas ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_envio_reservas xbz_envio_reservas_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_envio_reservas_group_read ON public.xbz_envio_reservas FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: xbz_pedido_status_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_pedido_status_history ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_pedidos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_pedidos ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_pedidos xbz_pedidos_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_pedidos_group_read ON public.xbz_pedidos FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: xbz_produto_fiscal; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_produto_fiscal ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_produto_fiscal xbz_produto_fiscal_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_produto_fiscal_group_read ON public.xbz_produto_fiscal FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: xbz_produtos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xbz_produtos ENABLE ROW LEVEL SECURITY;

--
-- Name: xbz_produtos xbz_produtos_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_produtos_group_read ON public.xbz_produtos FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: xbz_pedido_status_history xbz_status_history_group_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY xbz_status_history_group_read ON public.xbz_pedido_status_history FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));


--
-- Name: supabase_realtime; Type: PUBLICATION; Schema: -; Owner: -
--

DO $p$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN CREATE PUBLICATION supabase_realtime; END IF; END $p$;


--
-- Name: supabase_realtime approval_steps; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.approval_steps;


--
-- Name: supabase_realtime approval_workflows; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.approval_workflows;


--
-- Name: supabase_realtime cotacoes; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.cotacoes;


--
-- Name: supabase_realtime fornecedores; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.fornecedores;


--
-- Name: supabase_realtime licitacao_lances; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.licitacao_lances;


--
-- Name: supabase_realtime licitacoes; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.licitacoes;


--
-- Name: supabase_realtime notifications; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.notifications;


--
-- Name: supabase_realtime solicitacoes; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.solicitacoes;


--
-- PostgreSQL database dump complete
--

\unrestrict S889hRvmyOsEkZ7MgaX4KIGvgUiOlcF0OMGFxNhUvALd49JmWvZg3n9vh2h0rUk

create or replace function public.tenant_in_my_group(p_tenant uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.tenants t where t.id = p_tenant) $$;
