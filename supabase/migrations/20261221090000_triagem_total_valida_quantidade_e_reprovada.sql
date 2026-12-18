-- ============================================================================
-- MIGRATION: liberacao=total so libera o saldo quando a quantidade bate e nao
-- ha item reprovado; OC com mais de um item nunca libera sozinha
--
-- Causa (achado de revisao do "claude/coordenador" na PR #1219, fechada sem
-- merge em 15/12/2026 com o conteudo integral resgatado na #1231 -- mas esses
-- 3 pontos especificos da revisao NAO foram corrigidos na #1231 nem depois):
--
-- registrar_triagem_ok() calcula v_total_pedido (soma de pedido_itens.quantidade)
-- mas nunca usa esse valor para nada alem de decidir v_itens. A liberacao do
-- saldo (pagamentos.gatilho='triagem_aprovada') so confere:
--   v_liberacao = 'total' AND v_status = ANY(c_ja_aprovada) AND v_ocorrencias_abertas = 0
-- Isso deixa 3 furos medidos:
--   1. O Estoki pode mandar liberacao='total' com quantidade_recebida/aprovada
--      menor que o total da OC -- o saldo sai integral mesmo sem receber tudo.
--   2. quantidade_reprovada so vai para o resumo (triagem_resumo), nunca bloqueia
--      -- um lote com itens reprovados > 0 ainda libera o pagamento total.
--   3. OC com mais de um item (v_itens > 1) ja fica com v_conferencia=true e abre
--      o alerta 'triagem_conferir_quantidade', mas a condicao de liberacao de
--      saldo NAO verifica v_conferencia -- o pagamento sai liberado mesmo sem
--      a quebra por item que o proprio alerta diz faltar.
--
-- Risco e' financeiro: pagamento ao fornecedor liberado automaticamente sem
-- confirmacao real de recebimento total.
--
-- Correcao: v_total_consistente so e' true quando a OC tem 1 item, reprovada
-- e' zero/ausente e quantidade_recebida/aprovada >= total da OC. A liberacao de
-- saldo passa a exigir v_total_consistente. Quando liberacao='total' mas a
-- conta nao fecha (OC de 1 item), abre alerta novo 'triagem_total_inconsistente'
-- (HIGH, mesmo padrao de triagem_retenida) em vez de liberar as cegas; esse
-- alerta tambem fecha sozinho quando uma triagem total consistente chega depois
-- (mesmo padrao ja usado por triagem_parcial/triagem_retenida/triagem_conferir_quantidade).
-- OC multi-item continua caindo em 'triagem_conferir_quantidade' (sem mudanca
-- nesse alerta), so que agora tambem sem liberar o saldo.
--
-- O resto do corpo (campos obrigatorios, item divergente, idempotencia por
-- evento_id, RN-34 de ocorrencia aberta, nao mexer em status/data_entrega) e'
-- byte a byte o de producao.
--
-- CREATE OR REPLACE preserva o ACL; REVOKE/GRANT abaixo reafirma so service_role.
-- Idempotente: CREATE OR REPLACE + REVOKE/GRANT repetidos nao falham.
-- Rollback: supabase/rollbacks/20261221090000_revert_triagem_total_valida_quantidade_e_reprovada.sql
-- ============================================================================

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

  -- Achado 1+2 (PR #1219, nao corrigido na #1231): liberacao='total' so e'
  -- consistente numa OC de 1 item, sem reprovada e com recebida/aprovada
  -- cobrindo o total da OC. Multi-item (v_conferencia=true) nunca e' consistente
  -- aqui porque o evento traz so um total agregado, sem a quebra por item.
  v_total_consistente := v_itens = 1
    AND v_qtd_reprovada = 0
    AND v_qtd_recebida >= v_total_pedido
    AND v_qtd_aprovada >= v_total_pedido;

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

  -- Achado 4 + fix de 21/12: saldo do fabricado so com liberacao TOTAL, OC ja
  -- aprovada, sem ocorrencia aberta E com a quantidade/reprovada batendo
  -- (v_total_consistente) -- nunca so porque o Estoki disse "total".
  IF v_liberacao = 'total' AND v_status = ANY (c_ja_aprovada) AND v_ocorrencias_abertas = 0 AND v_total_consistente THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_ped.id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_liberacao <> 'total' THEN 'triagem_parcial'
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

REVOKE EXECUTE ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) TO service_role;

COMMENT ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) IS
  'Recebe triagem.ok do Estoki. Desde 20261221090000: liberacao=total so libera o saldo '
  '(pagamentos.gatilho=triagem_aprovada) quando a OC tem 1 item, quantidade_reprovada=0 e '
  'quantidade_recebida/aprovada cobrem o total da OC (v_total_consistente); antes disso o '
  'campo liberacao do Estoki era aceito sem conferencia e podia liberar pagamento com '
  'quantidade divergente, item reprovado ou OC multi-item sem conferencia por item '
  '(achado da revisao da PR #1219, nunca corrigido quando o conteudo foi resgatado na #1231).';

-- Prova do que esta migration deixou no banco.
DO $$
DECLARE
  v_corpo text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_corpo
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'registrar_triagem_ok';

  IF v_corpo IS NULL THEN
    RAISE EXCEPTION 'registrar_triagem_ok nao existe depois da migration';
  END IF;
  IF v_corpo NOT LIKE '%v_total_consistente%' THEN
    RAISE EXCEPTION 'a funcao continua sem validar v_total_consistente';
  END IF;
  IF v_corpo NOT LIKE '%triagem_total_inconsistente%' THEN
    RAISE EXCEPTION 'o alerta novo triagem_total_inconsistente nao foi gravado';
  END IF;
  IF v_corpo NOT LIKE '%SECURITY DEFINER%' OR v_corpo NOT LIKE '%search_path%' THEN
    RAISE EXCEPTION 'a funcao perdeu SECURITY DEFINER ou o search_path fixo';
  END IF;
  IF has_function_privilege('anon', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon/authenticated ganharam EXECUTE na RPC de triagem';
  END IF;

  RAISE NOTICE 'triagem_ok: liberacao=total agora exige quantidade/reprovada consistentes (v_total_consistente).';
END
$$;
