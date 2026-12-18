-- Comprovante da parcela ainda `pendente` deixa de ser recusado.
--
-- Achado no ensaio da corrente compra -> pagamento -> triagem (16/12/2026), com o esquema de
-- producao em Postgres descartavel: `registrar_pagamento_efetuado` fazia UPDATE direto para
-- `pago` em parcela `pendente`, e o gatilho `trg_validate_pagamento_status` so aceita
-- pendente -> aprovado | cancelado | atrasado. A parcela de entrada nasce `pendente`
-- (`registrar_pedido_pagamento`) e nada a aprova antes do pagamento, entao o primeiro
-- `pagamento.efetuado` real seria recusado. A prova SQL antiga nao pegava: o stub nao tem o gatilho.
--
-- Muda so a funcao (CREATE OR REPLACE mantem dono e permissoes). Nenhum dado e alterado.
-- Rollback: supabase/rollbacks/20261219130000_revert_comprovante_de_parcela_pendente.sql

CREATE OR REPLACE FUNCTION public.registrar_pagamento_efetuado(
  p_evento_id uuid,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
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
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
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

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$fn$;


-- Prova do que esta migration deixou no banco.
DO $prova$
BEGIN
  IF position('SET status = ''aprovado'' WHERE id = v_pag.id AND status = ''pendente'''
              IN pg_get_functiondef('public.registrar_pagamento_efetuado(uuid,text,timestamptz,jsonb,jsonb)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'registrar_pagamento_efetuado ficou sem o passo pendente -> aprovado';
  END IF;
  RAISE NOTICE 'comprovante de parcela pendente: funcao atualizada.';
END
$prova$;
