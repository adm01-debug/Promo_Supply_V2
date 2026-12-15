CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_tipo  constant text := 'compra.emitida';
  v_chave text := 'compra.emitida:' || NEW.id::text;
  v_sol   record;
  v_cot   record;
  v_singu text;
  v_itens jsonb;
  v_faltam text[] := '{}';
BEGIN
  IF NEW.status NOT IN ('enviado', 'em_transito')
     OR OLD.status NOT IN ('pendente', 'aprovado') THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  -- A trava passa a ser a chave de negocio na outbox do kit, e olha TAMBEM a
  -- `integration_outbox` legada: durante a transicao (cron `outbox-worker-1min`
  -- ainda ativo) a OC publicada pelo caminho velho nao pode ser publicada de
  -- novo, senao o Estoki recebe o mesmo fato 2x.
  IF EXISTS (SELECT 1 FROM public.outbox o
              WHERE o.tipo = c_tipo AND o.chave_unica = v_chave)
     OR EXISTS (SELECT 1 FROM public.integration_outbox io
                 WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           NULLIF(btrim(s.produto_sku), '') AS produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_singu IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    -- O preco saiu do contrato v2: `valor_total` NAO entra em `v_faltam` porque
    -- nao vai mais no evento, e travar a publicacao por ele bloquearia a OC sem
    -- ganho para o Estoki (a cobranca usa `pedidos.valor_total`, nao o evento).
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2).
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'sku', v_sol.produto_sku,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'sku', v_sol.produto_sku,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade)
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', 'contrato_incompleto:' || array_to_string(v_faltam, ','));
      RAISE WARNING 'compra.emitida nao publicada para a OC %: falta %', NEW.numero, array_to_string(v_faltam, ',');
      RETURN NEW;
    END IF;

    -- A outbox do kit substitui `integration_outbox`: a rota sai de
    -- `evento_destinos`, o envelope e' o mesmo (tipo/versao/origem/ids/dados) e
    -- a idempotencia passa a ser (tipo, chave_unica) na propria outbox.
    PERFORM public.eventos_publicar(
      p_tipo        => c_tipo,
      p_origem      => 'supply',
      p_chave_unica => v_chave,
      p_ids         => jsonb_build_object(
          'supply_pedido_compra_id', NEW.id::text,
          'champions_pedido_id', v_sol.champions_pedido_id::text,
          'champions_item_id', v_sol.champions_item_id::text,
          'singu_fornecedor_id', v_singu
        ),
      -- Contrato v2 (coordenacao 15/12): o envelope vai com `versao = 2` e SEM
      -- preco -- valor da OC e valor unitario nao vao ao Estoki. `versao` nao e'
      -- parametro de `eventos_publicar` (assinatura de 5 argumentos travada pela
      -- baseline de SECDEF), entao o envelope e' marcado logo depois do insert,
      -- na mesma transacao.
      p_dados       => jsonb_strip_nulls(jsonb_build_object(
          'numero', NEW.numero,
          -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
          'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
          'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
          'itens', v_itens
        ))
    );

    UPDATE public.outbox o
       SET versao = 2
     WHERE o.tipo = c_tipo AND o.chave_unica = v_chave AND o.versao <> 2;
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES (c_tipo, v_chave, 'supply', left('erro:' || SQLSTATE || ':' || SQLERRM, 500));
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
  END;

  RETURN NEW;
END;
$function$
