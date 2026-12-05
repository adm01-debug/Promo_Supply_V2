-- v2 do watchdog XBZ (recuperado de trabalho nao publicado de 2026-12-05).
--
-- Problema: `touchSyncedAt` da edge fazia UPDATE em xbz_pedidos. Conta que nunca
-- espelhou pedido (tabela vazia, ou edge gravando zero linhas por erro de consulta)
-- renova o heartbeat em ZERO linhas. O watchdog continuava lendo max(last_synced_at)
-- vazio e o alerta `xbz_sync_stalled` ficava eterno mesmo com a API respondendo.
--
-- Correcao:
--   1. `tenants.xbz_last_sync_at` = heartbeat por empresa, renovado pela edge em
--      qualquer execucao bem-sucedida (inclusive quando nao espelha pedido).
--   2. Watchdog aceita o maior dos dois (pedido espelhado OU heartbeat do tenant).
--   3. Trigger em tenants resolve o alerta quando o heartbeat renova.
--   4. Alerta ja despachado nao volta para a fila do alert-dispatcher.

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS xbz_last_sync_at timestamptz;

COMMENT ON COLUMN public.tenants.xbz_last_sync_at IS
  'Ultima execucao bem-sucedida da sync XBZ para esta empresa. Renovado pela edge xbz-sync-pedidos quando ela nao espelha pedido nenhum; xbz_sync_watchdog usa como heartbeat.';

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
$function$;

REVOKE ALL ON FUNCTION public.xbz_sync_watchdog() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_sync_watchdog() TO service_role;

-- Trigger de resolucao quando o heartbeat do tenant e' renovado.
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

-- Trigger existente de xbz_pedidos tambem passa a considerar o heartbeat do tenant.
CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.system_alerts a
    WHERE a.alert_type = 'xbz_sync_stalled'
      AND a.resolved_at IS NULL
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.xbz_credentials c
     WHERE coalesce(c.is_active, true)
       AND c.tenant_id <> NEW.tenant_id
       AND NOT EXISTS (
         SELECT 1
           FROM public.xbz_pedidos p
           LEFT JOIN public.tenants t ON t.id = c.tenant_id
          WHERE p.tenant_id = c.tenant_id
            AND greatest(p.last_synced_at, t.xbz_last_sync_at) > now() - interval '2 hours'
       )
  ) THEN
    RETURN NEW;
  END IF;

  PERFORM public.xbz_sync_watchdog();
  RETURN NEW;
END;
$function$;

DO $prova$
DECLARE v_col boolean; v_anon boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'xbz_last_sync_at'
  ) INTO v_col;
  SELECT has_function_privilege('anon', 'public.xbz_sync_watchdog()', 'EXECUTE') INTO v_anon;
  IF NOT v_col THEN RAISE EXCEPTION 'coluna tenants.xbz_last_sync_at ausente'; END IF;
  IF v_anon THEN RAISE EXCEPTION 'anon consegue executar xbz_sync_watchdog'; END IF;
  RAISE NOTICE 'ok: coluna criada, watchdog fechado para anon';
END;
$prova$;
