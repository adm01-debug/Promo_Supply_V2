-- Tira do inventario aprovado de SECURITY DEFINER as 5 assinaturas cujas funcoes
-- foram removidas de proposito e nao existem mais sob nenhuma assinatura.
--
-- Medido em producao em 06/12/2026: `public.scan_security_definer_drift()` devolvia
-- {"added": 81, "removed": 11}. Das 11 assinaturas que o baseline cita e o schema nao tem,
-- 6 sao da MESMA funcao com outra lista de argumentos (ainda existem, so' mudaram de assinatura)
-- e 5 nao existem mais sob nenhuma assinatura. So' estas 5 saem aqui -- as 6 que trocaram de
-- assinatura sao decisao de aprovacao, nao limpeza, e ficam no alerta.
--
-- Cada uma tem DROP FUNCTION explicito em migration, e nenhuma e referenciada pelo app:
--
--   public.auto_transition_solicitacao_on_pedido_delivery()
--     -> 20261113122616_compra_completa_scores_e_status.sql
--   public.cleanup_old_audit_logs()
--     -> 20261117190000_remove_cleanup_old_audit_logs_quebrado.sql
--   public.exec_sql(sql_query text)
--     -> 20261126183000_dropa_sql_arbitrario_e_audit_rls.sql (SQL arbitrario em SECURITY DEFINER)
--   public.handle_solicitacao_budget_change()
--     -> 20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql
--   public.trg_solicitacao_approved_transition()
--     -> 20261113122616_compra_completa_scores_e_status.sql
--
-- As unicas mencoes de `exec_sql` em `supabase/functions/` sao comentarios explicando a remocao
-- (`run-audit/index.ts:70`, `run-audit/rls_test.ts:24`).
--
-- Efeito: o alerta diario de drift para de carregar 5 restos permanentes, e sobra nele o que
-- realmente precisa de decisao. Medido em transacao revertida: removed cai de 11 para 6,
-- added continua 81.

delete from public.security_definer_baseline
 where function_signature in (
   'public.auto_transition_solicitacao_on_pedido_delivery()',
   'public.cleanup_old_audit_logs()',
   'public.exec_sql(sql_query text)',
   'public.handle_solicitacao_budget_change()',
   'public.trg_solicitacao_approved_transition()'
 );

-- Prova: reprova o apply se alguma das 5 continuar no baseline, ou se alguma delas tiver
-- voltado a existir no schema (ai a linha do baseline nao era resto e nao devia sair).
do $$
declare
  v_no_baseline text;
  v_voltou text;
  v_drift jsonb;
begin
  select string_agg(function_signature, ', ' order by function_signature)
    into v_no_baseline
    from public.security_definer_baseline
   where function_signature in (
     'public.auto_transition_solicitacao_on_pedido_delivery()',
     'public.cleanup_old_audit_logs()',
     'public.exec_sql(sql_query text)',
     'public.handle_solicitacao_budget_change()',
     'public.trg_solicitacao_approved_transition()'
   );

  if v_no_baseline is not null then
    raise exception 'assinatura removida ainda no baseline: %', v_no_baseline;
  end if;

  select string_agg(p.proname, ', ' order by p.proname)
    into v_voltou
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in (
       'auto_transition_solicitacao_on_pedido_delivery',
       'cleanup_old_audit_logs',
       'exec_sql',
       'handle_solicitacao_budget_change',
       'trg_solicitacao_approved_transition'
     );

  if v_voltou is not null then
    raise exception 'funcao que o baseline citava voltou a existir: % -- revisar antes de limpar', v_voltou;
  end if;

  v_drift := public.scan_security_definer_drift();
  raise notice 'baseline limpo; drift agora: %', v_drift::text;
end $$;
