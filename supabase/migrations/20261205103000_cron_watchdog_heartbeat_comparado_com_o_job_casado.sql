-- heartbeat do check-expiry-alerts e compartilhado pelos jobs contract-expiry-check e
-- expiry-alerts-check: o cron_watchdog compara com o ultimo run do JOB CASADO pelo
-- nome, que era contract-expiry-check (07:00) enquanto expiry-alerts-check roda as
-- 10:00 -- alerta fantasma diario entre 09:00 e 11:00, mesmo com o heartbeat fresco.
-- Dois furos na cadeia alerta -> dispatcher, medidos em producao em 04/12/2026:
--
-- (1) `system_alerts.message` e' NULL nos alertas criados por SQL
--     (xbz_sync_stalled, cron_heartbeat.*, cron_watchdog.*, SYSTEM_ERROR...).
--     `claim_alerts_batch` devolve `SETOF system_alerts` com message NULL, o
--     dispatcher monta "texto + alert.message" e:
--       - Slack: JSON.stringify envia `...undefined` (bloco de texto vazio);
--       - e-mail: `escapeHtml(alert.message)` -> "alert.message" literal.
--       - webhook/in-app: payload com message null.
--     O dado existia em `title`/`description`, mas nunca chegava ao aviso.
--
-- (2) `cron_heartbeats.last_run_at` e' reescrito a cada heartbeat: um job
--     horario aparece como "parado" todos os dias entre 1h antes do run e o
--     run seguinte, entao `cron_watchdog` cria alerta fantasma
--     `cron_heartbeat.stale.*` em todo ciclo. Medido: 6 alertas
--     `cron_heartbeat.stale.check-expiry-alerts` e 3
--     `cron_heartbeat.stale.check-cotacao-followup` em 04/12, com os jobs
--     rodando normalmente (succeeded, heartbeat success).
--     Correcao: a folga passa a ser o dobro do intervalo do job, com minimo de
--     1h e teto de 3h, derivado da expressao do proprio cron.job.
--
-- Reversao: recriar cron_watchdog() da 20261128120000 e claim_alerts_batch()
-- da 20261202030000 (ou anterior que a definiu).

-- ---------------------------------------------------------------------------
-- (2) cron_watchdog com folga proporcional ao periodo do job.
CREATE OR REPLACE FUNCTION public.cron_watchdog()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','cron','extensions'
AS $$
DECLARE
  v_job RECORD;
  v_periodo_seg INT;
  v_sla_seg INT;
  v_idade_seg INT;
  v_base TIMESTAMPTZ;
  v_falhas_janela INT;
  v_execucoes_janela INT;
  v_janela_seg INT;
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
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 171b: job ativo que NAO RODOU na sua janela.
  --
  -- A fase 171 so olha job que executou e falhou (`v_execucoes_janela > 0`).
  -- Job que parou de disparar tem zero execucao: cai fora dos dois ramos, nao
  -- alerta e ainda resolve alerta aberto. Foi o que aconteceu em 12-13/12/2026
  -- com os jobs 169 (`sincronizar-fornecedores-singu`) e 170
  -- (`sincronizar-produtos-gifts`): os dois `active = true`, ultima execucao em
  -- 12/12, e nenhum alerta -- o vigia percorre todas as fases de `cron.job`
  -- neste mesmo laco, entao cada job ativo passa por aqui.
  --
  -- Piso de 24 h: um job diario (periodo 86400) nao vira alarme diario entre a
  -- metade do dia e a proxima execucao. Job de alta frequencia pega o problema
  -- em dois periodos.
  -- -------------------------------------------------------------------------
  v_alert_type := 'cron_watchdog.sem_execucao.' || v_job.jobname;

  IF v_execucoes_janela = 0
     AND v_janela_seg >= greatest(v_periodo_seg * 2, 86400) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type AND resolved_at IS NULL
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('Cron job %s esta ativo (schedule: %s) mas nao tem execucao ha %s min: o agendador nao o dispara',
               v_job.jobname,
               v_job.schedule,
               v_janela_seg / 60),
        jsonb_build_object(
          'job', v_job.jobname,
          'schedule', v_job.schedule,
          'runs_in_window', 0,
          'window_seconds', v_janela_seg,
          'period_seconds', v_periodo_seg
        )
      );
    END IF;
  ELSE
    UPDATE public.system_alerts
       SET resolved_at = now()
     WHERE alert_type = v_alert_type AND resolved_at IS NULL;
  END IF;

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
$$;

-- ---------------------------------------------------------------------------
-- (1) message nunca nula: sem isso o dispatcher entrega texto vazio (Slack) e
--     "alert.message" literal no e-mail para todo alerta criado por SQL.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tg_system_alerts_preenche_message()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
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
$function$;

DROP TRIGGER IF EXISTS trg_system_alerts_message ON public.system_alerts;
CREATE TRIGGER trg_system_alerts_message
  BEFORE INSERT ON public.system_alerts
  FOR EACH ROW EXECUTE FUNCTION public.tg_system_alerts_preenche_message();

-- Linhas ja gravadas sem mensagem (SYSTEM_ERROR, xbz_sync_stalled,
-- cron_heartbeat.*, migrate-helper...) ficam entregaveis.
UPDATE public.system_alerts
   SET message = coalesce(
         nullif(btrim(coalesce(description, '')), ''),
         nullif(btrim(coalesce(title, '')), ''),
         alert_type)
 WHERE message IS NULL OR btrim(message) = '';

-- Cinto de seguranca: o dispatcher le' `message` como string.
CREATE OR REPLACE FUNCTION public.claim_alerts_batch(p_batch_size integer DEFAULT 50)
RETURNS SETOF public.system_alerts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_limit integer;
  v_lease interval := interval '10 minutes';
BEGIN
  -- Teto duro: o worker pede 50; acima de 200 a rodada de 1 min nao fecha.
  v_limit := greatest(1, least(coalesce(p_batch_size, 50), 200));

  RETURN QUERY
  WITH claimed AS (
    SELECT a.id
      FROM public.system_alerts a
     WHERE a.dispatched_at IS NULL
       AND (a.dispatch_lease_until IS NULL OR a.dispatch_lease_until < now())
       AND upper(a.severity) IN ('HIGH', 'CRITICAL', 'EMERGENCY')
     ORDER BY a.created_at
     LIMIT v_limit
       FOR UPDATE SKIP LOCKED
  )
  UPDATE public.system_alerts a
     SET dispatch_lease_until = now() + v_lease,
         message = coalesce(a.message, a.description, a.title, a.alert_type)
    FROM claimed c
   WHERE a.id = c.id
  RETURNING a.*;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_alerts_batch(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_alerts_batch(integer) TO service_role;

-- Prova do que foi criado.
DO $prova$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.system_alerts'::regclass
       AND tgname = 'trg_system_alerts_message'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'trigger trg_system_alerts_message nao foi criado';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'cron_watchdog'
      AND p.prosrc LIKE '%v_hb_folga_seg%'
  ) THEN
    RAISE EXCEPTION 'cron_watchdog nao foi atualizada';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'claim_alerts_batch'
      AND p.prosrc LIKE '%a.description%'
  ) THEN
    RAISE EXCEPTION 'claim_alerts_batch nao foi atualizada';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.system_alerts
     WHERE upper(severity) IN ('HIGH','CRITICAL','EMERGENCY')
       AND resolved_at IS NULL
       AND dispatched_at IS NULL
       AND (message IS NULL OR btrim(message) = '')
  ) THEN
    RAISE EXCEPTION 'ainda ha alertas pendentes sem message';
  END IF;
END;
$prova$;
