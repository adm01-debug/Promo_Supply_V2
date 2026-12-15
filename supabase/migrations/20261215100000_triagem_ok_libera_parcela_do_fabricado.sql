-- ============================================================================
-- Recebe `triagem.ok` (evento 22 da Matriz, contrato v1, dono Estoki_V2) no Supply.
--
-- Regra de negocio atendida: RN-21 / DD-48 (anexo REGRAS-PAGAMENTO-FORNECEDOR,
-- secao A3) — "fabricado: ate 50% de sinal; o saldo (50%) so depois da triagem
-- aprovada no Estoki". O Supply monta as parcelas do fabricado 50/50 com os
-- gatilhos `entrada` e `triagem_aprovada` (src/lib/pedidoPagamento.ts:32-35),
-- mas nada marcava a chegada da triagem: a parcela do saldo ficava pendente
-- para sempre e a OC ficava sem prova da conferencia.
--
-- O produtor ja publica (Estoki `publicar_triagem_ok`, destino `supply` ativo em
-- `public.evento_destinos` com o segredo PROMO_EVENTOS_SUPPLY). Este arquivo e o
-- lado consumidor: registra a triagem na OC, leva o pedido a entregue/parcial e
-- libera a parcela do saldo quando a liberacao e total.
--
-- Idempotencia: `evento_inbox.evento_id` (o Estoki reenvia ate 2xx) + chave de
-- negocio `triagem:<triagem_id>:v<n>` no produtor. Evento repetido nao mexe em
-- nada e nao libera parcela duas vezes.
--
-- Nao usa `producao_inicio_origem`: o CHECK so aceita ('aceite_fornecedor',
-- 'pagamento_confirmado') — triagem nao e inicio de producao.
--
-- Ids: `supply_pedido_compra_id`/`champions_*` sao TEXTO no Estoki (`lotes`) e
-- `solicitacoes.champions_item_id` e uuid aqui. Por isso a conferencia do item
-- compara os dois apenas quando os dois sao uuid; divergencia de formato vira
-- WARNING (nao bloqueia a triagem nem o dinheiro) — a chave da OC e o
-- `supply_pedido_compra_id`.
-- ============================================================================

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS triagem_ok_em timestamptz,
  ADD COLUMN IF NOT EXISTS triagem_resumo jsonb;

COMMENT ON COLUMN public.pedidos.triagem_ok_em IS
  'Quando o Estoki aprovou a triagem do material desta OC (triagem.ok, evento 22). RN-21/DD-48.';
COMMENT ON COLUMN public.pedidos.triagem_resumo IS
  'Ultima triagem recebida do Estoki: resultado, liberacao, quantidades e ids da triagem/lote. Prova na OC.';

