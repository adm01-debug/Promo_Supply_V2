-- ============================================================================
-- CORRIGIR de 15/12 (claude/coordenador) sobre o receptor do `triagem.ok`
-- (evento 22, RN-21 / DD-48). A 20261215100000 ja esta aplicada em producao, entao
-- a correcao vem por cima, sem editar o arquivo publicado.
--
-- O que muda (6 achados):
--   1. Nada e' presumido: `liberacao` e `quantidade_recebida` passam a ser
--      OBRIGATORIOS e validos. Ausencia = recusa explicitamente (`triagem_incompleta`,
--      22023). Antes `liberacao` ausente virava 'total' e a quantidade recebida
--      ausente virava a aprovada -- ou seja, um evento minimo liberava 50% do
--      dinheiro do fabricado.
--   2. Item divergente RECUSA (`triagem_de_outro_item`, 22023) em vez de RAISE
--      WARNING. A triagem era de outro item da OC: liberar o saldo com ela seria
--      pagar pelo material errado.
--   3. A triagem NAO mexe mais no status da OC nem em `data_entrega`. Evento
--      externo levava `pendente` a `entregue` sozinho e `entregue` dispara pedido
--      de 100% ao Finance quando nao ha parcelas (auto_create_pagamento_on_delivery).
--      Quem aprova OC e' o comprador/alcada, nao o fornecedor.
--   4. O saldo (`gatilho = 'triagem_aprovada'`) so e' liberado quando a OC ja estava
--      aprovada de fato: status em aprovado/enviado/em_transito/entregue/parcial e
--      `liberacao = 'total'`. OC pendente, cancelada ou com liberacao parcial segue
--      retida (RN-34).
--   5. O que fica retido ou exige conferencia deixa de ser invisivel: abre
--      `system_alerts` (`source = 'supply'`, `alert_type` = triagem_parcial /
--      triagem_retenida / triagem_conferir_quantidade) com o pedido em `metadata`,
--      que a tela de Compras ja mostra (`CriticalAlertsBar` / badge de alertas).
--      Triagem total posterior fecha os alertas abertos do pedido.
--   6. Nenhuma linha e' apagada por este arquivo (o rollback da 20261215100000
--      apagava `evento_inbox`; corrigido no arquivo de rollback dele).
--
-- O que NAO muda: assinatura, SECURITY DEFINER + `search_path = ''`, grants (so
-- service_role), idempotencia por `evento_id`, gravacao de `triagem_ok_em` /
-- `triagem_resumo`, quantidade recebida do item quando a OC tem um item so.
--
-- Idempotente: CREATE OR REPLACE + IF NOT EXISTS. Termina com bloco DO de prova.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.registrar_triagem_ok(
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
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_total_pedido numeric;
  v_itens integer;
  v_liberacao text;
  v_status text;
  v_status_antes text;
  v_parcelas integer := 0;
  v_item_triagem text;
  v_item_oc uuid;
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_conferencia boolean := false;
  v_motivo text;
  c_ja_aprovada text[] := ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial'];
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Campos obrigatorios: ausente nao vira padrao (achado 1).
  v_liberacao := nullif(btrim(coalesce(p_dados ->> 'liberacao', '')), '');
  IF v_liberacao IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `liberacao` (total|parcial); nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_liberacao NOT IN ('total', 'parcial') THEN
    RAISE EXCEPTION 'triagem_incompleta: `liberacao` = % nao e total nem parcial.', v_liberacao
      USING ERRCODE = '22023';
  END IF;

  v_qtd_aprovada := nullif(btrim(coalesce(p_dados ->> 'quantidade_aprovada', '')), '')::numeric;
  IF v_qtd_aprovada IS NULL OR v_qtd_aprovada <= 0 THEN
    RAISE EXCEPTION 'triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero.'
      USING ERRCODE = '22023';
  END IF;

  v_qtd_recebida := nullif(btrim(coalesce(p_dados ->> 'quantidade_recebida', '')), '')::numeric;
  IF v_qtd_recebida IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `quantidade_recebida`; nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_qtd_recebida < 0 THEN
    RAISE EXCEPTION 'triagem_incompleta: `quantidade_recebida` = % e negativo.', v_qtd_recebida
      USING ERRCODE = '22023';
  END IF;

  -- Idempotencia: o mesmo evento_id nao processa duas vezes.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'triagem.ok', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'parcelas_liberadas', 0
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.solicitacao_id, p.fornecedor_id, p.triagem_ok_em
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*), coalesce(sum(i.quantidade), 0)
    INTO v_itens, v_total_pedido
    FROM public.pedido_itens i
   WHERE i.pedido_id = v_ped.id;

  -- Achado 2: item divergente nao segue. A OC tem um item so (quando ha mais de um
  -- a comparacao por item nao se aplica) e o `champions_item_id` do evento e' outro
  -- uuid: o fato nao pertence a esta OC.
  v_item_triagem := nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), '');
  IF v_item_triagem IS NOT NULL AND v_ped.solicitacao_id IS NOT NULL THEN
    SELECT s.champions_item_id INTO v_item_oc FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
  END IF;
  IF v_item_oc IS NOT NULL AND v_item_triagem ~* v_uuid
     AND v_item_oc::text IS DISTINCT FROM lower(v_item_triagem)
     AND v_itens <= 1 THEN
    RAISE EXCEPTION 'triagem_de_outro_item: o item % do evento nao e o item % da OC %; nada foi registrado nem liberado.',
      v_item_triagem, v_item_oc, v_ped.id
      USING ERRCODE = '22023';
  END IF;

  -- Quantidade conferida por item: OC de um item confere direto; OC de varios itens
  -- fica com o conferente (o evento traz o total, nao a quebra por item) -- achado 5
  -- pede que isso apareca na tela, nao so no log.
  IF v_itens = 1 THEN
    UPDATE public.pedido_itens
       SET quantidade_recebida = greatest(coalesce(quantidade_recebida, 0), v_qtd_recebida::integer)
     WHERE pedido_id = v_ped.id;
  ELSIF v_itens > 1 THEN
    v_conferencia := true;
  END IF;

  -- Achado 3: nenhuma transicao de status. A OC so aparece como recebida quando o
  -- conferente/Compras marca; `data_entrega` tambem fica intocada.
  v_status := v_ped.status;
  v_status_antes := v_status;

  UPDATE public.pedidos
     SET triagem_ok_em = coalesce(triagem_ok_em, p_ocorrido_em),
         triagem_resumo = jsonb_strip_nulls(jsonb_build_object(
           'resultado', p_dados ->> 'resultado',
           'liberacao', v_liberacao,
           'quantidade_aprovada', v_qtd_aprovada,
           'quantidade_recebida', v_qtd_recebida,
           'quantidade_reprovada', p_dados ->> 'quantidade_reprovada',
           'quantidade_liberada', p_dados ->> 'quantidade_liberada',
           'lote', p_dados ->> 'lote',
           'estoki_triagem_id', p_dados ->> 'estoki_triagem_id',
           'estoki_lote_id', p_dados ->> 'estoki_lote_id',
           'repescagem', p_dados ->> 'repescagem',
           'aprovado_em', p_dados ->> 'aprovado_em',
           'recebido_em', p_ocorrido_em,
           'evento_id', p_evento_id
         ))
   WHERE id = v_ped.id;

  -- Achado 4: saldo do fabricado so com liberacao TOTAL e OC ja aprovada.
  IF v_liberacao = 'total' AND v_status = ANY (c_ja_aprovada) THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_ped.id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_liberacao <> 'total' THEN 'triagem_parcial'
    WHEN v_status NOT IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN 'triagem_retenida'
    WHEN v_conferencia THEN 'triagem_conferir_quantidade'
    ELSE NULL
  END;

  IF v_motivo IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.resolved_at IS NULL
         AND a.source = 'supply'
         AND a.alert_type = v_motivo
         AND a.metadata ->> 'pedido_id' = v_ped.id::text
    ) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (
        v_ped.tenant_id,
        v_motivo,
        CASE v_motivo WHEN 'triagem_retenida' THEN 'HIGH' ELSE 'MEDIUM' END,
        'Triagem do fabricado exige acao: OC ' || coalesce((SELECT p.numero FROM public.pedidos p WHERE p.id = v_ped.id), v_ped.id::text),
        CASE v_motivo
          WHEN 'triagem_parcial' THEN 'A triagem veio parcial: o saldo do fabricado segue retido (RN-34). Confira a repescagem com o fornecedor.'
          WHEN 'triagem_retenida' THEN 'A triagem chegou, mas a OC ainda nao esta aprovada: o saldo do fabricado segue retido ate a aprovacao.'
          ELSE 'A OC tem mais de um item e a triagem traz uma quantidade so: informe a quantidade recebida por item no Recebimento.'
        END,
        'triagem.ok recebida em ' || coalesce(p_ocorrido_em::text, now()::text) || ' (liberacao ' || v_liberacao || ').',
        'supply',
        jsonb_build_object(
          'pedido_id', v_ped.id,
          'evento_id', p_evento_id,
          'liberacao', v_liberacao,
          'quantidade_aprovada', v_qtd_aprovada,
          'quantidade_recebida', v_qtd_recebida,
          'status_pedido', v_status
        )
      );
    END IF;
  ELSE
    -- Triagem total em OC aprovada: fecha o que estava aberto por este caminho.
    UPDATE public.system_alerts a
       SET resolved_at = now()
     WHERE a.resolved_at IS NULL
       AND a.source = 'supply'
       AND a.alert_type IN ('triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade')
       AND a.metadata ->> 'pedido_id' = v_ped.id::text;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'status', v_status,
    'status_antes', v_status_antes,
    'liberacao', v_liberacao,
    'quantidade_aprovada', v_qtd_aprovada,
    'quantidade_recebida', v_qtd_recebida,
    'parcelas_liberadas', v_parcelas,
    'alerta', v_motivo
  );
