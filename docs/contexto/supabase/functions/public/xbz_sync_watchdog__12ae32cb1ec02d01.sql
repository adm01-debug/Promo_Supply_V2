CREATE OR REPLACE FUNCTION public.xbz_sync_watchdog()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
