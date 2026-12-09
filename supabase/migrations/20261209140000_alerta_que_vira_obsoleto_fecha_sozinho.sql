-- ============================================================================
-- Dois tipos de alerta ficam abertos para sempre: o sangramento nunca para.
--
-- MEDIDO EM PRODUCAO 09/12/2026 (25 alertas abertos, todos destes dois tipos):
--   * temp_file_spill          MEDIUM  x 10   (06/12 13:00 -> 07/12 04:17)
--   * xbz_pagamento_confirmado HIGH    x 12   (07/12 14:01 -> 08/12 13:31)
--   `select count(*) filter (where resolved_at is not null) from system_alerts
--    where alert_type in ('temp_file_spill','xbz_pagamento_confirmado')` = 0
--   em 30 dias. Todo outro tipo tem resolvidos = total.
--
-- CAUSA 1 (spill) -- public.scan_temp_files_spill() (20261206170000) faz o
--   dedupe com `created_at > now() - interval '1 hour'`. Enquanto o spill
--   continua, isso e' por desenho "um alerta por hora"; passada a hora nasce
--   outra linha e NADA fecha a anterior. Quando o spill para, os alertas ficam
--   abertos eternamente. Medido agora: temp_file_snapshots com temp_bytes
--   parado em 63.602.130.263 desde 06/12 -> o spill cessou ha 2 dias e os 10
--   alertas continuam abertos.
--
-- CAUSA 2 (XBZ) -- o alerta nasce em supabase/functions/xbz-sync-pedidos
--   quando `!prev.pago && row.pago`, e nao existe nenhum caminho que o feche.
--   Mesmo erro que public.scan_stale_alerts() tinha antes de 20261206290000.
--
-- SEMANTICA DO LOTE DE DEBITO (medida em public.xbz_pedidos, 09/12/2026):
--   id_lote_debito_status 0 = PENDENTE (19 pedidos)
--   id_lote_debito_status 2 = pagamento confirmado, debito AINDA NAO efetivado
--                             (10 pedidos; lote_debito_status3_data IS NULL)
--   id_lote_debito_status 3 = lote de debito efetivado
--                             (201 pedidos; lote_debito_status3_data preenchido)
--   Transicao real observada em xbz_pedido_status_history:
--     0 -> 2 (pagamento) e depois 2 -> 3 (debito), ex. P0160454 10:04 -> 10:41.
--   Portanto o alerta e' sobre a pendencia 2 -> 3: tem de continuar aberto
--   enquanto o debito nao efetivar, e fechar sozinho quando efetivar (ou
--   quando o pedido deixar de estar pago / sumir do espelho).
--
-- CORRECAO
--   1. scan_temp_files_spill: um unico alerta aberto por dedupe_key (o alerta
--      e' atualizado no lugar enquanto o spill continua) e, ao fim de cada
--      rodada em que o scanner CONSEGUIU medir, fecha os alertas cuja chave nao
--      voltou a disparar. Se a rodada nao conseguiu medir (sem snapshot
--      anterior), nao fecha nada -- nao ha como provar que a causa saiu.
--   2. scan_pagamento_xbz_pendente (nova): fecha `xbz_pagamento_confirmado`
--      cujo pedido saiu da pendencia e devolve os que continuam pendentes, para
--      entrar no relatorio de run_all_health_scans.
--   3. run_all_health_scans passa a chamar a nova (20 -> 21 scanners).
--
--   Fechamento automatico grava resolved_at + metadata.auto_resolved_at /
--   auto_resolved_reason (mesma convencao de 20261205100000). resolved_by fica
--   NULL: nao houve usuario.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que exercita os dois
-- caminhos (causa ativa / causa cessada) com linhas sinteticas e desfaz tudo.
-- ============================================================================

-- 1) Spill: um alerta aberto por chave e fecha sozinho quando o spill cessa.
create or replace function public.scan_temp_files_spill()
returns table(datname text, delta_files bigint, delta_bytes bigint, severity text)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_sev_rank int;
  v_dedupe_key text;
  v_existente uuid;
  v_seen text[] := ARRAY[]::text[];
  v_medido boolean := false;
