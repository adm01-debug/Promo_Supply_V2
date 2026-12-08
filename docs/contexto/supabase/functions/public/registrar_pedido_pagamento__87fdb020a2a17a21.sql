CREATE OR REPLACE FUNCTION public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
