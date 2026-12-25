-- DIAGNOSTICO DESCARTavel: aborta de propósito para imprimir o estado real no log do run.
DO $$
DECLARE
  v TEXT := '';
  r RECORD;
BEGIN
  v := v || E'\n###=COLUNAS\n';
  FOR r IN SELECT table_name, column_name, data_type, is_nullable, column_default
             FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name IN ('department_budgets','cost_centers')
            ORDER BY table_name, ordinal_position LOOP
    v := v || r.table_name || ' | ' || r.column_name || ' | ' || r.data_type || ' | null=' || r.is_nullable || ' | ' || coalesce(r.column_default,'-') || E'\n';
  END LOOP;

  v := v || E'\n###=FUNCOES\n';
  FOR r IN SELECT p.oid::regprocedure::text AS assinatura, pg_get_functiondef(p.oid) AS def
             FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname IN ('check_budget_availability','update_budget_on_solicitacao_change','handle_pedido_budget_realization','sync_budget_on_payment')
            ORDER BY p.proname LOOP
    v := v || E'\n--- ' || r.assinatura || E'\n' || r.def;
  END LOOP;

  v := v || E'\n###=CHECKS\n';
  FOR r IN SELECT c.conrelid::regclass::text AS tabela, c.conname, pg_get_constraintdef(c.oid) AS def
             FROM pg_constraint c
            WHERE c.connamespace = 'public'::regnamespace AND c.contype = 'c'
              AND c.conrelid IN ('public.solicitacoes'::regclass, 'public.pedidos'::regclass, 'public.pagamentos'::regclass)
            ORDER BY 1, 2 LOOP
    v := v || r.tabela || ' | ' || r.conname || ' | ' || r.def || E'\n';
  END LOOP;

  v := v || E'\n###=DADOS budget_transactions=' || (SELECT count(*) FROM public.budget_transactions) || E'\n';
  FOR r IN SELECT c.name, c.total_budget, c.committed_amount, c.used_amount, b.ano, b.mes, b.valor_total, b.valor_comprometido, b.valor_utilizado
             FROM public.cost_centers c
             LEFT JOIN public.department_budgets b ON b.cost_center_id = c.id
            ORDER BY c.name, b.ano, b.mes LOOP
    v := v || r.name || ' | total=' || coalesce(r.total_budget::text,'-') || ' | com=' || coalesce(r.committed_amount::text,'-') || ' | used=' || coalesce(r.used_amount::text,'-')
         || ' | ano=' || coalesce(r.ano::text,'-') || ' mes=' || coalesce(r.mes::text,'-') || ' | b_total=' || coalesce(r.valor_total::text,'-')
         || ' | b_comp=' || coalesce(r.valor_comprometido::text,'-') || ' | b_util=' || coalesce(r.valor_utilizado::text,'-') || E'\n';
  END LOOP;

  v := v || E'\n###=STATUS_USADOS solicitacoes: ' || coalesce((SELECT string_agg(DISTINCT status, ',') FROM public.solicitacoes), '(vazio)')
       || ' | pedidos: ' || coalesce((SELECT string_agg(DISTINCT status, ',') FROM public.pedidos), '(vazio)')
       || ' | pagamentos: ' || coalesce((SELECT string_agg(DISTINCT status, ',') FROM public.pagamentos), '(vazio)');

  RAISE EXCEPTION '%', v;
END $$;
