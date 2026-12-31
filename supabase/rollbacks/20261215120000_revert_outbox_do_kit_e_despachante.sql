-- Rollback de 20261215120000_outbox_do_kit_e_despachante.sql
--
-- Volta os tres emissores para `integration_outbox` (definicoes de
-- 20261213190000 e 20261207010000, byte a byte), desagenda o cron e remove a RPC
-- de autorizacao. NAO apaga o segredo do Vault nem a edge.
--
-- Fica de pe de proposito: as linhas de `evento_destinos` criadas aqui (rotas
-- `estoki` e `finance`) e o que ja tiver sido publicado em `outbox`. Apagar a
-- outbox no rollback perderia evento nao entregue; as rotas sao configuracao
-- inerte se o cron sai. Se as duas linhas precisarem sumir, e' DELETE manual
-- depois de conferir `select status, count(*) from public.outbox_entregas`.
--
-- Ordem: funcoes primeiro (elas leem `outbox`), cron depois. Rodar so com o dono.

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1min';

DROP FUNCTION IF EXISTS public.eventos_despachante_autorizado(text);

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

CREATE OR REPLACE FUNCTION public.registrar_pedido_pagamento(
  p_pedido_id uuid,
  p_parcelas jsonb,
  p_prioridade text,
  p_cost_center_id uuid,
  p_banco_pagador text,
  p_forma_pagamento text,
  p_solicitante uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_ped public.pedidos%ROWTYPE;
  v_forn record;
  v_emp record;
  v_cc jsonb;  -- NULL quando a OC nao informa centro de custo
  v_chave text;
  v_existente jsonb;
  v_n integer;
  v_item jsonb;
  v_pct numeric;
  v_soma numeric := 0;
  v_entrada numeric := 0;
  v_tem_triagem boolean := false;
  v_gatilho text;
  v_venc date;
  v_k integer := 0;
  v_valor numeric;
  v_acum numeric := 0;
  v_pag_id uuid;
  v_numero text;
  v_parcelas_evento jsonb := '[]'::jsonb;
  v_evento_id uuid := gen_random_uuid();
  v_banco text := NULLIF(btrim(p_banco_pagador), '');
BEGIN
  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido de compra % não encontrado.', p_pedido_id USING ERRCODE = 'P0002';
  END IF;

  -- Idempotente por OC: pedir de novo devolve o que ja foi pedido.
  v_chave := 'pagamento.solicitado:' || v_ped.id::text;
  SELECT o.payload INTO v_existente
    FROM public.integration_outbox o
   WHERE o.payload ->> 'idempotency_key' = v_chave
   LIMIT 1;
  IF v_existente IS NOT NULL THEN
    RETURN jsonb_build_object(
      'evento_id', v_existente ->> 'evento_id',
      'ja_solicitado', true,
      'parcelas', v_existente #> '{dados,parcelas}'
    );
  END IF;

  IF v_ped.status = 'cancelado' THEN
    RAISE EXCEPTION 'Pedido % está cancelado: não gera pedido de pagamento.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ped.valor_total, 0) <= 0 THEN
    RAISE EXCEPTION 'Pedido % sem valor total: não há o que pagar.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamentos p
              WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % já tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro.', v_ped.numero
      USING ERRCODE = '23505';
  END IF;

  IF COALESCE(p_prioridade, '') NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'Prioridade deve ser urgente ou diaria.' USING ERRCODE = '22023';
  END IF;
  IF p_forma_pagamento IS NOT NULL
     AND p_forma_pagamento NOT IN ('boleto', 'pix', 'transferencia', 'cartao', 'cheque') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida: %.', p_forma_pagamento USING ERRCODE = '22023';
  END IF;

  IF p_parcelas IS NULL OR jsonb_typeof(p_parcelas) <> 'array' THEN
    RAISE EXCEPTION 'Informe as parcelas.' USING ERRCODE = '22023';
  END IF;
  v_n := jsonb_array_length(p_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'O pedido de pagamento precisa de 1 a 12 parcelas (recebidas: %).', v_n USING ERRCODE = '22023';
  END IF;

  -- Validacao das parcelas antes de gravar qualquer coisa.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    IF v_pct IS NULL OR v_pct <= 0 OR v_pct > 100 THEN
      RAISE EXCEPTION 'Percentual de parcela inválido: %.', v_item ->> 'percentual' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(v_gatilho, '') NOT IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'Gatilho de parcela inválido: %.', COALESCE(v_gatilho, '(vazio)') USING ERRCODE = '22023';
    END IF;
    v_soma := v_soma + v_pct;
    IF v_gatilho = 'entrada' THEN v_entrada := v_entrada + v_pct; END IF;
    IF v_gatilho = 'triagem_aprovada' THEN v_tem_triagem := true; END IF;
  END LOOP;

  IF abs(v_soma - 100) > 0.01 THEN
    RAISE EXCEPTION 'As parcelas somam % por cento; precisam somar 100 por cento.', v_soma USING ERRCODE = '22023';
  END IF;
  -- RN-21/A3: fabricado paga ate 50% de sinal; o saldo so depois da triagem.
  IF v_tem_triagem AND v_entrada > 50 THEN
    RAISE EXCEPTION 'Fabricado: o sinal vai até 50%%; o saldo só após a triagem aprovada (DD-48).' USING ERRCODE = '22023';
  END IF;

  SELECT f.id, f.razao_social, f.cnpj INTO v_forn
    FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor do pedido % não encontrado no cadastro.', v_ped.numero USING ERRCODE = 'P0002';
  END IF;

  SELECT t.id, t.razao_social, t.nome_fantasia, t.cnpj, t.empresa_codigo INTO v_emp
    FROM public.tenants t WHERE t.id = v_ped.tenant_id;

  IF p_cost_center_id IS NOT NULL THEN
    SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) INTO v_cc
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id AND c.tenant_id = v_ped.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Centro de custo não pertence à empresa do pedido.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Uma linha em pagamentos por parcela (status pendente = pedido ao Finance).
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_k := v_k + 1;
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    v_venc := NULLIF(v_item ->> 'vencimento', '')::date;
    IF v_k = v_n THEN
      v_valor := round(v_ped.valor_total - v_acum, 2);  -- a ultima leva o arredondamento
    ELSE
      v_valor := round(v_ped.valor_total * v_pct / 100, 2);
    END IF;
    v_acum := v_acum + v_valor;
    v_venc := COALESCE(v_venc, CASE WHEN v_gatilho = 'entrada' THEN CURRENT_DATE ELSE CURRENT_DATE + 30 END);

    v_numero := public.generate_sequential_number('PAG', 'pagamentos');
    INSERT INTO public.pagamentos (
      numero, pedido_id, fornecedor_id, valor, data_vencimento, status,
      organization_id, tenant_id, cost_center_id, forma_pagamento, created_by,
      parcela, gatilho, percentual, prioridade, banco_pagador, idempotency_key
    ) VALUES (
      v_numero, v_ped.id, v_ped.fornecedor_id, v_valor, v_venc, 'pendente',
      v_ped.organization_id, v_ped.tenant_id, p_cost_center_id, p_forma_pagamento, p_solicitante,
      v_k, v_gatilho, v_pct, p_prioridade, v_banco, v_ped.id::text || ':' || v_k::text
    )
    RETURNING id INTO v_pag_id;

    v_parcelas_evento := v_parcelas_evento || jsonb_build_object(
      'parcela', v_k,
      'idempotency_key', v_ped.id::text || ':' || v_k::text,
      'pagamento_id', v_pag_id,
      'numero', v_numero,
      'percentual', v_pct,
      'valor', v_valor,
      'gatilho', v_gatilho,
      'vencimento', v_venc
    );
  END LOOP;

  INSERT INTO public.integration_outbox (tenant_id, target, endpoint, payload, created_by)
  VALUES (
    v_ped.tenant_id,
    'finance',
    'env:FINANCE_INBOX_URL',
    jsonb_build_object(
      'evento_id', v_evento_id,
      'tipo', 'pagamento.solicitado',
      'versao', 1,
      'origem', 'supply',
      'ocorrido_em', now(),
      'ids', jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
      'idempotency_key', v_chave,
      'dados', jsonb_build_object(
        'compra', jsonb_build_object(
          'id', v_ped.id, 'numero', v_ped.numero,
          'valor_total', v_ped.valor_total,
          'moeda', COALESCE(v_ped.moeda, v_ped.currency)
        ),
        -- Favorecido por referencia ao cadastro: chave PIX/conta saem do
        -- cadastro validado do fornecedor, nunca deste evento (A10).
        'favorecido', jsonb_build_object(
          'tipo', 'fornecedor', 'fornecedor_id', v_forn.id,
          'cnpj', v_forn.cnpj, 'razao_social', v_forn.razao_social
        ),
        'empresa_pagadora', jsonb_build_object(
          'tenant_id', v_ped.tenant_id, 'cnpj', v_emp.cnpj,
          'razao_social', COALESCE(v_emp.razao_social, v_emp.nome_fantasia),
          'empresa_codigo', v_emp.empresa_codigo
        ),
        'banco_pagador', v_banco,
        'centro_custo', v_cc,
        'prioridade', p_prioridade,
        'forma_pagamento', p_forma_pagamento,
        -- Quem pede nao aprova: o Finance recusa aprovacao deste usuario.
        'solicitante_id', p_solicitante,
        'parcelas', v_parcelas_evento
      )
    ),
    p_solicitante
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auto_create_pagamento_on_delivery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue'
     AND NEW.fornecedor_id IS NOT NULL AND COALESCE(NEW.valor_total, 0) > 0
     AND NOT EXISTS (SELECT 1 FROM public.pagamentos WHERE pedido_id = NEW.id)
     AND NOT EXISTS (SELECT 1 FROM public.integration_outbox o
                      WHERE o.payload ->> 'idempotency_key' = 'pagamento.solicitado:' || NEW.id::text) THEN
    -- Liso sem pedido anterior: parcela unica liberada pelo recebimento.
    -- Solicitante NULL = sistema.
    PERFORM public.registrar_pedido_pagamento(
      NEW.id,
      '[{"percentual": 100, "gatilho": "recebimento_conferido"}]'::jsonb,
      'diaria', NULL, NULL, NULL, NULL
    );
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.publicar_compra_emitida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) TO service_role;

commit;
