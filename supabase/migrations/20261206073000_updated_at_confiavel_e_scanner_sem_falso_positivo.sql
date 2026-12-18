-- O cron run-all-health-scans-hourly (job 126, religado em 20261206065000) abriu
-- 24 alertas schema_hygiene_updated_at na primeira rodada (07:17 de 06/12/2026):
-- tabela com coluna updated_at e sem gatilho que a mantenha. Conferido tabela por
-- tabela em producao, sao dois problemas diferentes:
--
--   1) 17 tabelas realmente nao tem nenhum gatilho BEFORE UPDATE que toque
--      updated_at. O valor so muda se o app mandar na mao: a data de alteracao
--      mente e a auditoria perde o rastro.
--   2) 7 sao FALSO POSITIVO: ja mantem updated_at por funcao de nome diferente —
--      update_approval_updated_at (approval_delegations, approval_rules,
--      approval_workflows), update_saved_filters_updated_at (saved_filters),
--      signature_requests_touch (signature_requests), tg_secret_rotation_maintain
--      (secret_rotation_schedule) e calc_checklist_overall_score
--      (receiving_checklists). O scanner so reconhecia o nome
--      update_updated_at_column, entao alertaria sobre elas para sempre.
--
-- Esta migration faz as duas coisas e fecha os alertas que deixaram de valer.
-- Idempotente: DROP TRIGGER IF EXISTS antes de cada CREATE, CREATE OR REPLACE na
-- funcao, UPDATE condicionado.

-- 1) Gatilho de updated_at nas 17 tabelas sem nenhum.
DROP TRIGGER IF EXISTS trg_account_lockouts_set_updated_at ON public.account_lockouts;
CREATE TRIGGER trg_account_lockouts_set_updated_at BEFORE UPDATE ON public.account_lockouts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_category_strategies_set_updated_at ON public.category_strategies;
CREATE TRIGGER trg_category_strategies_set_updated_at BEFORE UPDATE ON public.category_strategies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_cost_centers_set_updated_at ON public.cost_centers;
CREATE TRIGGER trg_cost_centers_set_updated_at BEFORE UPDATE ON public.cost_centers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_cron_heartbeats_set_updated_at ON public.cron_heartbeats;
CREATE TRIGGER trg_cron_heartbeats_set_updated_at BEFORE UPDATE ON public.cron_heartbeats FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_geo_settings_set_updated_at ON public.geo_settings;
CREATE TRIGGER trg_geo_settings_set_updated_at BEFORE UPDATE ON public.geo_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_organizations_set_updated_at ON public.organizations;
CREATE TRIGGER trg_organizations_set_updated_at BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_penalty_escalation_config_set_updated_at ON public.penalty_escalation_config;
CREATE TRIGGER trg_penalty_escalation_config_set_updated_at BEFORE UPDATE ON public.penalty_escalation_config FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_qualification_requirements_set_updated_at ON public.qualification_requirements;
CREATE TRIGGER trg_qualification_requirements_set_updated_at BEFORE UPDATE ON public.qualification_requirements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_sourcing_events_set_updated_at ON public.sourcing_events;
CREATE TRIGGER trg_sourcing_events_set_updated_at BEFORE UPDATE ON public.sourcing_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_sourcing_pipeline_set_updated_at ON public.sourcing_pipeline;
CREATE TRIGGER trg_sourcing_pipeline_set_updated_at BEFORE UPDATE ON public.sourcing_pipeline FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_sourcing_responses_set_updated_at ON public.sourcing_responses;
CREATE TRIGGER trg_sourcing_responses_set_updated_at BEFORE UPDATE ON public.sourcing_responses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_spot_pedidos_set_updated_at ON public.spot_pedidos;
CREATE TRIGGER trg_spot_pedidos_set_updated_at BEFORE UPDATE ON public.spot_pedidos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_supplier_bonifications_set_updated_at ON public.supplier_bonifications;
CREATE TRIGGER trg_supplier_bonifications_set_updated_at BEFORE UPDATE ON public.supplier_bonifications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_supplier_documents_set_updated_at ON public.supplier_documents;
CREATE TRIGGER trg_supplier_documents_set_updated_at BEFORE UPDATE ON public.supplier_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_supplier_qualification_scores_set_updated_at ON public.supplier_qualification_scores;
CREATE TRIGGER trg_supplier_qualification_scores_set_updated_at BEFORE UPDATE ON public.supplier_qualification_scores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_workflow_instances_set_updated_at ON public.workflow_instances;
CREATE TRIGGER trg_workflow_instances_set_updated_at BEFORE UPDATE ON public.workflow_instances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_workflow_templates_set_updated_at ON public.workflow_templates;
CREATE TRIGGER trg_workflow_templates_set_updated_at BEFORE UPDATE ON public.workflow_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) Scanner passa a aceitar qualquer gatilho BEFORE UPDATE cuja funcao mexa em
--    updated_at, nao so o nome update_updated_at_column.
CREATE OR REPLACE FUNCTION public.scan_schema_hygiene()
 RETURNS TABLE(table_name text, issue text, severity text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_rec  record;
  v_dedup_days int := 30;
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
    RETURN NEXT;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'schema_hygiene_updated_at'
        AND (metadata->>'table_name') = v_rec.tbl
        AND created_at > now() - (v_dedup_days || ' days')::interval
    ) THEN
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
            format('SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;', v_rec.tbl)
        )
      );
    END IF;
  END LOOP;

  RETURN;
END;
$function$;

-- 3) Fecha os alertas abertos cuja tabela passou a ter updated_at mantido.
UPDATE public.system_alerts a
   SET resolved_at = now(),
       metadata = COALESCE(a.metadata, '{}'::jsonb)
                  || jsonb_build_object('resolution_note',
                       'Resolvido pela migration 20261206073000: gatilho criado ou falso positivo do scanner.')
 WHERE a.alert_type = 'schema_hygiene_updated_at'
   AND a.resolved_at IS NULL
   AND EXISTS (
     SELECT 1
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_trigger tg ON tg.tgrelid = c.oid AND NOT tg.tgisinternal
       JOIN pg_proc p ON p.oid = tg.tgfoid
      WHERE n.nspname || '.' || c.relname = (a.metadata->>'table_name')
        AND (tg.tgtype & 2) <> 0
        AND (tg.tgtype & 16) <> 0
        AND (p.proname = 'update_updated_at_column' OR p.prosrc ~* 'updated_at')
   );

DO $do$
DECLARE
  _faltando int;
  _abertos  int;
BEGIN
  SELECT count(*) INTO _faltando FROM public.scan_schema_hygiene();
  IF _faltando > 0 THEN
    RAISE EXCEPTION 'ainda ha % tabela(s) com updated_at sem gatilho que a mantenha', _faltando;
  END IF;

  SELECT count(*) INTO _abertos
    FROM public.system_alerts
   WHERE alert_type = 'schema_hygiene_updated_at' AND resolved_at IS NULL;
  IF _abertos > 0 THEN
    RAISE EXCEPTION '% alerta(s) schema_hygiene_updated_at continuam abertos', _abertos;
  END IF;

  RAISE NOTICE 'updated_at mantido em todas as tabelas de public; scanner sem falso positivo';
END $do$;
