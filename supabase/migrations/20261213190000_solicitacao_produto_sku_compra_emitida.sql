-- ============================================================================
-- SKU do Promo Gifts na solicitacao e em `compra.emitida` (dados.itens[].sku).
-- Empilhada sobre 20261213180000_compra_emitida_e_origem_solicitacao.sql.
--
-- Causa:
--   * O Estoki so cria o lote previsto de `compra.emitida` com o produto
--     (`lotes.produto_id` NOT NULL), que ele acha por `produtos.sku` a partir de
--     `sku` | `produto_sku` | `codigo` | `produto_codigo` do item. O
--     `compra.emitida` do Supply nao levava codigo nenhum: todo evento ficava em
--     `evento_inbox_erros` com "sem SKU do produto".
--   * O SKU ja chega ao Supply: `receive-os-sync` le `payload.produto_sku`
--     (mapping.ts), mas so escrevia no texto da descricao. Nao havia coluna, e a
--     OC nao tinha de onde tirar o SKU.
--   * `produtos.codigo` (espelho do Gifts) guarda o SKU do PRODUTO; o item do
--     pedido pode ser uma VARIANTE (cor), que e o que o Estoki cadastra. Por isso
--     o SKU que vale e o que veio do pedido, nao o do cadastro local.
--
-- Regra do ecossistema: o catalogo (SKU e variante) e do Promo_Gifts_V4; o
-- Supply guarda o SKU do Gifts como veio.
--
-- O que muda:
--   1. `solicitacoes.produto_sku` (texto, null = nao veio). Quem preenche e a
--      edge `receive-os-sync` (mapping.ts), a partir de `payload.produto_sku`.
--   2. `publicar_compra_emitida` poe `sku` em cada item de `dados.itens` (campo
--      opcional no contrato v2 e aceito como campo extra do item no v1). SKU
--      ausente nao bloqueia a OC nem o evento: o item sai sem `sku`
--      (jsonb_strip_nulls), como antes. Unica mudanca na funcao: o SELECT da
--      solicitacao le `produto_sku` e os dois montadores de item levam `sku`.
--
-- Idempotente (ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE). Reversao: aplicar
-- de novo a funcao de 20261213180000; a coluna pode ficar.
-- ============================================================================

-- 1. SKU na solicitacao -------------------------------------------------------
ALTER TABLE public.solicitacoes ADD COLUMN IF NOT EXISTS produto_sku text;

COMMENT ON COLUMN public.solicitacoes.produto_sku IS
  'SKU do Promo Gifts V4 (produto ou variante) vindo do pedido (payload.produto_sku do receive-os-sync). Sai em compra.emitida como dados.itens[].sku. Null = nao veio.';

-- 2. compra.emitida com sku por item -----------------------------------------
CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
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
  IF EXISTS (SELECT 1 FROM public.integration_outbox o
              WHERE o.payload ->> 'idempotency_key' = v_chave) THEN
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
    IF NEW.valor_total IS NULL THEN v_faltam := v_faltam || 'valor_total'::text; END IF;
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
               'unidade', i.unidade,
               'valor_unitario', i.valor_unitario
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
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
            'sku', v_sol.produto_sku,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade),
            'valor_unitario', v_cot.valor_unitario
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
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES (c_tipo, v_chave, 'supply', left('erro:' || SQLSTATE || ':' || SQLERRM, 500));
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
  END;

  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.publicar_compra_emitida() FROM PUBLIC, anon, authenticated;

-- 3. Prova -------------------------------------------------------------------
DO $prova$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'solicitacoes'
                    AND column_name = 'produto_sku') THEN
    RAISE EXCEPTION 'compra.emitida sku: coluna solicitacoes.produto_sku ausente';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'publicar_compra_emitida'
                    AND p.prosrc LIKE '%''sku'', v_sol.produto_sku%'
                    AND p.prosecdef
                    AND EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%')) THEN
    RAISE EXCEPTION 'compra.emitida sku: publicar_compra_emitida sem sku, sem SECURITY DEFINER ou sem search_path';
  END IF;
  IF has_function_privilege('authenticated', 'public.publicar_compra_emitida()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.publicar_compra_emitida()', 'EXECUTE') THEN
    RAISE EXCEPTION 'compra.emitida sku: funcao do gatilho executavel por cliente';
  END IF;
  RAISE NOTICE 'compra.emitida sku: solicitacoes.produto_sku e sku por item aplicados.';
END $prova$;
