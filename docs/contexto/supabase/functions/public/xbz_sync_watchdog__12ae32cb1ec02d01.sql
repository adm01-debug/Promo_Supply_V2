CREATE OR REPLACE FUNCTION public.xbz_sync_watchdog()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'cron'
AS $function$
DECLARE
  v_last_data timestamptz;
  v_pedidos int;
  v_cred_ativas int;
  v_open_alert uuid;
  v_stale boolean;
  v_motivo text;
  v_titulo text;
  v_mensagem text;
BEGIN
  -- Saude medida pelo dado espelhado, nao pelo agendador.
  SELECT count(*), max(last_synced_at) INTO v_pedidos, v_last_data
  FROM public.xbz_pedidos;

  SELECT count(*) INTO v_cred_ativas
  FROM public.xbz_credentials c
  WHERE c.deleted_at IS NULL
    AND coalesce(c.is_active, true);

  v_stale := v_pedidos = 0
          OR v_last_data IS NULL
          OR v_last_data < now() - interval '2 hours';

  v_motivo := CASE
    WHEN v_cred_ativas = 0 THEN 'sem_credencial'
    WHEN v_pedidos = 0 THEN 'sem_pedidos_ou_falha_api'
    WHEN v_stale THEN 'dados_desatualizados'
    ELSE 'ok'
  END;

  -- 'sem_credencial' e' acao do cliente; os demais sao falha da nossa edge.
  v_titulo := CASE v_motivo
    WHEN 'sem_credencial' THEN 'Integracao XBZ sem credencial cadastrada'
    WHEN 'sem_pedidos_ou_falha_api' THEN 'XBZ: credencial existe, mas nenhum pedido sincronizou'
    ELSE 'Sincronizacao XBZ parada'
  END;

  v_mensagem := CASE v_motivo
    WHEN 'sem_credencial' THEN
      'Nenhuma credencial XBZ ativa esta cadastrada: o catalogo e os pedidos XBZ nao sincronizam. Cadastre em Catalogo XBZ > Credenciais.'
    WHEN 'sem_pedidos_ou_falha_api' THEN
      'Existe credencial XBZ ativa, mas nenhum pedido foi espelhado. A falha esta na edge xbz-sync-pedidos (token, permissao ou API), nao no cadastro.'
    ELSE
      format('Nenhum pedido XBZ novo ha mais de 2 horas (ultimo: %s).', coalesce(v_last_data::text, 'nunca'))
  END;

  SELECT id INTO v_open_alert
  FROM public.system_alerts
  WHERE alert_type = 'xbz_sync_stalled'
    AND resolved_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_stale THEN
    IF v_open_alert IS NULL THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'xbz_sync_stalled',
        'HIGH',
        v_titulo,
        v_mensagem,
        jsonb_build_object(
          'motivo', v_motivo,
          'pedidos_espelhados', v_pedidos,
          'credenciais_ativas', v_cred_ativas,
          'last_data', v_last_data,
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
                 'motivo', v_motivo,
                 'pedidos_espelhados', v_pedidos,
                 'credenciais_ativas', v_cred_ativas,
                 'last_data', v_last_data,
                 'checked_at', now()
               )
      WHERE id = v_open_alert;
    END IF;
  ELSIF v_open_alert IS NOT NULL THEN
    UPDATE public.system_alerts
    SET resolved_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb)
          || jsonb_build_object('auto_resolved_at', now(), 'last_data', v_last_data)
    WHERE id = v_open_alert;
  END IF;

  RETURN jsonb_build_object(
    'stale', v_stale,
    'motivo', v_motivo,
    'pedidos_espelhados', v_pedidos,
    'credenciais_ativas', v_cred_ativas,
    'last_success', v_last_data,
    'last_failure', NULL
  );
END;
$function$
