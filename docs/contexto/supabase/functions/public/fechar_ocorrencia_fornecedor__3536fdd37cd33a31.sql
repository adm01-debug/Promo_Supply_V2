CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text DEFAULT NULL::text, p_desfecho text DEFAULT NULL::text, p_valor_abatimento numeric DEFAULT NULL::numeric, p_ja_reprovadas boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc record;
  v_abertas integer := 0;
  v_liberacao text;
  v_status text;
  v_parcelas integer := 0;
  v_retido text;
  v_abatimento numeric;
  v_ped record;
  v_devolvidas numeric;
  v_nao_aprovadas boolean := false;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem_sessao: e preciso estar logado para encerrar uma ocorrencia.'
      USING ERRCODE = '42501';
  END IF;

  -- A ordem primeiro, a ocorrencia depois: a mesma sequencia de quem recebe do Estoki, para os dois
  -- nao se travarem. Tambem faz a segunda ocorrencia encerrada junto esperar a primeira.
  PERFORM 1 FROM public.pedidos p WHERE p.id = (SELECT o.pedido_id FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id) FOR UPDATE;
  SELECT * INTO v_oc FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ocorrencia_desconhecida: a ocorrencia % nao existe.', p_ocorrencia_id
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR (
      public.tenant_in_my_group(v_oc.tenant_id)
      AND (
        public.has_role(v_uid, 'buyer')
        OR public.has_role(v_uid, 'coordinator')
        OR public.has_role(v_uid, 'finance')
      )
    )
  ) THEN
    RAISE EXCEPTION 'ocorrencia_de_outro_tenant: voce nao pode encerrar ocorrencia do tenant %.', v_oc.tenant_id
      USING ERRCODE = '42501';
  END IF;

  -- A que se resolveu sozinha ainda pode ganhar desconto: a aprovacao do Estoque pode chegar antes de Compras digitar.
  IF v_oc.resolvida_em IS NOT NULL AND NOT (v_oc.resolucao_automatica AND coalesce(p_desfecho IN ('abatimento', 'conserto_cobrado'), false)) THEN
    RETURN jsonb_build_object(
      'repetido', true, 'ocorrencia_id', v_oc.id, 'pedido_id', v_oc.pedido_id, 'parcelas_liberadas', 0
    );
  END IF;

  IF p_desfecho IS NULL OR p_desfecho NOT IN ('reposicao', 'abatimento', 'conserto_cobrado', 'devolucao', 'aceito_sem_ajuste') THEN
    RAISE EXCEPTION 'desfecho_obrigatorio: escolha como a ocorrência foi resolvida.' USING ERRCODE = '22023';
  END IF;
  IF p_desfecho IN ('abatimento', 'conserto_cobrado') THEN
    -- Quem paga nao define quanto: desconto e de Compras.
    IF NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'buyer') OR public.has_role(v_uid, 'coordinator')) THEN
      RAISE EXCEPTION 'sem_permissao: só Compras combina desconto com o fornecedor.' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.descontos_da_compra(v_oc.pedido_id) d WHERE d.ocorrencia = v_oc.id AND d.tipo = 'falta') THEN
      RAISE EXCEPTION 'desconto_sobre_falta: as peças que faltaram já não são pagas, então não há desconto sobre elas. Encerre como reposição ou aceite.' USING ERRCODE = '22023';
    END IF;
    v_abatimento := round(p_valor_abatimento, 2);
    -- `NaN` e maior que qualquer numero: o teto o recusa.
    IF NOT coalesce(v_abatimento > 0 AND v_abatimento <= (SELECT p.valor_total FROM public.pedidos p WHERE p.id = v_oc.pedido_id), false) THEN
      RAISE EXCEPTION 'valor_invalido: informe quanto abater, maior que zero e até o valor da ordem.' USING ERRCODE = '22023';
    END IF;
  ELSIF p_valor_abatimento IS NOT NULL THEN
    RAISE EXCEPTION 'valor_sem_desconto: só desconto e conserto cobrado levam valor.' USING ERRCODE = '22023';
  ELSIF p_desfecho = 'devolucao' THEN
    IF v_oc.desconto_combinado > 0 AND NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'buyer') OR public.has_role(v_uid, 'coordinator')) THEN
      RAISE EXCEPTION 'sem_permissao: esta ocorrência tem desconto combinado, e a devolução o tira. Quem decide é Compras.' USING ERRCODE = '42501';
    END IF;
    IF NOT coalesce(v_oc.quantidade_divergente > 0, false) THEN
      RAISE EXCEPTION 'quantidade_desconhecida: o Estoque não informou quantas peças. Peça a correção ao Estoque.' USING ERRCODE = '22023';
    END IF;
    IF v_oc.quantidade_divergente > public.quantidade_da_compra(v_oc.pedido_id) THEN
      RAISE EXCEPTION 'quantidade_maior_que_a_ordem: o Estoque informou % peças, mais do que a ordem tem. Peça a correção ao Estoque.', trim_scale(v_oc.quantidade_divergente)
        USING ERRCODE = '22023';
    END IF;
    -- Peca reprovada nunca foi contada: se ha peca nao aprovada na ordem, alguem diz se sao estas.
    SELECT coalesce(p.quantidade_base, t.aprovada) < public.quantidade_da_compra(p.id) INTO v_nao_aprovadas
      FROM public.pedidos p CROSS JOIN LATERAL public.triagem_somada(p.id) t WHERE p.id = v_oc.pedido_id;
    IF v_nao_aprovadas AND p_ja_reprovadas IS NULL THEN
      RAISE EXCEPTION 'falta_resposta: diga se as peças devolvidas já tinham sido reprovadas na triagem.' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = public.ocorrencia_hora_da_resolucao(pedido_ocorrencias),
         resolucao_automatica = false,
         historico = CASE WHEN v_oc.resolvida_em IS NOT NULL THEN historico || public.ocorrencia_resolucao_atual(pedido_ocorrencias) ELSE historico END,
         desfecho = p_desfecho,
         ja_reprovadas = CASE WHEN p_desfecho = 'devolucao' THEN v_nao_aprovadas AND p_ja_reprovadas END,
         -- O valor digitado substitui o anterior. Reposicao e aceite mantem o desconto ate Compras tirar.
         desconto_combinado = CASE WHEN p_desfecho IN ('abatimento', 'conserto_cobrado') THEN v_abatimento
                                   WHEN p_desfecho = 'devolucao' THEN NULL ELSE coalesce(desconto_combinado, valor_abatimento) END,
         valor_abatimento = CASE WHEN p_desfecho <> 'devolucao' THEN valor_abatimento END,
         resolvida_por = v_uid,
         resolucao = coalesce(nullif(btrim(p_resolucao), ''), 'encerrada pelo comprador')
   WHERE id = v_oc.id;

  SELECT p.tenant_id, p.numero, p.encerrada_em IS NOT NULL encerrada, coalesce(p.devolvidas_descontadas, 0) no_encerramento INTO v_ped
    FROM public.pedidos p WHERE p.id = v_oc.pedido_id;
  v_devolvidas := public.pecas_devolvidas(v_oc.pedido_id);
  -- Devolucao em ordem aberta entra na conta do encerramento. Em ordem ja encerrada, desconta as que
  -- passam das que sairam la, pelo preco da ordem (o maior, se houver mais de um).
  IF v_ped.encerrada AND p_desfecho = 'devolucao' THEN
    UPDATE public.pedido_ocorrencias o
       SET valor_abatimento = nullif(greatest(round(greatest(v_devolvidas - v_ped.no_encerramento, 0) * coalesce(
             (SELECT max((l ->> 'preco')::numeric) FROM jsonb_array_elements(public.linhas_da_compra(v_oc.pedido_id)) l),
             (public.dados_da_compra(v_oc.pedido_id) ->> 'valor_total')::numeric / public.quantidade_da_compra(v_oc.pedido_id)), 2)
             - (SELECT coalesce(sum(x.valor_abatimento), 0) FROM public.pedido_ocorrencias x
                 WHERE x.pedido_id = v_oc.pedido_id AND x.desfecho = 'devolucao' AND x.id <> v_oc.id), 0), 0)
     WHERE o.id = v_oc.id;
  END IF;
  PERFORM public.compra_recalcular(v_oc.pedido_id, v_oc.id);
  UPDATE public.system_alerts a SET resolved_at = now()
   WHERE a.resolved_at IS NULL AND a.metadata ->> 'ocorrencia_id' = v_oc.ocorrencia_id
     AND a.alert_type IN ('ocorrencia_reaberta', 'ocorrencia_sem_divergencia', 'ocorrencia_sem_quantidade', 'ocorrencia_desconto_mantido');
  -- Desconto que continua sem a peca que o justificava: Compras decide se tira.
  IF coalesce(v_oc.desconto_combinado, v_oc.valor_abatimento) > 0 AND p_desfecho IN ('reposicao', 'aceito_sem_ajuste') THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'ocorrencia_desconto_mantido', 'HIGH', 'Confira o desconto já feito na OC ' || v_ped.numero,
            'A ocorrência ' || v_oc.ocorrencia_id || ' foi resolvida de novo, e o desconto feito antes continua valendo. Se não for mais devido, tire o desconto na própria ocorrência.',
            'ocorrencia resolvida de novo', 'supply', jsonb_build_object('pedido_id', v_oc.pedido_id, 'ocorrencia_id', v_oc.ocorrencia_id, 'valor_ja_descontado', coalesce(v_oc.desconto_combinado, v_oc.valor_abatimento)));
  END IF;
  -- O encerramento ja foi avisado com mais pecas devolvidas do que o Estoque diz agora, e so ha um
  -- encerramento por ordem: a diferenca e paga a parte, por uma pessoa.
  IF v_ped.encerrada AND v_devolvidas < v_ped.no_encerramento THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'compra_encerrada_descontou_a_mais', 'HIGH', 'A OC ' || v_ped.numero || ' foi encerrada descontando peças a mais',
            'O encerramento tirou ' || trim_scale(v_ped.no_encerramento) || ' peças devolvidas, e agora são ' || trim_scale(v_devolvidas)
              || '. A ordem não é refeita sozinha: se o fornecedor tiver razão, peça ao Financeiro um pagamento complementar pelas '
              || trim_scale(v_ped.no_encerramento - v_devolvidas) || ' peças, com o motivo.',
            'ocorrencia resolvida de novo', 'supply', jsonb_build_object('pedido_id', v_oc.pedido_id, 'ocorrencia_id', v_oc.ocorrencia_id, 'pecas', v_ped.no_encerramento - v_devolvidas));
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_oc.pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_oc.pedido_id;

  -- Sem outra ocorrencia aberta e com a mercadoria aprovada (mesma conta da triagem), o saldo
  -- do fabricado volta a sair. Encerrar a ocorrencia nao aprova peca reprovada.
  v_retido := public.saldo_retido_por(v_oc.pedido_id);
  v_parcelas := public.saldo_do_fabricado_atualizar(v_oc.pedido_id, true);

  -- Desconto combinado leva o valor que vale, nem que zero; devolucao em ordem ja encerrada tambem: sem ele
  -- o Finance esperaria o encerramento.
  PERFORM public.ocorrencia_publicar_resolvida(v_oc.id, (v_ped.encerrada AND p_desfecho = 'devolucao')
    OR EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.id = v_oc.id AND o.desconto_combinado IS NOT NULL));

  RETURN jsonb_build_object(
    'repetido', false,
    'ocorrencia_id', v_oc.id,
    'pedido_id', v_oc.pedido_id,
    'ocorrencias_abertas', v_abertas,
    'liberacao', v_liberacao,
    'status_pedido', v_status,
    'parcelas_liberadas', v_parcelas,
    'saldo_retido_por', v_retido,
    'aguarda_aprovacao_de', nullif(public.aceitas_sem_aprovacao(v_oc.pedido_id), 0),
    'desconto_aplicado', (SELECT coalesce(o.valor_abatimento, 0) FROM public.pedido_ocorrencias o WHERE o.id = v_oc.id AND o.desconto_combinado IS NOT NULL)
  );
END;
$function$
