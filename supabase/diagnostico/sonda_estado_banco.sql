-- Sonda de estado do banco de producao (somente leitura).
--
-- Resgatada das branches `resgate/20261223/claude/chore-aplicar-migrations-qa-261124-1612`
-- e `resgate/20261223/claude/chore-sonda-paridade-migrations-261124-1604`, onde era um
-- workflow `.github/workflows/aplicar-migration-prod.yml` de 29 e 65 linhas que so
-- existia para rodar estas consultas. O workflow atual (291 linhas) faz o apply
-- transacional e nao tem sonda; este arquivo guarda as consultas sem reintroduzir
-- o canal antigo, que nao tinha as travas do atual.
--
-- Nao executa DDL. Rode pelo painel SQL do Supabase quando precisar saber se uma
-- migration de correcao realmente chegou a producao.
--
-- Estado em 25/12/2026: as tres duvidas que motivaram estas consultas ja estao
-- resolvidas no repositorio --
--   * tenant_in_my_group em find_approval_rule: 20261125150000 + 20261207350000
--   * gatilho duplicado trg_validate_pedido_status: removido em 20261125160000
--   * sobrecargas de get_cost_center_performance_report: unificadas em 20261125162000
-- por isso este arquivo e conferencia, nao pendencia.

\pset pager off

\echo '=== find_approval_rule usa tenant_in_my_group?'
select case when bool_or(pg_get_functiondef(oid) like '%tenant_in_my_group%')
            then 'SIM' else 'NAO' end as veredito
  from pg_proc
 where proname = 'find_approval_rule';

\echo '=== gatilhos em public.pedidos (trg_validate_pedido_status nao pode aparecer duas vezes)'
select tgname, count(*) as ocorrencias
  from pg_trigger
 where tgrelid = 'public.pedidos'::regclass
   and not tgisinternal
 group by tgname
 order by tgname;

\echo '=== sobrecargas de get_cost_center_performance_report (esperado: 2 — uuid e sem argumento)'
select count(*) as sobrecargas
  from pg_proc
 where proname = 'get_cost_center_performance_report';

\echo '=== corpos das tres funcoes de transicao'
select p.proname, pg_get_functiondef(p.oid)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('validate_pedido_status_transition',
                     'validate_pagamento_status_transition',
                     'validate_cotacao_status_transition')
 order by p.proname;