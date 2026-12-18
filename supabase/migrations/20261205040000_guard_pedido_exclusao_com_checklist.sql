-- etapa-113: a exclusao de pedido so vale para pendente/cancelado na tela, mas o
-- banco aceitava apagar pedido em andamento por qualquer caminho (API direta,
-- script, chamada de outro modulo): pedido_itens cai em CASCADE, a checklist de
-- recebimento e a conferencia do recebimento, e a devolucao perde o vinculo.
--
-- O guard de status ja existe (a1_guard_pedido_exclusao_por_status, aplicado).
-- Faltava a segunda metade: recusar pedido que ja tem checklist de recebimento,
-- mesmo que o status dele esteja na lista.

CREATE OR REPLACE FUNCTION public.guard_pedido_exclusao_por_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_checklists INT;
BEGIN
  -- Mesmo cuidado de 20261201210000: erro ao ler o papel nao pode bloquear a
  -- exclusao de sistema; para requisicao da API current_user ja e 'authenticated'.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema passa; usuario que vem pela API e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN OLD;
  END IF;

  IF OLD.status NOT IN ('pendente', 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser excluido no status % (apague so pendente ou cancelado; cancele o pedido antes)',
      OLD.numero, OLD.status
      USING ERRCODE = '42501';
  END IF;

  -- A FK de receiving_checklists e ON DELETE RESTRICT: sem esta leitura o
  -- usuario veria o erro cru da chave estrangeira em vez do motivo real.
  SELECT count(*) INTO v_checklists
    FROM public.receiving_checklists rc
   WHERE rc.pedido_id = OLD.id;

  IF v_checklists > 0 THEN
    RAISE EXCEPTION 'Pedido % tem checklist de recebimento e nao pode ser excluido: a conferencia do recebimento seria apagada junto',
      OLD.numero
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$function$;

--
-- PROVA no mesmo arquivo: pendente sem checklist passa; status fora da lista e
-- pedido com checklist de recebimento recusam. Se qualquer um divergir, a
-- migration falha e nada e aplicado.
--
-- A prova liga e religa o papel de requisicao (auth.role() le o GUC
-- request.jwt.claims): como postgres, o cenario invalido e montado; como
-- authenticated, o DELETE passa pelo guard, do mesmo jeito que o app.
-- O trigger ja existe em producao (20261201210000); `CREATE TRIGGER` sem
-- `IF NOT EXISTS` faria a migration falhar no apply. Recriar com o mesmo nome
-- sobrescreve, para o apply ser idempotente.
DROP TRIGGER IF EXISTS a1_guard_pedido_exclusao_por_status ON public.pedidos;
CREATE TRIGGER a1_guard_pedido_exclusao_por_status
  BEFORE DELETE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.guard_pedido_exclusao_por_status();
DO $prova$
DECLARE
  v_tenant UUID;
  v_forn UUID;
  v_ped UUID;
  v_msg TEXT;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.user_tenants WHERE tenant_id IS NOT NULL LIMIT 1;
  SELECT f.id INTO v_forn FROM public.fornecedores f WHERE f.tenant_id = v_tenant LIMIT 1;
  IF v_tenant IS NULL OR v_forn IS NULL THEN
    RAISE NOTICE 'PROVA-113: sem tenant/fornecedor para a prova, pulando';
    RETURN;
  END IF;

  PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);

  INSERT INTO public.pedidos (id, tenant_id, numero, status, fornecedor_id, valor_total)
  VALUES (gen_random_uuid(), v_tenant, 'PROVA-113-A', 'pendente', v_forn, 0)
  RETURNING id INTO v_ped;
  DELETE FROM public.pedidos WHERE id = v_ped;

  PERFORM set_config('request.jwt.claims', '{"role":"postgres"}', true);
  INSERT INTO public.pedidos (id, tenant_id, numero, status, fornecedor_id, valor_total)
  VALUES (gen_random_uuid(), v_tenant, 'PROVA-113-B', 'aprovado', v_forn, 0)
  RETURNING id INTO v_ped;

  PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  BEGIN
    DELETE FROM public.pedidos WHERE id = v_ped;
    RAISE EXCEPTION 'PROVA-113 FALHOU: pedido aprovado foi excluido';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
    IF v_msg NOT LIKE '%nao pode ser excluido no status%' THEN
      RAISE EXCEPTION 'PROVA-113 FALHOU: mensagem inesperada: %', v_msg;
    END IF;
  END;

  PERFORM set_config('request.jwt.claims', '{"role":"postgres"}', true);
  DELETE FROM public.pedidos WHERE id = v_ped;

  INSERT INTO public.pedidos (id, tenant_id, numero, status, fornecedor_id, valor_total)
  VALUES (gen_random_uuid(), v_tenant, 'PROVA-113-C', 'cancelado', v_forn, 0)
  RETURNING id INTO v_ped;
  INSERT INTO public.receiving_checklists
    (pedido_id, fornecedor_id, tenant_id, inspection_date,
     packaging_score, conformity_score, quantity_score, documentation_score, overall_score, status)
  VALUES (v_ped, v_forn, v_tenant, CURRENT_DATE, 5, 5, 5, 5, 5, 'aprovado');

  PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  BEGIN
    DELETE FROM public.pedidos WHERE id = v_ped;
    RAISE EXCEPTION 'PROVA-113 FALHOU: pedido com checklist foi excluido';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
    IF v_msg NOT LIKE '%checklist de recebimento%' THEN
      RAISE EXCEPTION 'PROVA-113 FALHOU: mensagem inesperada: %', v_msg;
    END IF;
  END;

  PERFORM set_config('request.jwt.claims', '{"role":"postgres"}', true);
  DELETE FROM public.receiving_checklists WHERE pedido_id = v_ped;
  DELETE FROM public.pedidos WHERE id = v_ped;
END;
$prova$;