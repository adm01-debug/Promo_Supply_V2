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
  v_evento_id uuid;  -- vem de eventos_publicar (null quando nao ha destino ativo)
  v_banco text := NULLIF(btrim(p_banco_pagador), '');
BEGIN
  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido de compra % não encontrado.', p_pedido_id USING ERRCODE = 'P0002';
  END IF;

  -- Idempotente por OC: pedir de novo devolve o que ja foi pedido.
  -- A trava passa a ser a chave de negocio na outbox do kit.
  v_chave := 'pagamento.solicitado:' || v_ped.id::text;
  SELECT jsonb_build_object('evento_id', o.evento_id, 'dados', o.dados)
    INTO v_existente
    FROM public.outbox o
   WHERE o.tipo = 'pagamento.solicitado' AND o.chave_unica = v_chave
   LIMIT 1;
  IF v_existente IS NOT NULL THEN
    RETURN jsonb_build_object(
      'evento_id', v_existente ->> 'evento_id',
      'ja_solicitado', true,
      'parcelas', v_existente #> '{dados,parcelas}'
    );
  END IF;

  -- Transicao: ate o merge quem publicava era a `integration_outbox` legada.
  -- Sem olhar para ela, a OC ja pedida pelo caminho antigo seria pedida de novo
  -- (e as parcelas duplicariam no Financeiro). As parcelas voltam do lugar
  -- definitivo, `pagamentos`.
  IF EXISTS (SELECT 1 FROM public.integration_outbox io
              WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'parcela', p.parcela,
             'idempotency_key', p.idempotency_key,
             'pagamento_id', p.id,
             'numero', p.numero,
             'percentual', p.percentual,
             'valor', p.valor,
             'gatilho', p.gatilho,
             'vencimento', p.data_vencimento
           ) ORDER BY p.parcela), '[]'::jsonb)
      INTO v_parcelas_evento
      FROM public.pagamentos p
     WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado';
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', true,
                              'parcelas', v_parcelas_evento);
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

  -- Sem destino ativo que assine `pagamento.solicitado` nao ha caminho ate o
  -- Finance. A checagem vem ANTES de gravar qualquer parcela: `eventos_publicar`
  -- devolveria null com as parcelas ja gravadas, a tela diria 'Pagamento pedido
  -- ao Financeiro' e pedir de novo cairia na trava -- falso sucesso.
  --   * pedido manual (p_solicitante nao nulo): erro visivel, nada gravado;
  --   * gatilho de entrega (solicitante nulo): a OC continua mudando de status
  --     (entrega nao pode falhar por causa da rota do Finance); fica o rastro em
  --     `evento_publicacao_falha` e nenhuma parcela e' criada.
  IF NOT EXISTS (SELECT 1 FROM public.evento_destinos d
                  WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)) THEN
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES ('pagamento.solicitado', v_chave, 'supply', 'sem_destino');
    IF p_solicitante IS NOT NULL THEN
      RAISE EXCEPTION 'Nenhum destino ativo recebe pagamento.solicitado: o pedido de pagamento do pedido % não foi registrado (nenhuma parcela gravada). Avise o TI.', v_ped.numero
        USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', false, 'parcelas', '[]'::jsonb);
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

  -- Mesma publicacao, agora pela outbox do kit: a rota do Finance deixa de
  -- ser `env:FINANCE_INBOX_URL` hardcoded e vira a linha `finance` de
  -- `evento_destinos`. `eventos_publicar` devolve null quando nenhum destino
  -- ativo assina `pagamento.solicitado`; nesse caso o rastro fica em
  -- `evento_publicacao_falha` e este RPC responde `evento_id: null` -- nao
  -- bloqueia a OC entregue, que e' quem chama pelo gatilho.
  PERFORM public.compra_guardar_retrato(v_ped.id);
  v_evento_id := public.eventos_publicar(
    p_tipo        => 'pagamento.solicitado',
    p_origem      => 'supply',
    p_chave_unica => v_chave,
    p_ids         => jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
    p_dados       => jsonb_build_object(
      'compra', jsonb_build_object(
        'id', v_ped.id, 'numero', v_ped.numero,
        'valor_total', v_ped.valor_total,
        'quantidade_total', public.quantidade_da_compra(v_ped.id),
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
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$function$
