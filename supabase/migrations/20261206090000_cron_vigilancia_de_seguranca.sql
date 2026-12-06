-- Liga no cron as duas rotinas de seguranca que existiam no banco e nunca rodavam,
-- e deduplica o alerta de drift para o cron diario nao virar lixo.
--
-- Medido em producao em 06/12/2026:
--   * `public.scan_security_definer_drift()` e `public.check_secret_rotation_due()` existem,
--     sao SECURITY DEFINER e rodam sem erro;
--   * nenhuma entrada de `cron.job` chamava qualquer uma das duas
--     (`select ... from cron.job where command ~* 'security_definer|secret_rotation'` => 0 linhas);
--   * nenhuma das duas esta no array de 13 scanners de `public.run_all_health_scans()`,
--     entao o cron horario `run-all-health-scans-hourly` (job 126) tambem nao as alcanca.
-- Resultado: o inventario de funcoes com permissao elevada nunca era comparado com o baseline,
-- e o aviso de segredo a vencer nunca era gerado. Rodando a funcao agora (em transacao revertida):
-- {"added": 85, "removed": 11} -- 85 funcoes SECURITY DEFINER fora do baseline de 117 linhas,
-- contra 191 existentes hoje.
--
-- `scan_security_definer_drift()` inseria um alerta novo a cada chamada, sem dedupe. Sem cron isso
-- nunca apareceu; com o cron diario, um baseline desatualizado geraria um alerta por dia. O bloco
-- de alerta passa a seguir o mesmo padrao de `public.cron_watchdog()`: 1 alerta aberto por tipo,
-- com metadata atualizada, e `resolved_at` carimbado quando o drift zera.
-- O resto do corpo e byte-identico ao que esta em producao.

CREATE OR REPLACE FUNCTION public.scan_security_definer_drift()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $fn$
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
$fn$;

-- Horarios livres na grade atual (madrugada de Brasilia, fora dos minutos ja usados).
-- Diario e o periodo certo: `check_secret_rotation_due()` deduplica por dia
-- (`last_notified_at::date < now()::date`) e o drift e revisao, nao incidente.
-- O `public.cron_watchdog()` ancora job novo em `cron_watchdog_seen` e da folga de
-- 1 periodo + 1h antes de acusar parada, entao nenhum alerta fantasma no primeiro dia.
do $$
begin
  perform cron.unschedule('security-definer-drift-daily');
exception when others then
  null;
end $$;

select cron.schedule(
  'security-definer-drift-daily',
  '23 5 * * *',
  $cron$ SELECT public.scan_security_definer_drift(); $cron$
);

do $$
begin
  perform cron.unschedule('secret-rotation-due-daily');
exception when others then
  null;
end $$;

select cron.schedule(
  'secret-rotation-due-daily',
  '53 5 * * *',
  $cron$ SELECT public.check_secret_rotation_due(); $cron$
);

-- Prova: reprova o apply se um dos jobs nao existir, estiver inativo, estiver com outro
-- horario, nao chamar a funcao certa, ou se o dedupe do drift nao segurar em 1 alerta.
do $$
declare
  v_drift record;
  v_rot record;
  v_abertos int;
  v_notificados int;
begin
  select jobname, schedule, active, command into v_drift
    from cron.job where jobname = 'security-definer-drift-daily';
  if v_drift is null then
    raise exception 'job security-definer-drift-daily nao foi criado';
  end if;
  if not v_drift.active or v_drift.schedule <> '23 5 * * *'
     or v_drift.command not like '%scan_security_definer_drift%' then
    raise exception 'job de drift errado: schedule=%, active=%, command=%',
      v_drift.schedule, v_drift.active, v_drift.command;
  end if;

  select jobname, schedule, active, command into v_rot
    from cron.job where jobname = 'secret-rotation-due-daily';
  if v_rot is null then
    raise exception 'job secret-rotation-due-daily nao foi criado';
  end if;
  if not v_rot.active or v_rot.schedule <> '53 5 * * *'
     or v_rot.command not like '%check_secret_rotation_due%' then
    raise exception 'job de rotacao errado: schedule=%, active=%, command=%',
      v_rot.schedule, v_rot.active, v_rot.command;
  end if;

  -- Duas chamadas seguidas tem de deixar exatamente 1 alerta aberto.
  perform public.scan_security_definer_drift();
  perform public.scan_security_definer_drift();
  select count(*) into v_abertos from public.system_alerts
   where alert_type = 'security_definer_drift' and resolved_at is null;
  if v_abertos <> 1 then
    raise exception 'dedupe do drift falhou: % alerta(s) aberto(s) depois de 2 execucoes', v_abertos;
  end if;

  select notified_count into v_notificados from public.check_secret_rotation_due();

  raise notice 'cron de seguranca ligado: drift 23 5 * * * (1 alerta aberto), rotacao 53 5 * * * (% notificacao(oes))',
    v_notificados;
end $$;