CREATE OR REPLACE FUNCTION public.registrar_triagem_ok(
  p_evento_id uuid,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_pedido_id uuid;
  v_ped record;
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_total_pedido numeric;
  v_itens integer;
  v_liberacao text;
  v_status text;
  v_status_antes text;
  v_alvo text;
  v_parcelas integer := 0;
  v_item_triagem text;
  v_item_oc uuid;
  v_item_confere boolean := true;
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Primeira trava de idempotencia: o mesmo evento_id nao processa duas vezes.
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

  v_qtd_aprovada := coalesce(nullif(btrim(coalesce(p_dados ->> 'quantidade_aprovada', '')), '')::numeric, 0);
  IF v_qtd_aprovada <= 0 THEN
    RAISE EXCEPTION 'triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero.'
      USING ERRCODE = '22023';
  END IF;
  v_qtd_recebida := coalesce(nullif(btrim(coalesce(p_dados ->> 'quantidade_recebida', '')), '')::numeric, v_qtd_aprovada);
  v_liberacao := coalesce(nullif(btrim(coalesce(p_dados ->> 'liberacao', '')), ''), 'total');

  SELECT count(*), coalesce(sum(i.quantidade), 0)
    INTO v_itens, v_total_pedido
    FROM public.pedido_itens i
   WHERE i.pedido_id = v_ped.id;

  -- Item da triagem x item da OC: so reprova a atribuicao por item quando os dois
  -- ids sao uuid e a OC tem mais de um item (com um item so nao ha como errar).
  v_item_triagem := nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), '');
  IF v_item_triagem IS NOT NULL AND v_ped.solicitacao_id IS NOT NULL THEN
    SELECT s.champions_item_id INTO v_item_oc FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
  END IF;
  IF v_item_oc IS NOT NULL AND v_item_triagem ~* v_uuid AND v_item_oc::text IS DISTINCT FROM lower(v_item_triagem) THEN
    v_item_confere := false;
    IF v_itens > 1 THEN
      RAISE WARNING 'triagem.ok da OC %: o item % do evento nao e o item % da OC (% itens); a quantidade fica com o conferente.',
        v_ped.id, v_item_triagem, v_item_oc, v_itens;
    END IF;
  END IF;

  -- Quantidade conferida por item: o evento traz o total da triagem, nao a quebra
  -- por item. OC de um item confere direto; OC de varios itens deixa a quantidade
  -- para o conferente (o total pode ser de um item so) e avisa no log do banco.
  IF v_itens = 1 AND v_item_confere THEN
    UPDATE public.pedido_itens
       SET quantidade_recebida = greatest(coalesce(quantidade_recebida, 0), v_qtd_recebida::integer)
     WHERE pedido_id = v_ped.id;
  ELSIF v_itens > 1 AND v_item_confere THEN
    RAISE WARNING 'triagem.ok da OC %: % itens na OC e o evento traz uma quantidade so (%); quantidade_recebida fica com o conferente.',
      v_ped.id, v_itens, v_qtd_recebida;
  END IF;

  -- O material chegou e foi conferido. `validate_pedido_status_transition` nao
  -- permite pular degrau, entao sobe um passo por vez, so para frente.
  v_status := v_ped.status;
  v_status_antes := v_status;
  v_alvo := CASE WHEN v_total_pedido > 0 AND v_qtd_recebida < v_total_pedido THEN 'parcial' ELSE 'entregue' END;

  IF v_status IN ('pendente', 'aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN
    IF v_status = 'pendente' THEN
      UPDATE public.pedidos SET status = 'aprovado' WHERE id = v_ped.id;
      v_status := 'aprovado';
    END IF;
    IF v_status = 'aprovado' THEN
      UPDATE public.pedidos SET status = 'em_transito' WHERE id = v_ped.id;
      v_status := 'em_transito';
    END IF;
    IF v_status = 'enviado' THEN
      UPDATE public.pedidos SET status = 'em_transito' WHERE id = v_ped.id;
      v_status := 'em_transito';
    END IF;
    IF v_status <> v_alvo
       AND ((v_status = 'em_transito' AND v_alvo IN ('entregue', 'parcial'))
         OR (v_status = 'entregue' AND v_alvo = 'parcial')
         OR (v_status = 'parcial' AND v_alvo = 'entregue')) THEN
      UPDATE public.pedidos
         SET status = v_alvo,
             data_entrega = CASE WHEN v_alvo = 'entregue' THEN coalesce(data_entrega, p_ocorrido_em::date) ELSE data_entrega END
       WHERE id = v_ped.id;
      v_status := v_alvo;
    END IF;
  END IF;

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

  -- A parcela do saldo do fabricado (gatilho `triagem_aprovada`) sai de pendente.
  -- So com liberacao TOTAL: triagem parcial/reprovada segue retida (RN-34 — saldo
  -- retido enquanto ha ocorrencia de fornecedor aberta) e a OC mostra a triagem
  -- para o comprador decidir.
  IF v_liberacao = 'total' THEN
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

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'status', v_status,
    'status_antes', v_status_antes,
    'liberacao', v_liberacao,
    'quantidade_aprovada', v_qtd_aprovada,
    'quantidade_recebida', v_qtd_recebida,
    'parcelas_liberadas', v_parcelas
  );
END;
$fn$;

COMMENT ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) IS
  'Recebe triagem.ok do Estoki: registra a triagem na OC, leva o pedido a entregue/parcial e libera a parcela triagem_aprovada quando a liberacao e total (RN-21/DD-48). Idempotente por evento_id.';

REVOKE ALL ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) TO service_role;