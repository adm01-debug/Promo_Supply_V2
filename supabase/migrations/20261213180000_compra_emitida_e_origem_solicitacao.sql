-- ============================================================================
-- Corrente compra → recebimento → triagem (PR 2 do PLANO-CORRENTE-COMPRA-TRIAGEM)
-- O Supply guarda de onde veio a demanda e publica `compra.emitida` v1.
--
-- Causa:
--   * `solicitacoes.external_ref` guarda o id da O.S. do Design OU o id do item
--     do pedido do Champions, sem coluna que diga qual. O id do PEDIDO do
--     Champions nem chegava ao Supply. Sem ele o contrato `compra.emitida` v1
--     (ids.champions_pedido_id obrigatorio) e o `triagem.ok` do Estoki nao tem
--     como casar com a parcela do Finance.
--   * Nao existia o evento `compra.emitida`: o Estoki nao fica sabendo da OC.
--
-- O que muda:
--   1. `solicitacoes` ganha `origem_sistema` (promo_design | promo_champions),
--      `champions_pedido_id` e `champions_item_id`. Quem preenche e' a edge
--      `receive-os-sync` (mapping.ts). Linhas antigas ficam com null.
--   2. Gatilho AFTER UPDATE OF status em `pedidos`: quando a OC sai de
--      pendente/aprovado para `enviado` (enviada ao fornecedor) ou direto para
--      `em_transito` (validate_pedido_status_transition permite aprovado →
--      em_transito, pulando enviado), enfileira `compra.emitida` v1.
--   3. Entrega pela fila que o Supply JA despacha: `integration_outbox`, target
--      `estoki`, worker `process-outbox` (cron outbox-worker-1min), assinado no
--      formato do kit com o segredo `PROMO_EVENTOS_ESTOKI` (process-outbox/
--      destino.ts). Mesmo caminho do `pagamento.solicitado` (20261207010000).
--      NAO usa `eventos_publicar`/`evento_destinos`: no Supply ninguem despacha
--      a `outbox` do kit (nao ha edge que chame eventos_reservar_lote nem cron
--      para isso; em 13/12/2026 `evento_destinos` e `outbox` estao vazias em
--      producao). Publicar la seria evento parado para sempre.
--   4. Chave de negocio `compra.emitida:<pedido_id>` em
--      payload.idempotency_key, travada pelo indice unico
--      uq_integration_outbox_idempotency_key: emitir de novo nao duplica.
--   5. OC que nao fecha o contrato v1 (sem pedido do Champions, fornecedor sem
--      singu_company_id, sem previsao...) NAO vai para a fila, onde seria
--      recusada pelo Estoki e morreria em 5 tentativas: fica em
--      `evento_publicacao_falha` com o motivo (`contrato_incompleto:<campos>`).
--      O status da OC nunca e' bloqueado por este gatilho.
--
-- Contrato v1 (promo-tarefas contratos/eventos/compra.emitida/v1.json):
--   ids   = supply_pedido_compra_id, champions_pedido_id, singu_fornecedor_id
--           (obrigatorios) + champions_item_id (opcional). additionalProperties
--           false: so cabe UM pedido do Champions por evento.
--   dados = numero, valor_total, previsao_chegada (obrigatorios), moeda,
--           itens[] com champions_item_id e quantidade (obrigatorios por item);
--           o item aceita campos extras, entao cada item leva tambem o
--           champions_pedido_id da sua origem (regra N2 do dono, 13/12/2026).
--   Hoje a OC tem UMA origem (pedidos.solicitacao_id), entao o id do envelope
--   e o de cada item sao o mesmo. OC com itens de varios pedidos do Champions
--   precisa do contrato v2 (descrito na PR).
--
-- Idempotente (ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF
-- EXISTS). Reversao: DROP TRIGGER a2_publica_compra_emitida ON pedidos;
-- DROP FUNCTION publicar_compra_emitida(); as colunas novas podem ficar.
-- ============================================================================

-- 1. Origem da solicitacao ---------------------------------------------------
ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS origem_sistema text,
  ADD COLUMN IF NOT EXISTS champions_pedido_id uuid,
  ADD COLUMN IF NOT EXISTS champions_item_id uuid;

DO $col$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_origem_sistema_check') THEN
    ALTER TABLE public.solicitacoes ADD CONSTRAINT solicitacoes_origem_sistema_check
      CHECK (origem_sistema IS NULL OR origem_sistema IN ('promo_design', 'promo_champions'));
  END IF;
END $col$;

COMMENT ON COLUMN public.solicitacoes.origem_sistema IS
  'De onde veio a demanda (receive-os-sync): promo_design (O.S. fechada) | promo_champions (pedido aprovado). Null = solicitacao manual ou anterior a 13/12/2026.';
COMMENT ON COLUMN public.solicitacoes.champions_pedido_id IS
  'Champions orders.id. Viaja ate compra.emitida (ids.champions_pedido_id) e triagem.ok.';
COMMENT ON COLUMN public.solicitacoes.champions_item_id IS
  'Champions order_items.id (o mesmo valor do external_ref quando a origem e o Champions).';

-- 2. Publicacao de compra.emitida -------------------------------------------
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
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade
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

DROP TRIGGER IF EXISTS a2_publica_compra_emitida ON public.pedidos;
CREATE TRIGGER a2_publica_compra_emitida
  AFTER UPDATE OF status ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.publicar_compra_emitida();

-- 3. Prova -------------------------------------------------------------------
DO $prova$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'solicitacoes'
         AND column_name IN ('origem_sistema', 'champions_pedido_id', 'champions_item_id')) <> 3 THEN
    RAISE EXCEPTION 'compra.emitida: colunas de origem ausentes em solicitacoes';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_origem_sistema_check') THEN
    RAISE EXCEPTION 'compra.emitida: trava solicitacoes_origem_sistema_check ausente';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgrelid = 'public.pedidos'::regclass
                    AND tgname = 'a2_publica_compra_emitida' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'compra.emitida: gatilho a2_publica_compra_emitida ausente';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'publicar_compra_emitida'
                AND (NOT p.prosecdef OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))) THEN
    RAISE EXCEPTION 'compra.emitida: funcao SECURITY DEFINER sem search_path';
  END IF;
  IF has_function_privilege('authenticated', 'public.publicar_compra_emitida()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.publicar_compra_emitida()', 'EXECUTE') THEN
    RAISE EXCEPTION 'compra.emitida: funcao do gatilho executavel por cliente';
  END IF;
  IF to_regclass('public.uq_integration_outbox_idempotency_key') IS NULL
     OR to_regclass('public.evento_publicacao_falha') IS NULL THEN
    RAISE EXCEPTION 'compra.emitida: depende de uq_integration_outbox_idempotency_key e evento_publicacao_falha';
  END IF;
  RAISE NOTICE 'compra.emitida: origem em solicitacoes e gatilho em pedidos aplicados.';
END $prova$;
