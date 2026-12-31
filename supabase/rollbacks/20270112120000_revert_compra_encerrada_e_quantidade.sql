-- Volta da 20270112120000: repoe os corpos anteriores. As colunas novas ficam: guardam quem
-- encerrou, o motivo e o valor de antes, e nada se apaga.
drop trigger if exists a3_compra_cancelada_encerra on public.pedidos;
drop function if exists public.compra_cancelada_encerra();
drop function if exists public.situacao_da_compra(uuid);
drop function if exists public.encerrar_compra(uuid, text);
drop function if exists public.compra_fechar(uuid, text, text);

create or replace function public.saldo_retido_por(p_pedido_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when t.avisos = 0 then 'sem_triagem'
    when p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when i.itens > 1 then 'conferir_quantidade'
    when t.repetida then 'triagem_repetida'
    when i.itens = 0 or t.aprovada < i.total then case when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
  end
    from public.pedidos p
    cross join lateral public.triagem_somada(p.id) t
    cross join lateral (select count(*) itens, coalesce(sum(x.quantidade), 0) total
                          from public.pedido_itens x where x.pedido_id = p.id) i
   where p.id = p_pedido_id;
$$;

create or replace function public.guard_pedido_triagem_do_estoki()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon')
     and (new.triagem_resumo is distinct from (case when tg_op = 'UPDATE' then old.triagem_resumo end)
          or new.triagem_ok_em is distinct from (case when tg_op = 'UPDATE' then old.triagem_ok_em end)) then
    raise exception 'A triagem vem do Estoki e não pode ser alterada no Supply.' using errcode = '42501';
  end if;
  return new;
end;
$$;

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

  -- So e' consistente numa OC de 1 item, com a soma das triagens (a original e as
  -- reposicoes, que trazem so as pecas novas) cobrindo o total da OC. Multi-item
  -- (v_conferencia=true) nunca e' consistente aqui porque o evento traz so um total
  -- agregado, sem a quebra por item.
  SELECT s.aprovada, v_itens = 1 AND NOT s.repetida AND s.aprovada >= v_total_pedido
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
          WHEN 'triagem_total_inconsistente' THEN 'A triagem veio como total, mas a quantidade recebida/aprovada nao cobre o total da OC ou ha item reprovado: o saldo do fabricado segue retido ate a conferencia.'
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
$function$;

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
    RAISE EXCEPTION 'Pedido de compra % nÃ£o encontrado.', p_pedido_id USING ERRCODE = 'P0002';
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
    RAISE EXCEPTION 'Pedido % estÃ¡ cancelado: nÃ£o gera pedido de pagamento.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ped.valor_total, 0) <= 0 THEN
    RAISE EXCEPTION 'Pedido % sem valor total: nÃ£o hÃ¡ o que pagar.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamentos p
              WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % jÃ¡ tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro.', v_ped.numero
      USING ERRCODE = '23505';
  END IF;

  IF COALESCE(p_prioridade, '') NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'Prioridade deve ser urgente ou diaria.' USING ERRCODE = '22023';
  END IF;
  IF p_forma_pagamento IS NOT NULL
     AND p_forma_pagamento NOT IN ('boleto', 'pix', 'transferencia', 'cartao', 'cheque') THEN
    RAISE EXCEPTION 'Forma de pagamento invÃ¡lida: %.', p_forma_pagamento USING ERRCODE = '22023';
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
      RAISE EXCEPTION 'Percentual de parcela invÃ¡lido: %.', v_item ->> 'percentual' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(v_gatilho, '') NOT IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'Gatilho de parcela invÃ¡lido: %.', COALESCE(v_gatilho, '(vazio)') USING ERRCODE = '22023';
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
    RAISE EXCEPTION 'Fabricado: o sinal vai atÃ© 50%%; o saldo sÃ³ apÃ³s a triagem aprovada (DD-48).' USING ERRCODE = '22023';
  END IF;

  SELECT f.id, f.razao_social, f.cnpj INTO v_forn
    FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor do pedido % nÃ£o encontrado no cadastro.', v_ped.numero USING ERRCODE = 'P0002';
  END IF;

  SELECT t.id, t.razao_social, t.nome_fantasia, t.cnpj, t.empresa_codigo INTO v_emp
    FROM public.tenants t WHERE t.id = v_ped.tenant_id;

  IF p_cost_center_id IS NOT NULL THEN
    SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) INTO v_cc
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id AND c.tenant_id = v_ped.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Centro de custo nÃ£o pertence Ã  empresa do pedido.' USING ERRCODE = '22023';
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
  v_evento_id := public.eventos_publicar(
    p_tipo        => 'pagamento.solicitado',
    p_origem      => 'supply',
    p_chave_unica => v_chave,
    p_ids         => jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
    p_dados       => jsonb_build_object(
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
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$function$;

drop function if exists public.quantidade_da_compra(uuid);
drop function if exists public.compra_guardar_retrato(uuid);
drop function if exists public.dados_da_compra(uuid);
