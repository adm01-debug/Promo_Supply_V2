-- RLS-06 / RLS-07: duas funcoes SECURITY DEFINER ignoravam o isolamento por tenant.
--
-- RLS-06  public.resolve_alert(uuid, text): conferia so o papel admin e fazia
--   UPDATE system_alerts WHERE id = _alert_id, sem olhar o tenant. SECURITY DEFINER
--   ignora a RLS, entao o admin do grupo A resolvia (e gravava resolution_note e
--   resolved_by_email em metadata) alerta do grupo B, e a trilha em security_logs
--   registrava tenant_id alheio. A policy "Admins update system alerts"
--   (20261127131500) ja exige tenant_in_my_group(tenant_id) ou tenant_id IS NULL;
--   o RPC era um desvio mais largo que ela. Agora usa a mesma regra no WHERE.
--
-- RLS-07  public.get_effective_approver(uuid, uuid, numeric): lia approval_delegations
--   so por delegante_id, sem tenant. Qualquer usuario logado informando o UUID de um
--   aprovador de outra empresa recebia o delegado efetivo e o delegation_id. A irma
--   find_approval_rule ja filtra por tenant_in_my_group(tenant_id). Agora a delegacao
--   so casa se o tenant dela estiver no grupo do chamador.
--   Chamada sem usuario (auth.uid() IS NULL: service_role/cron/trigger de edge) segue
--   resolvendo a delegacao, como hoje; anon nao tem EXECUTE.
--
-- Assinaturas, retorno, SECURITY DEFINER e search_path inalterados; sem mudanca no
-- front (src/hooks/useApprovalRules.ts:157, src/lib/supabaseRpc.ts:185 e :220,
-- SystemAlertsView.tsx:46, HealthDashboard.tsx:282 chamam igual).
-- Rollback: supabase/rollbacks/20261207350000_revert_resolve_alert_e_get_effective_approver_escopo_tenant.sql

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

  -- Mesmo escopo da policy "Admins update system alerts": alerta do proprio grupo
  -- ou alerta global (tenant_id IS NULL). De outro grupo cai em "not found", sem
  -- confirmar que o alerta existe.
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
     AND (tenant_id IS NULL OR public.tenant_in_my_group(tenant_id))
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
    AND (auth.uid() IS NULL OR public.tenant_in_my_group(d.tenant_id))
    AND d.ativo = true
    AND now() BETWEEN d.data_inicio AND d.data_fim
    AND (d.categorias_permitidas = '[]'::jsonb OR p_categoria_id IS NULL OR d.categorias_permitidas @> to_jsonb(p_categoria_id))
    AND (d.valor_maximo IS NULL OR p_valor IS NULL OR p_valor <= d.valor_maximo)
  ORDER BY d.created_at DESC
  LIMIT 1;
END;
$function$;

-- Grants minimos (inalterados): so usuario logado e service_role.
REVOKE ALL ON FUNCTION public.resolve_alert(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_alert(uuid, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_effective_approver(uuid, uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_effective_approver(uuid, uuid, numeric) TO authenticated, service_role;

DO $prova$
DECLARE
  _ra text;
  _ea text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO _ra
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'resolve_alert'
     AND pg_get_function_identity_arguments(p.oid) = '_alert_id uuid, _note text';
  SELECT pg_get_functiondef(p.oid) INTO _ea
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'get_effective_approver'
     AND pg_get_function_identity_arguments(p.oid) = 'p_approver_id uuid, p_categoria_id uuid, p_valor numeric';

  IF _ra IS NULL OR _ea IS NULL THEN
    RAISE EXCEPTION 'resolve_alert ou get_effective_approver nao existe depois da migration';
  END IF;
  IF _ra NOT LIKE '%tenant_in_my_group(tenant_id)%' THEN
    RAISE EXCEPTION 'resolve_alert nao valida o tenant do alerta';
  END IF;
  IF _ea NOT LIKE '%tenant_in_my_group(d.tenant_id)%' THEN
    RAISE EXCEPTION 'get_effective_approver nao valida o tenant da delegacao';
  END IF;
  IF _ra NOT LIKE '%search_path%public%' OR _ea NOT LIKE '%search_path%public%' THEN
    RAISE EXCEPTION 'search_path fixo perdido';
  END IF;

  IF has_function_privilege('anon', 'public.resolve_alert(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.get_effective_approver(uuid,uuid,numeric)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon nao pode ter EXECUTE nestas funcoes';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.resolve_alert(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.get_effective_approver(uuid,uuid,numeric)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu EXECUTE: o front quebraria';
  END IF;

  RAISE NOTICE 'resolve_alert e get_effective_approver agora respeitam o tenant do chamador';
END
$prova$;
