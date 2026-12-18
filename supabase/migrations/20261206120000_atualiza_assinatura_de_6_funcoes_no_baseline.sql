-- Atualiza no inventario aprovado a assinatura das 6 funcoes que ganharam parametro.
--
-- Medido em producao em 06/12/2026, depois da 20261206110000:
-- `public.scan_security_definer_drift()` devolvia {"added": 81, "removed": 6}. As 6 remocoes
-- eram a MESMA funcao com outra lista de argumentos -- cada uma contava duas vezes no alerta
-- (uma como sumida, com a assinatura antiga, e uma como nova, com a atual):
--
--   check_budget_availability      (p_cost_center_id, p_valor)                         -> + p_data date
--   get_compras_dashboard_metrics  (p_organization_id, p_period, p_category_id, ...)    -> + p_empresa_ids uuid[]
--   get_fornecedores_kpis          (p_organization_id)                                  -> + p_empresa_ids uuid[]
--   get_pagamentos_kpis            (p_organization_id)                                  -> + p_empresa_ids uuid[]
--   get_pedidos_kpis               (p_organization_id)                                  -> + p_empresa_ids uuid[]
--   get_solicitacoes_kpis          (p_organization_id)                                  -> + p_empresa_ids uuid[]
--
-- Nao e aprovacao as cegas: as 6 continuam SECURITY DEFINER com EXECUTE para `authenticated`
-- (nenhuma para `anon`) e as 6 barram o chamador no corpo, conferido em producao via `prosrc`:
--   * 5 delas abrem com
--       IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id()
--         THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
--     ou seja, so devolvem dado do grupo do proprio usuario, nunca o do parametro;
--   * `check_budget_availability` nao recebe organization_id: le o `tenant_id` do centro de custo
--     e, quando o papel e `authenticated`/`anon`, exige `public.tenant_in_my_group(v_cc_tenant)`,
--     levantando o mesmo 42501.
--
-- O UPDATE e dirigido por `pg_proc`, nao por assinatura escrita a mao: so troca quando existe
-- exatamente 1 funcao com aquele nome em `public`, ela e SECURITY DEFINER e tem a guarda 42501
-- no corpo. Reexecutar nao faz nada (a assinatura ja bate). `approved_by` e `approved_at`
-- originais ficam; a justificativa ganha uma linha dizendo o que mudou e o que foi conferido.
--
-- Medido em transacao revertida: 6 linhas atualizadas, drift de {"added":81,"removed":6}
-- para {"added":75,"removed":0}.

with atual as (
  select p.proname,
         'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as sig,
         count(*) over (partition by p.proname) as qtd,
         p.prosecdef as secdef,
         (p.prosrc ~ 'ERRCODE = ''42501''') as tem_guarda
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('check_budget_availability', 'get_compras_dashboard_metrics', 'get_fornecedores_kpis',
                       'get_pagamentos_kpis', 'get_pedidos_kpis', 'get_solicitacoes_kpis')
)
update public.security_definer_baseline b
   set function_signature = a.sig,
       justification = coalesce(b.justification, '') ||
         ' | 06/12/2026: assinatura atualizada (parametro novo); guarda do chamador conferida no corpo (42501).'
  from atual a
 where b.function_name = a.proname
   and a.qtd = 1
   and a.secdef
   and a.tem_guarda
   and b.function_signature <> a.sig;

-- Prova: reprova o apply se alguma das 6 linhas do inventario nao apontar para uma funcao que
-- existe, e SECURITY DEFINER e tem a guarda do chamador.
do $$
declare
  v_quebradas text;
  v_drift jsonb;
begin
  select string_agg(b.function_signature, ', ' order by b.function_signature)
    into v_quebradas
    from public.security_definer_baseline b
   where b.function_name in ('check_budget_availability', 'get_compras_dashboard_metrics', 'get_fornecedores_kpis',
                             'get_pagamentos_kpis', 'get_pedidos_kpis', 'get_solicitacoes_kpis')
     and not exists (
       select 1
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' = b.function_signature
          and p.prosecdef
          and p.prosrc ~ 'ERRCODE = ''42501'''
     );

  if v_quebradas is not null then
    raise exception 'linha do inventario sem funcao correspondente (ou sem guarda 42501): %', v_quebradas;
  end if;

  v_drift := public.scan_security_definer_drift();
  raise notice 'assinaturas atualizadas; drift agora: %', v_drift::text;
end $$;
