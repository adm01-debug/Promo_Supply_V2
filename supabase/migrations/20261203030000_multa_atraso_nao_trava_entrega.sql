-- QA J5-02 (e o caso irmao que a varredura nao tinha nomeado): dois gatilhos de
-- `contracts` comparavam uuid com text e ABORTAVAM a transacao com 42883.
--
-- Medido em producao (lmypcdfsrgfftzhxawao) em 02/12/2026:
--   information_schema.columns -> contracts.supplier_id = uuid,
--                                 pedidos.fornecedor_id = uuid,
--                                 fornecedores.id       = uuid
--   select ... where c.supplier_id = (...)::text
--     -> ERROR: 42883: operator does not exist: uuid = text
--
-- 1) public.auto_calculate_delivery_penalty (gatilho trg_auto_penalty_on_late_delivery,
--    AFTER UPDATE em pedidos): comparava `c.supplier_id = NEW.fornecedor_id::text`. O IF
--    so entra quando data_entrega > data_previsao, entao entrega no prazo sempre
--    funcionou e a ATRASADA travava -- justamente a que deveria gerar multa. Nenhuma
--    tela conseguia fechar pedido atrasado (Recebimento, Kanban, usePedidos.updateStatus);
--    havia 10 pedidos atrasados em aberto.
--
-- 2) public.auto_block_low_score_supplier (gatilho trg_auto_block_low_score, AFTER
--    UPDATE em fornecedores): comparava `c.supplier_id = NEW.id::text` e dispara quando
--    `avaliacao` CAI. Como auto_update_supplier_score_on_delivery faz
--    `UPDATE fornecedores SET avaliacao = ...` ao marcar entrega, uma entrega que baixa a
--    nota do fornecedor tambem abortava -- mesmo SEM atraso. Alcance maior que o item.
--
-- Como isso entrou: 20261128170000_contracts_supplier_id_uuid.sql ja havia corrigido a
-- comparacao (`= NEW.fornecedor_id`, sem cast), e 20261128190000_notificacoes_tenant_por_empresa.sql
-- reintroduziu o cast ao reescrever os dois corpos para acrescentar o filtro de tenant
-- nas notificacoes. Esta migration mantem o filtro de tenant e tira so o cast.
--
-- Corpos copiados de pg_get_functiondef das funcoes VIVAS, para nao perder nenhuma
-- regra: a unica diferenca e o `::text`.
--
-- Idempotente: CREATE OR REPLACE nas duas. Os gatilhos ja existem e nao sao recriados.

CREATE OR REPLACE FUNCTION public.auto_calculate_delivery_penalty()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_contract RECORD;
  v_days_late integer;
  v_penalty_pct numeric;
  v_penalty_val numeric;
  v_tem_vinculo boolean;
BEGIN
  IF NEW.status = 'entregue' AND OLD.status != 'entregue'
     AND NEW.data_entrega IS NOT NULL AND NEW.data_previsao IS NOT NULL
     AND NEW.data_entrega > NEW.data_previsao THEN

    FOR v_contract IN
      SELECT c.* FROM contracts c
      WHERE c.supplier_id = NEW.fornecedor_id
        AND c.status = 'active'
        AND c.sla_delivery_days IS NOT NULL
      ORDER BY c.created_at DESC LIMIT 1
    LOOP
      v_days_late := (NEW.data_entrega - NEW.data_previsao);
      v_penalty_pct := LEAST(
        v_days_late * COALESCE(v_contract.penalty_rate_per_day, 0.5),
        COALESCE(v_contract.penalty_cap_percent, 20)
      );
      v_penalty_val := ROUND(NEW.valor_total * v_penalty_pct / 100, 2);

      IF v_penalty_val > 0 THEN
        INSERT INTO contract_penalties (
          contract_id, pedido_id, penalty_type, description,
          days_late, penalty_percent, penalty_value, status, tenant_id
        ) VALUES (
          v_contract.id, NEW.id, 'delivery_delay',
          'Multa por atraso: ' || v_days_late || ' dia(s) de atraso no pedido ' || NEW.numero ||
          '. Taxa: ' || v_penalty_pct || '% sobre R$ ' || NEW.valor_total,
          v_days_late, v_penalty_pct, v_penalty_val, 'pending', NEW.tenant_id
        );

        SELECT (EXISTS (SELECT 1 FROM public.user_tenants)
             OR EXISTS (SELECT 1 FROM public.profiles pf WHERE pf.tenant_id IS NOT NULL))
          INTO v_tem_vinculo;

        INSERT INTO notifications (user_id, title, message, type, priority, tenant_id)
        SELECT ur.user_id,
          'Multa aplicada: ' || NEW.numero,
          'Pedido ' || NEW.numero || ' entregue com ' || v_days_late || ' dia(s) de atraso. Multa de R$ ' || v_penalty_val || ' (' || v_penalty_pct || '%) aplicada automaticamente.',
          'contract_penalty', 'high', NEW.tenant_id
        FROM user_roles ur
        WHERE ur.role IN ('admin', 'coordinator', 'finance')
          AND (
            v_tem_vinculo = false
            OR EXISTS (
              SELECT 1 FROM public.user_tenants ut
              WHERE ut.user_id = ur.user_id AND ut.tenant_id = NEW.tenant_id
            )
            OR EXISTS (
              SELECT 1 FROM public.profiles pf
              WHERE (pf.user_id = ur.user_id OR pf.id = ur.user_id)
                AND pf.tenant_id = NEW.tenant_id
            )
          );
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.auto_block_low_score_supplier()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_contract RECORD;
  v_tem_vinculo boolean;
