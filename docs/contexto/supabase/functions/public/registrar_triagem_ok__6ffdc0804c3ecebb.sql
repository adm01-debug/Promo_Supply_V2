CREATE OR REPLACE FUNCTION public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_qtd_reprovada numeric;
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
  v_total_consistente boolean := false;
  v_motivo text;
  v_ocorrencias_abertas integer := 0;
  v_aprovada_somada numeric := 0;
  v_encerrada boolean := false;
  c_ja_aprovada text[] := ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial'];
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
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

  v_qtd_reprovada := coalesce(nullif(btrim(coalesce(p_dados ->> 'quantidade_reprovada', '')), '')::numeric, 0);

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

  SELECT count(*) INTO v_itens FROM public.pedido_itens i WHERE i.pedido_id = v_ped.id;
  -- Ordem encerrada por Compras: vale a quantidade com que ela fechou.
  SELECT coalesce(p.quantidade_final, public.quantidade_da_compra(p.id)), p.encerrada_em IS NOT NULL
    INTO v_total_pedido, v_encerrada
    FROM public.pedidos p WHERE p.id = v_ped.id;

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
  ELSIF v_itens > 1 AND NOT v_encerrada THEN
    v_conferencia := true;
  END IF;

  -- Soma das triagens (a original e as reposicoes, que trazem so as pecas novas) cobrindo o
  -- total da OC. Com mais de um item o aviso traz so um total, sem a quebra por item: nao da
  -- para dizer que esta completa, ate Compras encerrar a ordem.
  SELECT s.aprovada, NOT v_conferencia AND NOT s.repetida AND coalesce(s.aprovada >= v_total_pedido, false)
    INTO v_aprovada_somada, v_total_consistente
    FROM public.triagem_somada(v_ped.id) s;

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
           'quantidade_aprovada_somada', v_aprovada_somada,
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

  -- RN-34: ocorrencia de fornecedor aberta na OC segura a parcela mesmo com liberacao total em
  -- OC aprovada (o comprador encerra em fechar_ocorrencia_fornecedor).
  v_ocorrencias_abertas := public.ocorrencias_abertas_do_pedido(v_ped.id);

  -- Saldo do fabricado: a mesma conta do encerramento da ocorrencia (saldo_retido_por).
  v_parcelas := public.saldo_do_fabricado_atualizar(v_ped.id, true);

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_encerrada AND v_aprovada_somada > v_total_pedido THEN 'triagem_depois_de_encerrada'
    WHEN v_liberacao <> 'total' AND NOT v_total_consistente THEN 'triagem_parcial'
    WHEN v_status NOT IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN 'triagem_retenida'
    WHEN v_conferencia THEN 'triagem_conferir_quantidade'
    WHEN NOT v_total_consistente THEN 'triagem_total_inconsistente'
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
        CASE v_motivo WHEN 'triagem_retenida' THEN 'HIGH' WHEN 'triagem_total_inconsistente' THEN 'HIGH' ELSE 'MEDIUM' END,
        'Triagem do fabricado exige acao: OC ' || coalesce((SELECT p.numero FROM public.pedidos p WHERE p.id = v_ped.id), v_ped.id::text),
        CASE v_motivo
          WHEN 'triagem_parcial' THEN 'A triagem veio parcial: o saldo do fabricado segue retido (RN-34). Confira a repescagem com o fornecedor.'
          WHEN 'triagem_retenida' THEN 'A triagem chegou, mas a OC ainda nao esta aprovada: o saldo do fabricado segue retido ate a aprovacao.'
          WHEN 'triagem_depois_de_encerrada' THEN 'Chegaram pecas aprovadas depois de Compras encerrar a ordem: ' || v_aprovada_somada || ' aprovadas, ordem encerrada com ' || v_total_pedido || '. O valor nao muda sozinho: combine com o fornecedor.'
          WHEN 'triagem_total_inconsistente' THEN CASE public.saldo_retido_por(v_ped.id)
            WHEN 'triagem_repetida' THEN 'A soma das triagens de um lote passa do que chegou nele: alguma peca foi contada duas vezes. O saldo segue retido; confira com o Estoque.'
            ELSE 'Ha ' || v_aprovada_somada || ' pecas aprovadas de ' || coalesce(v_total_pedido::text, 'quantidade nao informada') || ': o saldo do fabricado segue retido.' END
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
          'quantidade_reprovada', v_qtd_reprovada,
          'total_pedido', v_total_pedido,
          'status_pedido', v_status
        )
      );
    END IF;
  ELSE
    -- Triagem total consistente em OC aprovada: fecha o que estava aberto por este caminho.
    UPDATE public.system_alerts a
       SET resolved_at = now()
     WHERE a.resolved_at IS NULL
       AND a.source = 'supply'
       AND a.alert_type IN ('triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade', 'triagem_total_inconsistente')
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
    'ocorrencias_abertas', v_ocorrencias_abertas,
    'alerta', v_motivo
  );
END;
$function$
