-- public.resolve_alert() estava quebrada em producao: o corpo gravava em
-- public.audit_logs (action, entity_type, entity_id, user_id, tenant_id, metadata),
-- mas audit_logs nao tem coluna "action" (tem action_type), entity_type e um enum
-- de negocio sem o valor 'system_alert', entity_id e text e tenant_id e NOT NULL.
-- Resultado: SQLSTATE 42703 (undefined_column), que o handler "WHEN undefined_table"
-- nao capturava, e a excecao desfazia o UPDATE. Nenhum botao Resolver da interface
-- conseguia fechar alerta (src/components/admin/telemetry/SystemAlertsView.tsx:46 e
-- src/pages/admin/HealthDashboard.tsx:282).
--
-- audit_logs e a trilha fiscal de negocio, com cadeia de hash, append-only e enums
-- fechados: alerta de sistema nao pertence a ela. A trilha correta e
-- public.security_logs, via o helper public.log_security_event() que ja existe.
-- A gravacao da trilha vira best-effort em bloco proprio: nunca mais pode desfazer
-- a resolucao do alerta.

CREATE OR REPLACE FUNCTION public.resolve_alert(_alert_id uuid, _note text DEFAULT NULL::text)
 RETURNS public.system_alerts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _row public.system_alerts;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'auth required';
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'admin role required';
  END IF;

  UPDATE public.system_alerts
     SET resolved_at = now(),
         resolved_by = auth.uid(),
         metadata = COALESCE(metadata, '{}'::jsonb)
                    || jsonb_build_object(
                         'resolution_note', _note,
                         'resolved_by_email',
                           (SELECT email FROM auth.users WHERE id = auth.uid())
                       )
   WHERE id = _alert_id
     AND resolved_at IS NULL
  RETURNING * INTO _row;

  IF _row.id IS NULL THEN
    RAISE EXCEPTION 'alert not found or already resolved';
  END IF;

  -- Trilha em public.security_logs. Best-effort: falha aqui nao desfaz a resolucao.
  BEGIN
    PERFORM public.log_security_event(
      auth.uid(),
      'alert_resolved',
      'Alerta ' || COALESCE(_row.alert_type, '(sem tipo)') || ' resolvido manualmente',
      NULL,
      NULL,
      jsonb_build_object(
        'alert_id',   _alert_id,
        'alert_type', _row.alert_type,
        'severity',   _row.severity,
        'tenant_id',  _row.tenant_id,
        'note',       _note
      ),
      'info'
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN _row;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.resolve_alert(uuid, text) TO authenticated;

DO $$
DECLARE
  _def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO _def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'resolve_alert';

  IF _def IS NULL THEN
    RAISE EXCEPTION 'public.resolve_alert nao existe depois da migration';
  END IF;

  IF _def LIKE '%audit_logs%' THEN
    RAISE EXCEPTION 'public.resolve_alert ainda referencia audit_logs';
  END IF;

  IF _def NOT LIKE '%log_security_event%' THEN
    RAISE EXCEPTION 'public.resolve_alert nao grava trilha em security_logs';
  END IF;

  RAISE NOTICE 'public.resolve_alert corrigida: trilha em security_logs, sem audit_logs';
END $$;
