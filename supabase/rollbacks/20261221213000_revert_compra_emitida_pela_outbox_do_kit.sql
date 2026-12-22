-- ============================================================================
-- Reversao de 20261221213000_compra_emitida_pela_outbox_do_kit.sql
-- Restaura a funcao de 20261215180000 (fila legada, so Estoki). NAO apaga
-- eventos nem destinos: `loggi` e `singu` so sao desativados, porque
-- `outbox_entregas` pode apontar para eles.
-- ============================================================================

UPDATE public.evento_destinos SET ativo = false WHERE nome IN ('loggi', 'singu');

CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  c_tipo    constant text := 'compra.emitida';
  c_emis    constant text[] := ARRAY['enviado', 'em_transito']::text[];
  v_chave   text := 'compra.emitida:' || NEW.id::text;
  v_sol     record;
  v_cot     record;
  v_singu   text;
  v_itens   jsonb;
  v_faltam  text[] := '{}';
  v_motivo  text;
BEGIN
  IF NOT (NEW.status = ANY (c_emis)) THEN
    RETURN NEW;
  END IF;
  -- Em UPDATE so publica na transicao de emissao; status que nao mudou nao e'
  -- emissao nova.
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  IF EXISTS (SELECT 1 FROM public.integration_outbox o
              WHERE o.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           s.produto_id, s.produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_singu IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    IF NEW.valor_total IS NULL THEN v_faltam := v_faltam || 'valor_total'::text; END IF;
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2)
      -- e o SKU do produto, unica chave que o Estoki usa para achar o item.
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade,
               'valor_unitario', i.valor_unitario,
               'sku', p.codigo
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
        LEFT JOIN public.produtos p ON p.id = i.produto_id
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade, c.valor_unitario INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade),
            'valor_unitario', v_cot.valor_unitario,
            'sku', COALESCE(NULLIF(btrim(v_sol.produto_sku), ''),
                            (SELECT p.codigo FROM public.produtos p WHERE p.id = v_sol.produto_id))
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
      -- Sem SKU o Estoki recusaria o lote inteiro: fica aqui como dado faltando.
      IF v_itens IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                              WHERE e.value ? 'sku') THEN
        v_faltam := v_faltam || 'itens.sku'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      v_motivo := 'contrato_incompleto:' || array_to_string(v_faltam, ',');
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', v_motivo);
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, source, metadata)
      VALUES (NEW.tenant_id, 'compra_emitida_nao_publicada', 'MEDIUM',
              'OC ' || COALESCE(NEW.numero, NEW.id::text) || ' sem compra.emitida',
              'A OC foi emitida e o evento nao saiu: ' || v_motivo ||
              '. O Estoki nao recebe lote previsto ate o dado ser completado.',
              'publicar_compra_emitida',
              jsonb_build_object('pedido_id', NEW.id, 'numero', NEW.numero,
                                 'solicitacao_id', NEW.solicitacao_id, 'motivo', v_motivo));
      RETURN NEW;
    END IF;

    INSERT INTO public.integration_outbox (tenant_id, target, endpoint, payload)
    VALUES (
      NEW.tenant_id,
      'estoki',
      'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
      jsonb_build_object(
        'evento_id', gen_random_uuid(),
        'tipo', c_tipo,
        'versao', 1,
        'origem', 'supply',
        'ocorrido_em', now(),
        'idempotency_key', v_chave,
        'ids', jsonb_build_object(
          'supply_pedido_compra_id', NEW.id::text,
          'champions_pedido_id', v_sol.champions_pedido_id::text,
          'champions_item_id', v_sol.champions_item_id::text,
          'singu_fornecedor_id', v_singu
        ),
        'dados', jsonb_strip_nulls(jsonb_build_object(
          'numero', NEW.numero,
          'valor_total', NEW.valor_total,
          -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
          'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
          'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
          'itens', v_itens
        ))
      )
    )
    ON CONFLICT ((payload ->> 'idempotency_key')) WHERE payload ? 'idempotency_key' DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    -- Erro de verdade (banco, extensao, dado corrompido): nao fingir sucesso. O
    -- motivo legivel so chega a quem chamou se a transacao sobreviver; por isso
    -- o RAISE carrega o texto do erro original.
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
    RAISE;
  END;

  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.publicar_compra_emitida() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF strpos(pg_get_functiondef('public.publicar_compra_emitida()'::regprocedure),
            'INSERT INTO public.integration_outbox') = 0 THEN
    RAISE EXCEPTION 'rollback: publicar_compra_emitida nao voltou para a fila legada';
  END IF;
END $$;
