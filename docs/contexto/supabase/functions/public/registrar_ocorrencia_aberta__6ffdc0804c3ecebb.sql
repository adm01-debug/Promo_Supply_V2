CREATE OR REPLACE FUNCTION public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_ocorrencia_id text;
  v_motivo text;
  v_quantidade numeric;
  v_ocorrencia_id_supply uuid;
  v_abertas integer := 0;
  v_parcela_liberada boolean := false;
  v_data_ocorrencia date;
  v_data_marco date;
  v_data_limite date;
  v_situacao_prazo text;
  v_antiga record;
  v_aviso text;
  v_estava_resolvida boolean := false;
  v_fica boolean := false;
  -- Por que a quantidade foi a zero; so estes motivos resolvem a ocorrencia sozinhos.
  v_zerada_por text := CASE p_dados ->> 'zerada_por' WHEN 'reposicao_aprovada' THEN 'Resolvida sozinha: o fornecedor repôs e o Estoque aprovou todas as peças.'
    WHEN 'chegada' THEN 'Resolvida sozinha: chegou o que faltava.' WHEN 'recontagem' THEN 'Resolvida sozinha: o Estoque recontou e não faltava nada.' END;
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* v_uuid THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid.'
      USING ERRCODE = 'P0002';
  END IF;

  v_ocorrencia_id := nullif(btrim(coalesce(p_dados ->> 'ocorrencia_id', '')), '');
  IF v_ocorrencia_id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id.'
      USING ERRCODE = '22023';
  END IF;

  v_motivo := nullif(btrim(coalesce(p_dados ->> 'motivo', '')), '');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb), now()
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.pedido_id = v_pedido_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = coalesce(v_ocorrencia_id, p_dados ->> 'ocorrencia_id');
    RETURN jsonb_build_object(
      'repetido', true,
      'pedido_id', v_pedido_id,
      'ocorrencia_id', v_ocorrencia_id_supply,
      'aberta', false
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.fornecedor_id INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_quantidade := nullif(btrim(coalesce(p_dados ->> 'quantidade_divergente', '')), '')::numeric;

  -- E076: prazo para reclamar (LTP 30 corridos da retirada; SPOT 7 uteis do
  -- recebimento). O marco vem em dados.data_marco quando o Estoki informar; sem
  -- ele, conta da propria data da ocorrencia. Sem prazo cadastrado no fornecedor,
  -- as duas colunas ficam nulas (R-22 ainda comunica a OCF).
  v_data_ocorrencia := (coalesce(p_ocorrido_em, now()) at time zone 'America/Sao_Paulo')::date;
  v_data_marco := case
                    when btrim(coalesce(p_dados ->> 'data_marco', '')) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
                      then substr(btrim(p_dados ->> 'data_marco'), 1, 10)::date
                    else v_data_ocorrencia
                  end;
  SELECT pr.data_limite, pr.situacao_prazo INTO v_data_limite, v_situacao_prazo
    FROM public.prazo_reclamacao(v_ped.fornecedor_id, v_data_marco, v_data_ocorrencia) pr;

  INSERT INTO public.pedido_ocorrencias (
    tenant_id, pedido_id, origem, ocorrencia_id, motivo, quantidade_divergente,
    champions_item_id, singu_fornecedor_id, champions_pedido_id, detalhes,
    aberta_em, evento_id, situacao_prazo, data_limite_reclamacao
  )
  VALUES (
    v_ped.tenant_id, v_ped.id, p_origem, v_ocorrencia_id, v_motivo, v_quantidade,
    nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'singu_fornecedor_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    coalesce(p_dados, '{}'::jsonb),
    coalesce(p_ocorrido_em, now()), p_evento_id, v_situacao_prazo, v_data_limite
  )
  ON CONFLICT ON CONSTRAINT pedido_ocorrencias_idempotente DO NOTHING
  RETURNING id INTO v_ocorrencia_id_supply;

  -- O Estoki manda a mesma ocorrencia de novo quando a quantidade muda: vale a mais recente.
  -- Zero = nao falta mais nada; nulo = ninguem sabe ainda. Se ja estava resolvida, qualquer mudanca
  -- reabre, inclusive zero: o Finance segura do mesmo jeito, e alguem tem de soltar.
  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id, o.pedido_id, o.desfecho, o.resolvida_em IS NOT NULL AS resolvida, coalesce(p_ocorrido_em, now()) > coalesce(o.atualizada_em, o.aberta_em)
             AND v_quantidade IS DISTINCT FROM o.quantidade_divergente AS mudou
      INTO v_antiga
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id AND o.origem = p_origem AND o.ocorrencia_id = v_ocorrencia_id FOR UPDATE;
    IF v_antiga.pedido_id IS DISTINCT FROM v_ped.id THEN
      RAISE EXCEPTION 'ocorrencia_de_outra_ordem: a ocorrencia % ja existe em outra ordem de compra.', v_ocorrencia_id USING ERRCODE = '22023';
    END IF;
    v_estava_resolvida := v_antiga.resolvida;
    -- Todas aprovadas em nova triagem depois de Compras decidir: nao ha o que decidir de novo. A decisao e o
    -- desconto ficam, e o aviso sai outra vez, mais novo que o do Estoki, para o Finance nao segurar.
    v_fica := v_antiga.mudou AND v_antiga.resolvida AND v_quantidade = 0 AND p_dados ->> 'zerada_por' = 'reposicao_aprovada' AND v_antiga.desfecho <> 'devolucao';
    IF v_fica THEN
      UPDATE public.pedido_ocorrencias o
         SET quantidade_divergente = 0, detalhes = coalesce(p_dados, o.detalhes), atualizada_em = coalesce(p_ocorrido_em, now()),
             historico = o.historico || public.ocorrencia_resolucao_atual(o),
             resolvida_em = greatest(public.ocorrencia_hora_da_resolucao(o), p_ocorrido_em + interval '1 millisecond')
       WHERE o.id = v_antiga.id;
      PERFORM public.ocorrencia_publicar_resolvida(v_antiga.id, EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.id = v_antiga.id AND o.desconto_combinado IS NOT NULL));
    ELSIF v_antiga.mudou THEN
      UPDATE public.pedido_ocorrencias o
         SET quantidade_divergente = v_quantidade, detalhes = coalesce(p_dados, o.detalhes), atualizada_em = coalesce(p_ocorrido_em, now()),
             historico = CASE WHEN v_antiga.resolvida THEN o.historico || public.ocorrencia_resolucao_atual(o) ELSE o.historico END,
             resolvida_em = NULL, resolvida_por = NULL, resolucao = NULL, desfecho = NULL, ja_reprovadas = NULL, resolucao_automatica = false
       WHERE o.id = v_antiga.id;
      PERFORM public.saldo_do_fabricado_atualizar(v_ped.id, false);
      v_aviso := CASE WHEN v_antiga.resolvida THEN 'ocorrencia_reaberta' WHEN v_quantidade = 0 AND v_zerada_por IS NULL THEN 'ocorrencia_sem_divergencia' WHEN v_quantidade IS NULL THEN 'ocorrencia_sem_quantidade' END;
    END IF;
    IF v_aviso IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.system_alerts a WHERE a.resolved_at IS NULL
         AND a.alert_type = v_aviso AND a.metadata ->> 'ocorrencia_id' = v_ocorrencia_id) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (v_ped.tenant_id, v_aviso, CASE v_aviso WHEN 'ocorrencia_sem_divergencia' THEN 'MEDIUM' ELSE 'HIGH' END,
              CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'O Estoque reabriu uma ocorrência já encerrada'
                           WHEN 'ocorrencia_sem_quantidade' THEN 'Ocorrência sem quantidade: o saldo inteiro ficou retido'
                           ELSE 'Ocorrência sem divergência: confira e encerre' END,
              'Ocorrência ' || v_ocorrencia_id || ': o Estoque agora informa '
                || CASE WHEN v_quantidade IS NULL THEN 'quantidade desconhecida' WHEN v_quantidade = 0 THEN 'que não falta mais nada' ELSE trim_scale(v_quantidade) || ' peças' END || '. '
                || CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'Ela tinha sido encerrada; o que ainda não foi pago ficou retido. Resolva de novo com o fornecedor.'
                                WHEN 'ocorrencia_sem_quantidade' THEN 'Peça a quantidade ao Estoque.' ELSE 'Encerre a ocorrência na ordem de compra.' END,
              'ocorrencia.aberta reenviada', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'ocorrencia_id', v_ocorrencia_id, 'quantidade', v_quantidade));
    END IF;
  END IF;
  -- Sem quantidade, o saldo inteiro fica retido (aqui e no Finance), e Compras precisa saber.
  IF v_ocorrencia_id_supply IS NOT NULL AND coalesce(v_quantidade, 0) = 0 AND v_zerada_por IS NULL THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'ocorrencia_sem_quantidade', 'HIGH', 'Ocorrência sem quantidade: o saldo inteiro ficou retido',
            'Ocorrência ' || v_ocorrencia_id || ': o Estoque ainda não disse quantas peças. O saldo do fornecedor fica retido até ela ser resolvida. Peça a quantidade ao Estoque.',
            'ocorrencia.aberta sem quantidade', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'ocorrencia_id', v_ocorrencia_id));
  END IF;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  -- O Estoki diz que nao falta mais nada e por que. Sem desconto combinado, ninguem precisa decidir.
  -- A que ja tinha sido resolvida por uma pessoa so reabre: a decisao dela nao e trocada sozinha.
  IF v_quantidade = 0 AND v_zerada_por IS NOT NULL AND NOT v_estava_resolvida THEN
    UPDATE public.pedido_ocorrencias o
       SET resolvida_em = greatest(public.ocorrencia_hora_da_resolucao(o), p_ocorrido_em + interval '1 millisecond'), desfecho = 'reposicao', resolucao = v_zerada_por, resolucao_automatica = true
     WHERE o.id = v_ocorrencia_id_supply AND o.resolvida_em IS NULL AND coalesce(o.desconto_combinado, o.valor_abatimento, 0) = 0
       AND coalesce(p_ocorrido_em, now()) >= coalesce(o.atualizada_em, o.aberta_em);
    IF FOUND THEN
      PERFORM public.saldo_do_fabricado_atualizar(v_ped.id, true);
      PERFORM public.ocorrencia_publicar_resolvida(v_ocorrencia_id_supply, false);
      UPDATE public.system_alerts a SET resolved_at = now()
       WHERE a.resolved_at IS NULL AND a.metadata ->> 'ocorrencia_id' = v_ocorrencia_id
         AND a.alert_type IN ('ocorrencia_reaberta', 'ocorrencia_sem_divergencia', 'ocorrencia_sem_quantidade');
    END IF;
  END IF;

  -- O aviso pode mudar o que vale de um desconto ja combinado, desta ocorrencia ou de outra.
  IF EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.pedido_id = v_ped.id AND o.desconto_combinado > 0) THEN
    PERFORM public.compra_recalcular(v_ped.id);
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_ped.id
     AND o.resolvida_em IS NULL;

  SELECT EXISTS (
    SELECT 1 FROM public.pagamentos pg
     WHERE pg.pedido_id = v_ped.id
       AND pg.gatilho = 'triagem_aprovada'
       AND pg.status NOT IN ('pendente', 'atrasado', 'cancelado')
  ) INTO v_parcela_liberada;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- E076 (R-22): comunicar a OCF ao fornecedor. A ponte so cria a tarefa quando
  -- a situacao_prazo nao e 'prazo_vencido' (ver regra na secao 7).
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'ocorrencia.aberta', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'ocorrencia_ref_id', v_ocorrencia_id_supply,
        'ocorrencia_id', v_ocorrencia_id,
        'situacao_prazo', v_situacao_prazo,
        'data_limite_reclamacao', v_data_limite,
        'ocorrido_em', coalesce(p_ocorrido_em, now())
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: ocorrencia.aberta % nao gerou tarefa: %', v_ocorrencia_id_supply, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'ocorrencia_id', v_ocorrencia_id_supply,
    'aberta', EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.id = v_ocorrencia_id_supply AND o.resolvida_em IS NULL),
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$function$