END;
$fn$;

COMMENT ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) IS
  'Recebe triagem.ok do Estoki (RN-21/DD-48): exige liberacao e quantidade_recebida explicitas, recusa item divergente (triagem_de_outro_item), registra a triagem na OC e libera a parcela triagem_aprovada apenas com liberacao total em OC ja aprovada. Nunca muda status da OC. O que fica retido abre alerta em system_alerts. Idempotente por evento_id.';

REVOKE ALL ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) TO service_role;

-- Prova de resultado: nada foi presumido no texto publicado.
DO $prova$
DECLARE
  v_def text := pg_get_functiondef('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)'::regprocedure);
BEGIN
  IF position('triagem_incompleta' in v_def) = 0 THEN
    RAISE EXCEPTION 'triagem.ok: a RPC nao exige liberacao/quantidade_recebida explicitas';
  END IF;
  IF position('triagem_de_outro_item' in v_def) = 0 THEN
    RAISE EXCEPTION 'triagem.ok: a RPC nao recusa item divergente';
  END IF;
  IF position('v_alvo' in v_def) > 0 OR position('data_entrega =' in v_def) > 0 THEN
    RAISE EXCEPTION 'triagem.ok: a RPC ainda mexe no status/data_entrega da OC';
  END IF;
  IF has_function_privilege('anon', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'triagem.ok: RPC executavel por cliente';
  END IF;
END $prova$;