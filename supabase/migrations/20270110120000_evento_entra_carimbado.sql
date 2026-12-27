-- Evento do Finance e do Estoki entra na `evento_inbox` ja carimbado.
--
-- O gatilho `trg_evento_inbox_processar` entrega ao motor de tarefas toda linha nova sem
-- `processado_em`, com os dados crus. Estas duas funcoes gravavam sem carimbo e so depois
-- chamavam a ponte, com os dados completos: o gatilho chegava antes, e a ponte recebia
-- "repetido". Efeito: "Comunicar OCF" sem o numero e tambem fora do prazo de reclamar, e
-- "Enviar comprovante ao fornecedor" sem o pedido de compra.
--
-- Corpos iguais aos de producao em 27/12/2026; muda so o INSERT na `evento_inbox`.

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

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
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
    'aberta', true,
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  c_prefixo constant text := 'pagamento.efetuado:';
  v_ped record;
  v_pag record;
  v_comp record;
  v_id uuid;
  v_chave text := p_dados ->> 'idempotency_key';
  v_parcela_chave text;
BEGIN
  -- 1a trava: o mesmo evento_id nunca e processado 2x.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb), now())
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.evento_id = p_evento_id;
    RETURN jsonb_build_object(
      'repetido', true,
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.id IS NOT NULL AND v_comp.arquivo_caminho IS NULL
    );
  END IF;

  SELECT p.id, p.tenant_id, p.fornecedor_id, p.status INTO v_ped
    FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_chave IS NULL OR left(v_chave, length(c_prefixo)) <> c_prefixo THEN
    RAISE EXCEPTION 'parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>.'
      USING ERRCODE = 'P0002';
  END IF;
  v_parcela_chave := substr(v_chave, length(c_prefixo) + 1);

  SELECT g.id, g.parcela, g.gatilho, g.status INTO v_pag
    FROM public.pagamentos g
   WHERE g.pedido_id = v_ped.id AND g.idempotency_key = v_parcela_chave;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parcela_desconhecida: a OC % nao tem a parcela %.', v_ped.id, v_parcela_chave
      USING ERRCODE = 'P0002';
  END IF;
  IF (p_ids ->> 'supply_pagamento_id') IS NOT NULL AND (p_ids ->> 'supply_pagamento_id')::uuid <> v_pag.id THEN
    RAISE EXCEPTION 'pagamento_divergente: supply_pagamento_id nao e o da parcela %.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;
  IF (p_dados ->> 'parcela')::int <> v_pag.parcela THEN
    RAISE EXCEPTION 'pagamento_divergente: parcela do evento difere da parcela % da OC.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;

  -- 2a trava: um comprovante por parcela, mesmo que cheguem 2 eventos diferentes.
  INSERT INTO public.comprovantes_fornecedor (
    tenant_id, pedido_id, pagamento_id, fornecedor_id, evento_id, chave_idempotencia,
    parcela, total_parcelas, valor, valor_solicitado, data_pagamento, meio, pago_em,
    finance_conta_pagar_id, finance_transferencia_id
  ) VALUES (
    v_ped.tenant_id, v_ped.id, v_pag.id, v_ped.fornecedor_id, p_evento_id, v_chave,
    (p_dados ->> 'parcela')::smallint, (p_dados ->> 'total_parcelas')::smallint,
    (p_dados ->> 'valor')::numeric, (p_dados ->> 'valor_solicitado')::numeric,
    (p_dados ->> 'data_pagamento')::date, p_dados ->> 'meio', p_ocorrido_em,
    (p_ids ->> 'finance_conta_pagar_id')::uuid, (p_ids ->> 'finance_transferencia_id')::uuid
  )
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING id INTO v_id;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  IF v_id IS NULL THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.chave_idempotencia = v_chave;
    RETURN jsonb_build_object(
      'repetido', true, 'motivo', 'mesma_parcela',
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.arquivo_caminho IS NULL
    );
  END IF;

  -- A parcela vira paga com o que o Finance efetivamente transferiu.
  -- A matriz de transicoes (`validate_pagamento_status_transition`) nao aceita pendente -> pago,
  -- e a parcela de entrada nasce `pendente` e ninguem a aprova no Supply antes de o Financeiro
  -- pagar. Sem este passo o UPDATE abaixo levantava "Transicao de status invalida", o
  -- comprovante era recusado e o evento morria na fila. O Financeiro ja pagou: a parcela passa
  -- por `aprovado` na mesma transacao.
  UPDATE public.pagamentos SET status = 'aprovado' WHERE id = v_pag.id AND status = 'pendente';

  UPDATE public.pagamentos
     SET status = 'pago',
         valor_pago = (p_dados ->> 'valor')::numeric,
         data_pagamento = (p_dados ->> 'data_pagamento')::date
   WHERE id = v_pag.id AND status IN ('pendente', 'aprovado', 'agendado', 'atrasado', 'parcial');

  -- B5: pago antes (entrada confirmada com a OC ainda nao despachada) -> o prazo de
  -- producao conta da confirmacao do pagamento. O primeiro marco vale.
  IF v_pag.gatilho = 'entrada' AND v_ped.status IN ('pendente', 'aprovado') THEN
    UPDATE public.pedidos
       SET producao_inicio_em = p_ocorrido_em, producao_inicio_origem = 'pagamento_confirmado'
     WHERE id = v_ped.id AND producao_inicio_em IS NULL;
  END IF;

  -- E076 (R-02): o pagamento confirmado abre a tarefa "Enviar comprovante ao
  -- fornecedor pelo Zapp (uma vez)" no quadro Compras. Best-effort: o pagamento
  -- ja foi gravado; falha na ponte vira aviso e nao desfaz o comprovante.
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'pagamento.efetuado', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'pagamento_id', v_pag.id, 'parcela', v_pag.parcela,
        'oc', nullif(btrim(coalesce(p_dados ->> 'oc', '')), '')
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: pagamento.efetuado % nao gerou tarefa: %', p_evento_id, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$function$;
