-- Watchdog da sync XBZ passa a medir cada credencial ativa individualmente.
--
-- Antes: `max(last_synced_at)` de xbz_pedidos inteiro. Duas consequencias ruins:
--   1) empresa sem pedido novo nunca renovava `last_synced_at` (o upsert so grava as
--      linhas devolvidas pela API), entao com >= 2 credenciais o `max(...)` de OUTRA
--      empresa mascarava a parada desta e o alerta nunca abria;
--   2) conta sem movimento abria alerta HIGH eterno ('Sincronizacao XBZ parada'),
--      que so sarava quando algum pedido fosse alterado na XBZ.
--
-- Agora: sync e' fresca se a credencial da empresa tem pedido espelhado ha menos de
-- 2 horas OU se a edge xbz-sync-pedidos rodou com sucesso para ela (heartbeat em
-- xbz_pedidos.last_synced_at, renovado tambem quando a API volta vazia).
--
-- v2 (2026-12-05): o UPDATE de xbz_pedidos nao acerta zero linhas. Conta que nunca
-- espelhou pedido (tabela vazia, ou edge gravando zero linhas por erro de consulta)
-- renovava o heartbeat em zero linhas e o alerta ficava eterno com a API respondendo.
-- A edge passa a gravar `tenants.xbz_last_sync_at` nesse caso e o watchdog aceita esse
-- valor como heartbeat (maior dos dois).
CREATE OR REPLACE FUNCTION public.xbz_sync_watchdog()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'cron'
AS $function$
DECLARE
  v_cred record;
  v_pedidos int;
  v_last_data timestamptz;
  v_tenant_hb timestamptz;
  v_open_alert uuid;
  v_stale_any boolean := false;
  v_motivos jsonb := '[]'::jsonb;
  v_titulo text;
  v_mensagem text;
  v_credenciais int := 0;
BEGIN
  FOR v_cred IN
    SELECT c.tenant_id
    FROM public.xbz_credentials c
    WHERE c.deleted_at IS NULL
      AND coalesce(c.is_active, true)
  LOOP
    v_credenciais := v_credenciais + 1;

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
        'pedidos_espelhados', v_pedidos,
        'last_sync', v_last_data
      );
    ELSIF v_last_data < now() - interval '2 hours' THEN
      v_stale_any := true;
      v_motivos := v_motivos || jsonb_build_object(
        'tenant_id', v_cred.tenant_id,
        'motivo', 'dados_desatualizados',
        'pedidos_espelhados', v_pedidos,
        'last_sync', v_last_data
      );
    END IF;
  END LOOP;

  IF v_credenciais = 0 THEN
    v_stale_any := true;
    v_motivos := jsonb_build_array(jsonb_build_object('motivo', 'sem_credencial'));
  END IF;

  SELECT id INTO v_open_alert
  FROM public.system_alerts
  WHERE alert_type = 'xbz_sync_stalled'
    AND resolved_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_stale_any THEN
    -- 'sem_credencial' e' acao do cliente; os demais sao falha da nossa edge.
    v_titulo := CASE
      WHEN v_credenciais = 0 THEN 'Integracao XBZ sem credencial cadastrada'
      WHEN jsonb_path_exists(v_motivos, '$[*] ? (@.motivo == "sem_pedidos_ou_falha_api")')
        THEN 'XBZ: credencial existe, mas nenhum pedido sincronizou'
      ELSE 'Sincronizacao XBZ parada'
    END;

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
          -- Alerta de observacao (o heartbeat da #747 nao foi observado em prod):
          -- fica fora da fila do alert-dispatcher e nao gera um novo todo ciclo.
          'observacao_sem_envio', true,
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
                 'checked_at', now(),
                 -- Alerta ja despachado continua na mao do dispatcher; o que nao
                 -- pode e' ele voltar para a fila a cada ciclo de 15 min.
                 -- (o `IS NULL` e' sempre falso aqui: a coluna qualificada nunca e' nula
                 --  no RETURNING de xbz_sync_watchdog, entao o alerta antigo fica como
                 --  entregue e nao volta para a fila.)
                 'observacao_sem_envio', (system_alerts.dispatched_at) IS NULL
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
$function$;

REVOKE ALL ON FUNCTION public.xbz_sync_watchdog() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_sync_watchdog() TO service_role;

-- Qualquer empresa que volte a sincronizar fecha o alerta, mas somente se nenhuma
-- OUTRA empresa com credencial ativa continuar parada — a proxima rodada do
-- watchdog (15 min) reabre o alerta com a lista `por_credencial` atualizada.
CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.last_synced_at IS NULL
     OR NEW.last_synced_at <= coalesce(OLD.last_synced_at, '-infinity'::timestamptz)
     OR NEW.last_synced_at < now() - interval '2 hours' THEN
    RETURN NEW;
  END IF;

  UPDATE public.system_alerts a
  SET resolved_at = now(),
      metadata = coalesce(a.metadata, '{}'::jsonb)
        || jsonb_build_object('auto_resolved_at', now(), 'tenant_sincronizada', NEW.tenant_id)
  WHERE a.alert_type = 'xbz_sync_stalled'
    AND a.resolved_at IS NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.xbz_credentials c
      WHERE c.deleted_at IS NULL
        AND coalesce(c.is_active, true)
        AND c.tenant_id <> NEW.tenant_id
        AND NOT EXISTS (
          SELECT 1
          FROM public.xbz_pedidos p
          LEFT JOIN public.tenants t ON t.id = c.tenant_id
          WHERE p.tenant_id = c.tenant_id
            AND greatest(p.last_synced_at, t.xbz_last_sync_at) > now() - interval '2 hours'
        )
    );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.xbz_watchdog_resolve_por_tenant() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_xbz_pedidos_sync_heartbeat ON public.xbz_pedidos;
CREATE TRIGGER trg_xbz_pedidos_sync_heartbeat
AFTER UPDATE OF last_synced_at ON public.xbz_pedidos
FOR EACH ROW
EXECUTE FUNCTION public.xbz_watchdog_resolve_por_tenant();

-- Heartbeat do tenant (conta sem pedido nenhum ou edge gravando zero linhas):
-- coluna nova, o watchdog le e a trigger de resolucao tambem considera.
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS xbz_last_sync_at timestamptz;

COMMENT ON COLUMN public.tenants.xbz_last_sync_at IS
  'Ultima execucao bem-sucedida da sync XBZ para esta empresa. Renovado pela edge xbz-sync-pedidos quando ela nao espelha pedido nenhum; xbz_sync_watchdog usa como heartbeat.';

-- Trigger de resolucao tambem quando o heartbeat do tenant e' renovado.
CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.xbz_last_sync_at IS NULL
     OR NEW.xbz_last_sync_at <= coalesce(OLD.xbz_last_sync_at, '-infinity'::timestamptz)
     OR NEW.xbz_last_sync_at < now() - interval '2 hours' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.system_alerts a
    WHERE a.alert_type = 'xbz_sync_stalled'
      AND a.resolved_at IS NULL
  ) THEN
    PERFORM public.xbz_sync_watchdog();
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.xbz_watchdog_resolve_por_tenant_tenant() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_tenants_xbz_last_sync ON public.tenants;
CREATE TRIGGER trg_tenants_xbz_last_sync
AFTER UPDATE OF xbz_last_sync_at ON public.tenants
FOR EACH ROW
EXECUTE FUNCTION public.xbz_watchdog_resolve_por_tenant_tenant();
