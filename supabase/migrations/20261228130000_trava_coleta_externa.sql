-- ============================================================================
-- Trava da coleta externa (passo P25 do manual do ecossistema, C5-ME-05)
--
-- Causa: `autorizar_coleta_pedido` (20261221224500) aceita tipo de compra
-- `gravacao_externa` com coleta `externa`. O P25 diz que coleta externa e' so de
-- produto sem gravacao.
--
-- O que muda: a RPC recusa essa combinacao. O resto da funcao e' copia fiel da
-- versao anterior. Coleta ja liberada nao e' afetada (o reenvio nao revalida).
--
-- Idempotente. Reversao:
-- supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql
-- ============================================================================

CREATE OR REPLACE FUNCTION public.autorizar_coleta_pedido(
  p_pedido_id uuid,
  p_tipo_compra text,
  p_tipo_coleta text,
  p_volumes integer,
  p_peso_kg numeric,
  p_disponivel_a_partir_de date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  c_tipo      constant text := 'compra.coleta_autorizada';
  v_uid       uuid := auth.uid();
  v_ped       public.pedidos%ROWTYPE;
  v_ja        boolean;
  v_pago      numeric;
  v_entrada   numeric;
  v_champions text;
  v_singu     text;
  v_evento    uuid;
  v_destinos  text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para liberar a coleta.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND OR NOT public.tenant_in_my_group(v_ped.tenant_id) THEN
    RAISE EXCEPTION 'Pedido de compra não encontrado.' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(v_uid, 'buyer'::app_role)
          OR public.has_role(v_uid, 'coordinator'::app_role)
          OR public.has_role(v_uid, 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) libera a coleta.' USING ERRCODE = '42501';
  END IF;

  IF v_ped.status NOT IN ('enviado', 'em_transito') THEN
    RAISE EXCEPTION 'A coleta só é liberada em ordem de compra emitida (enviada ao fornecedor).' USING ERRCODE = '22023';
  END IF;

  v_ja := v_ped.coleta_autorizada_em IS NOT NULL;

  IF NOT v_ja THEN
    IF COALESCE(p_tipo_compra, '') NOT IN ('fabricado', 'liso', 'importadora', 'gravacao_externa') THEN
      RAISE EXCEPTION 'Informe o tipo de compra.' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_tipo_coleta, '') NOT IN ('interna', 'externa') THEN
      RAISE EXCEPTION 'Tipo de coleta deve ser interna (São Paulo) ou externa (transportadora).' USING ERRCODE = '22023';
    END IF;
    IF p_tipo_compra = 'gravacao_externa' AND p_tipo_coleta = 'externa' THEN
      RAISE EXCEPTION 'Coleta externa é só para produto sem gravação. Escolha coleta interna.'
        USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_volumes, 0) < 1 THEN
      RAISE EXCEPTION 'Informe quantos volumes o fornecedor vai entregar.' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_peso_kg, 0) <= 0 THEN
      RAISE EXCEPTION 'Informe o peso total em kg.' USING ERRCODE = '22023';
    END IF;

    SELECT COALESCE(sum(g.valor) FILTER (WHERE g.status = 'pago'), 0),
           COALESCE(sum(g.percentual) FILTER (WHERE g.gatilho = 'entrada'), 0)
      INTO v_pago, v_entrada
      FROM public.pagamentos g
     WHERE g.pedido_id = v_ped.id AND g.status <> 'cancelado';

    IF (p_tipo_compra = 'importadora' OR v_entrada >= 99.99)
       AND (COALESCE(v_ped.valor_total, 0) <= 0 OR v_pago < v_ped.valor_total - 0.01) THEN
      RAISE EXCEPTION 'Importadora só libera a coleta depois do pagamento integral confirmado pelo Financeiro.'
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.pedidos
       SET coleta_autorizada_em = now(), coleta_autorizada_por = v_uid, coleta_tipo = p_tipo_coleta
     WHERE id = v_ped.id;

    SELECT s.champions_pedido_id::text INTO v_champions
      FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;

    v_evento := public.eventos_publicar(
      c_tipo,
      'supply',
      jsonb_strip_nulls(jsonb_build_object(
        'autorizada_em', now(),
        'tipo_coleta', p_tipo_coleta,
        'volumes', p_volumes,
        'peso_kg', p_peso_kg,
        'disponivel_a_partir_de', p_disponivel_a_partir_de
      )),
      jsonb_strip_nulls(jsonb_build_object(
        'supply_pedido_compra_id', v_ped.id::text,
        'champions_pedido_id', v_champions,
        'singu_fornecedor_id', v_singu
      )),
      c_tipo || ':' || v_ped.id::text
    );
    IF v_evento IS NULL THEN
      RAISE EXCEPTION 'Nenhum sistema está ligado para receber a liberação da coleta. Nada foi gravado.';
    END IF;
  ELSE
    SELECT o.evento_id INTO v_evento
      FROM public.outbox o
     WHERE o.tipo = c_tipo AND o.chave_unica = c_tipo || ':' || v_ped.id::text;
    INSERT INTO public.outbox_entregas (evento_id, destino)
    SELECT v_evento, d.nome
      FROM public.evento_destinos d
     WHERE v_evento IS NOT NULL AND d.ativo AND (c_tipo = ANY (d.tipos) OR '*' = ANY (d.tipos))
    ON CONFLICT (evento_id, destino) DO NOTHING;
  END IF;

  SELECT COALESCE(array_agg(e.destino ORDER BY e.destino), '{}') INTO v_destinos
    FROM public.outbox_entregas e WHERE e.evento_id = v_evento;

  RETURN jsonb_build_object('evento_id', v_evento, 'ja_autorizada', v_ja, 'destinos', to_jsonb(v_destinos));
END;
$fn$;

REVOKE ALL ON FUNCTION public.autorizar_coleta_pedido(uuid, text, text, integer, numeric, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.autorizar_coleta_pedido(uuid, text, text, integer, numeric, date) TO authenticated, service_role;

DO $prova$
BEGIN
  IF strpos(pg_get_functiondef('public.autorizar_coleta_pedido(uuid, text, text, integer, numeric, date)'::regprocedure),
            'só para produto sem gravação') = 0 THEN
    RAISE EXCEPTION 'trava da coleta externa ausente';
  END IF;
  IF has_function_privilege('anon', 'public.autorizar_coleta_pedido(uuid, text, text, integer, numeric, date)', 'EXECUTE') THEN
    RAISE EXCEPTION 'autorizar_coleta_pedido aberta para anon';
  END IF;
END $prova$;