BEGIN
  -- 1) Captura snapshot atual
  INSERT INTO public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset)
  SELECT d.datname, d.temp_files, d.temp_bytes, d.stats_reset
  FROM pg_stat_database d
  WHERE d.datname = current_database();

  -- 2) Compara com o snapshot anterior, desde que tenha no maximo 3 horas.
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
    SELECT
      curr.datname,
      (curr.temp_files - prev.temp_files) AS d_files,
      (curr.temp_bytes - prev.temp_bytes) AS d_bytes,
      curr.stats_reset = prev.stats_reset AS same_reset
    FROM curr, prev
  LOOP
    v_medido := true;

    IF NOT rec.same_reset OR rec.d_bytes IS NULL OR rec.d_bytes <= 0 THEN
      CONTINUE;
    END IF;

    v_sev := CASE
      WHEN rec.d_bytes >= 10::bigint*1024*1024*1024 THEN 'CRITICAL'
      WHEN rec.d_bytes >= 1024*1024*1024    THEN 'HIGH'
      WHEN rec.d_bytes >= 100*1024*1024     THEN 'MEDIUM'
      ELSE NULL
    END;

    CONTINUE WHEN v_sev IS NULL;

    v_dedupe_key := 'temp_spill:' || rec.datname;
    v_seen := v_seen || v_dedupe_key;
    v_sev_rank := CASE v_sev WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END;

    -- Um unico alerta aberto por chave: enquanto o spill continua o alerta e'
    -- atualizado no lugar, sem prazo de 1 hora e sem linha nova.
    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'dedupe_key') = v_dedupe_key
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NULL THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'temp_file_spill',
        v_sev,
        format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files),
        format('Banco %s derramou %s (%s arquivos) na ultima hora. Provavel falta de work_mem em sorts/hash joins.',
               rec.datname, pg_size_pretty(rec.d_bytes), rec.d_files),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'delta_files', rec.d_files,
          'delta_bytes', rec.d_bytes,
          'last_seen_at', now(),
          'diagnostic_sql',
            'SELECT query, calls, temp_blks_read, temp_blks_written FROM pg_stat_statements ORDER BY temp_blks_written DESC LIMIT 20;',
          'hint', 'Aumente work_mem por sessao (SET LOCAL work_mem) nas queries pesadas, ou crie indices para eliminar sorts/hashes grandes.'
        )
      );
    ELSE
      UPDATE public.system_alerts a
         SET severity = CASE
               WHEN v_sev_rank > (CASE a.severity WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END)
                 THEN v_sev
               ELSE a.severity
             END,
             title = format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files),
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
               'delta_files', rec.d_files,
               'delta_bytes', rec.d_bytes,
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

  -- 3) A causa passou: fecha os alertas de spill cuja chave nao voltou a
  --    disparar nesta rodada. So fecha se a rodada mediu de verdade.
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
$function$;

-- 2) Pagamento XBZ: fecha quando o lote de debito efetiva (ou o pedido sai da
--    pendencia) e devolve os que continuam pendentes.
create or replace function public.scan_pagamento_xbz_pendente()
returns table(pedido_numero text, pago_em timestamptz, dias_pendente numeric)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
BEGIN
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
$function$;

-- 3) A nova entra na rodada horaria.
create or replace function public.run_all_health_scans()
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_run_id       uuid := gen_random_uuid();
  v_started      timestamptz := clock_timestamp();
  v_scanner      text;
  v_scan_start   timestamptz;
  v_scan_ms      int;
  v_results      jsonb := '[]'::jsonb;
  v_ok           int := 0;
  v_failed       int := 0;
  v_err          text;
  v_scanners     text[] := ARRAY[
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
    'scan_pagamento_xbz_pendente'
  ];
