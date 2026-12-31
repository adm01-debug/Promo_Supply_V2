-- Reversao de 20261207350000_resolve_alert_e_get_effective_approver_escopo_tenant.sql.
-- NAO e aplicada automaticamente: fica fora de supabase/migrations/ de proposito.
-- Volta as duas funcoes ao corpo anterior (sem validar o tenant do chamador), o que
-- reabre RLS-06 (resolver alerta de outro grupo) e RLS-07 (ler delegacao de outro grupo).

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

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

CREATE OR REPLACE FUNCTION public.get_effective_approver(p_approver_id uuid, p_categoria_id uuid DEFAULT NULL::uuid, p_valor numeric DEFAULT NULL::numeric)
 RETURNS TABLE(approver_id uuid, delegation_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(d.delegado_id, p_approver_id) as approver_id,
    d.id as delegation_id
  FROM (SELECT p_approver_id as uid) base
  LEFT JOIN public.approval_delegations d ON 
    d.delegante_id = p_approver_id
    AND d.ativo = true
    AND now() BETWEEN d.data_inicio AND d.data_fim
    AND (d.categorias_permitidas = '[]'::jsonb OR p_categoria_id IS NULL OR d.categorias_permitidas @> to_jsonb(p_categoria_id))
    AND (d.valor_maximo IS NULL OR p_valor IS NULL OR p_valor <= d.valor_maximo)
  ORDER BY d.created_at DESC
  LIMIT 1;
END;
$function$;

commit;
