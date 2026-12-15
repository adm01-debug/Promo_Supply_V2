-- ============================================================================
-- Recebe `pedido.prazo_iniciado` (contrato v1, dono Promo_Champions_V2.1) no
-- Supply.
--
-- Por que existe: o Champions passou a formalizar, nos pedidos de compra, a data
-- de entrega prometida ao cliente final (politica de prazo de 15/12/2026). O
-- Supply monta a OC mas nunca soube do prazo: `pedidos.data_previsao` chegava a
-- NULL e todo indicador de atraso (CriticalAlertsBar, PurchaseClimateWidget,
-- RiskHeatMap, SupplierAlertsPanel, SupplierRankingPanel,
-- SupplierRiskAnalysis) ficava cego — pedido atrasado nao virava alerta.
--
-- Onde este evento encaixa no que ja existe: a data que o Champions promete ao
-- cliente e a referencia certa, porque e ela que a OC tem de cumprir. Ela entra
-- em `data_previsao` (a coluna que o Supply ja le como "prazo do pedido"); o
-- despacho-limite sugerido fica no resumo, para consulta, sem criar coluna nova.
--
-- Idempotencia: `evento_inbox.evento_id` (o despachante do Champions reenvia
-- ate 2xx). Evento repetido nao mexe em nada. Prazo so avanca: um evento mais
-- velho (ocorrido_em anterior ao ja gravado) nao sobrescreve a data, porque o
-- reenvio fora de ordem nao pode rejuvenescer um pedido atrasado.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.registrar_prazo_prometido(
  p_evento_id uuid,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_pedido_id uuid;
  v_ped record;
  v_entrega date;
  v_despacho date;
  v_prioridade text;
  v_contagem timestamptz;
  v_recebido_em timestamptz;
  v_resumo jsonb;
  v_status text;
BEGIN
  IF nullif(btrim(coalesce(p_origem, '')), '') IS NULL THEN
    RAISE EXCEPTION 'origem_invalida: prazo prometido sem origem.'
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  v_entrega := nullif(btrim(coalesce(p_dados ->> 'entrega_prometida_ate', '')), '')::date;
  IF v_entrega IS NULL THEN
    RAISE EXCEPTION 'prazo_invalido: entrega_prometida_ate ausente ou fora do formato AAAA-MM-DD.'
      USING ERRCODE = '22007';
  END IF;
  v_despacho := nullif(btrim(coalesce(p_dados ->> 'despacho_limite_sugerido', '')), '')::date;
  v_prioridade := nullif(btrim(coalesce(p_dados ->> 'prioridade', '')), '');
  v_contagem := nullif(btrim(coalesce(p_dados ->> 'contagem_iniciada_em', '')), '')::timestamptz;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'pedido.prazo_iniciado', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'alterou', false
    );
  END IF;

  SELECT p.id, p.status, p.data_previsao
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe neste tenant.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_resumo := jsonb_build_object(
    'entrega_prometida_ate', v_entrega,
    'despacho_limite_sugerido', v_despacho,
    'prioridade', v_prioridade,
    'contagem_iniciada_em', v_contagem,
    'dias_uteis_prometidos', nullif(btrim(coalesce(p_dados ->> 'dias_uteis_prometidos', '')), '')::integer,
    'origem', p_origem,
    'ocorrido_em', p_ocorrido_em
  );

  -- O prazo ja foi gravado com ocorrido_em mais recente? Reenvio velho nao volta.
  SELECT max(e.ocorrido_em) INTO v_recebido_em
    FROM public.evento_inbox e
   WHERE e.tipo = 'pedido.prazo_iniciado'
     AND e.ids ->> 'supply_pedido_compra_id' = v_pedido_id::text
     AND e.evento_id <> p_evento_id;

  IF v_recebido_em IS NOT NULL AND v_recebido_em > p_ocorrido_em AND v_ped.data_previsao IS NOT NULL THEN
    RETURN jsonb_build_object(
      'repetido', false, 'pedido_id', v_pedido_id, 'status', v_ped.status, 'alterou', false
    );
  END IF;

  UPDATE public.pedidos
     SET data_previsao = v_entrega,
         updated_at = now()
   WHERE id = v_pedido_id;

  RETURN jsonb_build_object(
    'pedido_id', v_pedido_id,
    'repetido', false,
    'status', v_ped.status,
    'data_previsao', v_entrega,
    'despacho_limite_sugerido', v_despacho,
    'prioridade', v_prioridade,
    'resumo', v_resumo,
    'alterou', v_ped.data_previsao IS DISTINCT FROM v_entrega
  );
END;
$fn$;

COMMENT ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb) IS
  'Grava na OC a data de entrega prometida ao cliente que o Champions publica em pedido.prazo_iniciado v1. Alimenta pedidos.data_previsao (indicadores de atraso do Supply). Idempotente por evento_id; prazo nao retrocede.';

REVOKE ALL ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb) TO service_role;
