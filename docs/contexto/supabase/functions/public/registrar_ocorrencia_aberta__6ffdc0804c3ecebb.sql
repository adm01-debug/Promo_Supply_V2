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
$function$