BEGIN
  IF NEW.avaliacao IS NOT NULL AND (OLD.avaliacao IS NULL OR NEW.avaliacao < OLD.avaliacao) THEN
    FOR v_contract IN
      SELECT c.* FROM contracts c
      WHERE c.supplier_id = NEW.id
        AND c.status = 'active'
        AND c.auto_block_below_score = true
        AND c.min_supplier_score IS NOT NULL
    LOOP
      IF NEW.avaliacao < v_contract.min_supplier_score THEN
        UPDATE fornecedores SET status = 'bloqueado', updated_at = now() WHERE id = NEW.id;

        SELECT (EXISTS (SELECT 1 FROM public.user_tenants)
             OR EXISTS (SELECT 1 FROM public.profiles pf WHERE pf.tenant_id IS NOT NULL))
          INTO v_tem_vinculo;

        INSERT INTO notifications (user_id, title, message, type, priority, tenant_id)
        SELECT ur.user_id,
          'Fornecedor bloqueado: ' || NEW.razao_social,
          'O fornecedor ' || NEW.razao_social || ' foi bloqueado automaticamente. Score: ' ||
          NEW.avaliacao || ' (mínimo contratual: ' || v_contract.min_supplier_score || ').',
          'supplier_blocked', 'critical', NEW.tenant_id
        FROM user_roles ur
        WHERE ur.role IN ('admin', 'coordinator')
          AND (
            v_tem_vinculo = false
            OR EXISTS (
              SELECT 1 FROM public.user_tenants ut
              WHERE ut.user_id = ur.user_id AND ut.tenant_id = NEW.tenant_id
            )
            OR EXISTS (
              SELECT 1 FROM public.profiles pf
              WHERE (pf.user_id = ur.user_id OR pf.id = ur.user_id)
                AND pf.tenant_id = NEW.tenant_id
            )
          );

        EXIT;
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;


-- Prova do que esta migration fez. Falha aqui aborta a transacao do apply.
DO $prova$
DECLARE
  v_def text;
  v_ok boolean;
  v_fornecedor uuid;
BEGIN
  FOR v_def IN
    SELECT pg_get_functiondef(p.oid)
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('auto_calculate_delivery_penalty', 'auto_block_low_score_supplier')
  LOOP
    IF v_def ~ 'supplier_id\s*=\s*NEW\.[a-z_]+::text' THEN
      RAISE EXCEPTION 'ainda existe comparacao contracts.supplier_id = NEW.<col>::text';
    END IF;
  END LOOP;

  IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'
         AND p.proname IN ('auto_calculate_delivery_penalty', 'auto_block_low_score_supplier')) <> 2 THEN
    RAISE EXCEPTION 'uma das duas funcoes de contrato desapareceu';
  END IF;

  -- As duas comparacoes que levantavam 42883 agora resolvem. Sem linhas e resultado
  -- valido; o que importa e nao levantar excecao.
  SELECT p.fornecedor_id INTO v_fornecedor
    FROM public.pedidos p WHERE p.fornecedor_id IS NOT NULL LIMIT 1;

  BEGIN
    PERFORM 1 FROM public.contracts c WHERE c.supplier_id = v_fornecedor LIMIT 1;
    PERFORM 1 FROM public.contracts c WHERE c.supplier_id = (SELECT f.id FROM public.fornecedores f LIMIT 1) LIMIT 1;
    v_ok := true;
  EXCEPTION WHEN undefined_function THEN
    v_ok := false;
  END;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'comparacao com contracts.supplier_id continua sem operador (42883)';
  END IF;

  RAISE NOTICE 'J5-02 OK: multa de atraso e bloqueio por score nao abortam mais o UPDATE.';
END
$prova$;
