-- Alerta do XBZ passa a dizer a CAUSA e a separar o que o cliente ve do que e'
-- falha da nossa edge.
--
-- Causa raiz medida em producao (04/12/2026, leitura real do banco):
--   - xbz_sync_watchdog() grava severity = 'high' (minusculo).
--   - claim_alerts_batch so reserva severity IN ('HIGH','CRITICAL').
--   - Resultado: 0 alertas pendentes ha semanas e os alertas do XBZ sem
--     dispatched_at, ou seja, NUNCA saem do banco. Em 04/12 o alerta
--     'Integracao XBZ sem credencial cadastrada' estava aberto desde 22/11
--     sem que ninguem tivesse sido avisado.
--   - O titulo tambem nao distinguia "nenhuma credencial cadastrada" (acao do
--     cliente) de "credencial cadastrada mas sem pedidos espelhados" (nossa
--     edge falhando). O caso 2 aparecia como se o cliente nao tivesse
--     configurado nada.
--
-- Correcao:
--   1. severidade em maiusculo (a partir da 20261127200000 ha gatilho que
--      normaliza; aqui o valor passa a nascer certo).
--   2. titulo/mensagem separados por sem_credencial x alha_api.
--   3. rebaixa tambem os dois alertas ja abertos em producao, para que o
--      dispatcher (ja existente) consiga entrega-los.
--
-- Reversao: DROP FUNCTION e recriar a versao da 20261122090000_corrige_watchdog_xbz_cego.sql.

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
$function$;

REVOKE ALL ON FUNCTION public.xbz_sync_watchdog() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_sync_watchdog() TO service_role;

-- Os alertas abertos em producao nasceram com high minusculo e ficaram fora
-- da fila do dispatcher; normalizar agora libera a entrega.
UPDATE public.system_alerts
   SET severity = 'HIGH'
 WHERE alert_type = 'xbz_sync_stalled'
   AND resolved_at IS NULL
   AND severity <> 'HIGH';

-- Prova do que foi criado (mesmo padrao das migrations anteriores).
DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'xbz_sync_watchdog'
      AND p.prosrc LIKE '%sem_pedidos_ou_falha_api%'
  ) THEN
    RAISE EXCEPTION 'xbz_sync_watchdog nao foi atualizado';
  END IF;
END;
$do$;
-- Assinatura base de alertas: sem nenhuma linha em `alert_subscriptions` o
-- dispatcher cai em `no_subscribers` e o alerta morre no banco. Medido em
-- producao (04/12/2026): `alert_subscriptions` tinha 0 linhas e alertas HIGH
-- ficaram com `dispatch_status = 'no_subscribers'`.
--
-- Assina in-app todo usuario com papel `admin` - quem opera o sistema precisa
-- saber que ele esta quebrado. Contas de teste do seed e a conta `e2e` ficam de
-- fora. Quem ja tiver assinatura (ativa ou desativada) nesse canal nao e'
-- mexido: `ON CONFLICT` nao serviria, porque `alert_type` e' NULL e NULL nunca
-- casa em unique constraint.
INSERT INTO public.alert_subscriptions (user_id, alert_type, min_severity, channel, enabled)
SELECT DISTINCT r.user_id, NULL, 'HIGH', 'inapp', true
FROM public.user_roles r
JOIN auth.users u ON u.id = r.user_id
WHERE r.role = 'admin'
  AND u.email NOT LIKE '%@promo.local'
  AND u.email <> 'e2e@promobrindes.com.br'
  AND u.email NOT LIKE 'teste-mcp%'
  AND NOT EXISTS (
    SELECT 1 FROM public.alert_subscriptions s
    WHERE s.user_id = r.user_id
      AND s.alert_type IS NULL
      AND s.channel = 'inapp'
  );