BEGIN
  INSERT INTO public.health_scan_runs (id, started_at, total_scanners)
    VALUES (v_run_id, v_started, array_length(v_scanners, 1));

  FOREACH v_scanner IN ARRAY v_scanners LOOP
    v_scan_start := clock_timestamp();
    BEGIN
      EXECUTE format('SELECT count(*) FROM public.%I()', v_scanner);
      v_scan_ms := (EXTRACT(EPOCH FROM (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_ok := v_ok + 1;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', true, 'duration_ms', v_scan_ms
      );
    EXCEPTION WHEN OTHERS THEN
      v_scan_ms := (EXTRACT(EPOCH FROM (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_failed := v_failed + 1;
      v_err := SQLERRM;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', false, 'duration_ms', v_scan_ms, 'error', v_err
      );
    END;
  END LOOP;

  UPDATE public.health_scan_runs
     SET finished_at = clock_timestamp(),
         duration_ms = (EXTRACT(EPOCH FROM (clock_timestamp() - v_started)) * 1000)::int,
         ok_count    = v_ok,
         failed_count = v_failed,
         results     = v_results
   WHERE id = v_run_id;

  IF v_failed > 0 THEN
    INSERT INTO public.system_alerts (alert_type, severity, title, description, message, metadata)
    VALUES (
      'health_scan_failure',
      'CRITICAL',
      format('[CRITICAL] %s scanner(s) falharam no run %s', v_failed, v_run_id),
      format('%s de %s scanners falharam. Ver health_scan_runs.', v_failed, array_length(v_scanners,1)),
      format('%s/%s scanners falharam', v_failed, array_length(v_scanners,1)),
      jsonb_build_object('run_id', v_run_id, 'results', v_results)
    );
  END IF;

  RETURN v_run_id;
END;
$function$;

-- ============================================================================
-- PROVA -- exercita os dois caminhos com linhas sinteticas e desfaz tudo.
-- O bloco interno levanta um sentinela para reverter (subtransacao).
-- ============================================================================
do $prova$
declare
  v_def text;
  v_id uuid;
  v_abertos int;
  v_bytes bigint;
  v_medido text;
  v_tenant uuid;
begin
  -- 0) nenhuma funcao recriada pode citar a coluna inexistente "status"
  for v_def in
    select pg_get_functiondef(p.oid)
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('scan_temp_files_spill','scan_pagamento_xbz_pendente','run_all_health_scans')
  loop
    if v_def like '%status = ''open''%' or v_def like '%status ''open''%' then
      raise exception 'PROVA FALHOU | funcao recriada ainda referencia a coluna status';
    end if;
  end loop;

  -- 1) os 21 scanners tem de incluir a nova
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';
  if v_def not like '%scan_pagamento_xbz_pendente%' then
    raise exception 'PROVA FALHOU | scan_pagamento_xbz_pendente nao entrou em run_all_health_scans';
  end if;

  begin
    select d.temp_bytes into v_bytes
      from pg_stat_database d where d.datname = current_database();

    -- ---------- A) spill cessou: alerta aberto tem de fechar ----------
    -- O historico dos ultimos 3h (janela que o scanner le) e' reescrito para
    -- fixar a medicao. Tudo aqui volta atras: o sentinela ZZ999 desfaz o bloco.
    delete from public.temp_file_snapshots where captured_at >= now() - interval '3 hours';
    insert into public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset, captured_at)
    values (current_database(), 1, v_bytes, null, now() - interval '20 minutes');

    insert into public.system_alerts(alert_type, severity, title, message, metadata)
    values ('temp_file_spill','MEDIUM','prova','prova',
            jsonb_build_object('dedupe_key','temp_spill:'||current_database()))
    returning id into v_id;

    perform public.scan_temp_files_spill();
    select resolved_at into v_medido from public.system_alerts where id = v_id;
    if v_medido is null then
      raise exception 'PROVA FALHOU | alerta de spill com a causa cessada continua aberto';
    end if;

    -- ---------- B) spill ativo: um unico alerta aberto, atualizado ----------
    delete from public.temp_file_snapshots where captured_at >= now() - interval '3 hours';
    insert into public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset, captured_at)
    values (current_database(), 1, v_bytes - 200::bigint*1024*1024, null, now() - interval '20 minutes');

    perform public.scan_temp_files_spill();
    perform public.scan_temp_files_spill();

    select count(*) into v_abertos
      from public.system_alerts
     where alert_type = 'temp_file_spill' and resolved_at is null
       and (metadata->>'dedupe_key') = 'temp_spill:'||current_database();
    if v_abertos <> 1 then
      raise exception 'PROVA FALHOU | spill ativo gerou % alertas abertos (esperado 1)', v_abertos;
    end if;

    -- ---------- C) XBZ: pedido fora da pendencia fecha, pendente fica ----------
    -- xbz_pedidos.tenant_id e' NOT NULL em producao: a prova herda o tenant de
    -- um pedido real para nao depender de um uuid fixo.
    select tenant_id into v_tenant
      from public.xbz_pedidos
     where tenant_id is not null
     limit 1;
    if v_tenant is null then
      raise exception 'PROVA IMPOSSIVEL | xbz_pedidos sem nenhum tenant para servir de referencia';
    end if;

    insert into public.xbz_pedidos(tenant_id, pedido_numero, pago, id_lote_debito_status, lote_debito_status3_data)
    values (v_tenant, 'PROVA_DEBITADO', true, 3, now()),
           (v_tenant, 'PROVA_PENDENTE', true, 2, null);

    insert into public.system_alerts(alert_type, severity, title, message, metadata)
    values ('xbz_pagamento_confirmado','HIGH','prova','prova', jsonb_build_object('pedido_numero','PROVA_DEBITADO')),
           ('xbz_pagamento_confirmado','HIGH','prova','prova', jsonb_build_object('pedido_numero','PROVA_PENDENTE')),
           ('xbz_pagamento_confirmado','HIGH','prova','prova', jsonb_build_object('pedido_numero','PROVA_INEXISTENTE'));

    perform public.scan_pagamento_xbz_pendente();

    select count(*) into v_abertos
      from public.system_alerts
     where alert_type = 'xbz_pagamento_confirmado'
       and resolved_at is null
       and (metadata->>'pedido_numero') like 'PROVA%';
    if v_abertos <> 1 then
      raise exception 'PROVA FALHOU | esperado 1 alerta XBZ aberto (o pendente), achou %', v_abertos;
    end if;
    if not exists (
      select 1 from public.system_alerts
       where alert_type = 'xbz_pagamento_confirmado' and resolved_at is null
         and (metadata->>'pedido_numero') = 'PROVA_PENDENTE'
    ) then
      raise exception 'PROVA FALHOU | o alerta do pedido realmente pendente foi fechado';
    end if;

    -- desfaz tudo que os cenarios criaram
    raise exception 'PROVA_OK' using errcode = 'ZZ999';
  exception when sqlstate 'ZZ999' then
    raise notice 'PROVA OK | spill fecha quando cessa e nao duplica enquanto corre; XBZ fecha so o debito efetivado';
  end;

  -- 2) efetiva a correcao agora, sem esperar a rodada da hora seguinte
  perform public.scan_temp_files_spill();
  perform public.scan_pagamento_xbz_pendente();

  select count(*) into v_abertos from public.system_alerts where resolved_at is null;
  raise notice 'alertas abertos depois da correcao: %', v_abertos;
end;
$prova$;

comment on function public.scan_temp_files_spill() is
  'Um alerta aberto por dedupe_key; fecha sozinho quando o spill cessa. Roda em run_all_health_scans.';
comment on function public.scan_pagamento_xbz_pendente() is
  'Fecha xbz_pagamento_confirmado quando o lote de debito efetiva (id_lote_debito_status 3) ou o pedido sai da pendencia; devolve os pendentes. Roda em run_all_health_scans.';