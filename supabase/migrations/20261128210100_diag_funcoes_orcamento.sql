-- DIAGNOSTICO DESCARTavel: aborta de proposito e nao deixa rastro.
DO $$
DECLARE v text; t text;
BEGIN
  SELECT string_agg(pg_get_functiondef(p.oid), E'\n@@@FUNCAO@@@\n' ORDER BY p.proname, p.oid)
    INTO v
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('check_budget_availability','update_budget_on_solicitacao_change','handle_pedido_budget_realization','sync_budget_on_payment');

  SELECT string_agg(pg_get_triggerdef(tg.oid), E'\n' ORDER BY c.relname, tg.tgname)
    INTO t
  FROM pg_trigger tg JOIN pg_class c ON c.oid = tg.tgrelid
  WHERE NOT tg.tgisinternal AND c.relname IN ('solicitacoes','pedidos','pagamentos','department_budgets');

  RAISE EXCEPTION E'FUNCS_BEGIN\n%\nFUNCS_END\nTRIGGERS_BEGIN\n%\nTRIGGERS_END', coalesce(v,'NENHUMA'), coalesce(t,'NENHUM');
END $$;
