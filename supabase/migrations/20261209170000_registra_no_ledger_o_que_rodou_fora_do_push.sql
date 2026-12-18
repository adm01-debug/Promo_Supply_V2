-- ============================================================================
-- Registra no ledger do Supabase (supabase_migrations.schema_migrations) as
-- migrations de 09/12/2026 que rodaram fora do caminho automatico.
-- ============================================================================
-- docs:
--   prova: as 5 versoes abaixo existem no ledger e o total passa a bater com
--          supabase/migrations/*.sql.
--   falha: levanta exception nomeada com a versao que ficou de fora.
--
-- MEDIDO EM PRODUCAO EM 09/12/2026 16:36 UTC (Management API):
--   supabase_migrations.schema_migrations ....... 476 linhas
--   supabase/migrations/*.sql na main ........... 480 arquivos
--   diff versao-a-versao ........................ 4 faltando, 0 sobrando
--     20261209000000_remove_cron_expiracao_duplicado
--     20261209140000_alerta_que_vira_obsoleto_fecha_sozinho
--     20261209150000_secdef_revisa_as_duas_funcoes_novas
--     20261209160000_stale_alerts_um_aberto_por_origem
--
-- POR QUE FICARAM DE FORA -- dois motivos distintos, os dois reais:
--   1) As tres de 14h/15h/16h rodaram pelo canal manual
--      `.github/workflows/aplicar-migration-prod.yml`, que aplica o arquivo por
--      psql/Management API e NAO escreve no ledger (ele nao usa `supabase db
--      push`). Efeito conferido em producao antes desta migration:
--        scan_pagamento_xbz_pendente .............. existe
--        security_definer_baseline (owner 09/12) .. 2 linhas
--        scan_stale_alerts com meta_updated_at .... existe
--   2) A `20261209000000_remove_cron_expiracao_duplicado` foi mergeada por
--      outra sessao (PR #867) e NUNCA chegou a ser aplicada: os jobs 115
--      (`contract-expiry-check` 07h) e 117 (`expiry-alerts-check` 10h)
--      continuavam os dois chamando a edge `check-expiry-alerts`. Foi aplicada
--      no mesmo dia, antes desta, e o 117 saiu de cron.job -- conferido.
--
-- COMO O REGISTRO E' FEITO: a forma oficial de marcar uma versao como aplicada
-- sem reexecutar o arquivo e' `supabase migration repair --status applied
-- <versao>`, que grava `version` + `name` e deixa `statements` em NULL. Aqui o
-- mesmo insert e' feito em SQL puro, idempotente (`on conflict do nothing`),
-- para caber no canal unico de DDL.
--
-- `statements` fica NULL de proposito: o conteudo continua versionado em
-- `supabase/migrations/<versao>_<nome>.sql`. Guardar copia dentro do ledger
-- criaria duas verdades sobre o mesmo arquivo.
--
-- ESTA MIGRATION TAMBEM SE REGISTRA: ela roda pelo mesmo canal manual, entao
-- sem a linha dela o ledger voltaria a ficar uma versao atras e o proximo
-- `supabase db push` tentaria aplicar de novo.
-- ============================================================================

insert into supabase_migrations.schema_migrations (version, name)
values
  ('20261209000000', 'remove_cron_expiracao_duplicado'),
  ('20261209140000', 'alerta_que_vira_obsoleto_fecha_sozinho'),
  ('20261209150000', 'secdef_revisa_as_duas_funcoes_novas'),
  ('20261209160000', 'stale_alerts_um_aberto_por_origem'),
  ('20261209170000', 'registra_no_ledger_o_que_rodou_fora_do_push')
on conflict (version) do nothing;

-- ============================================================================
-- Prova: nenhuma das 5 pode ficar de fora, e o ledger nao pode encolher.
-- ============================================================================
do $prova$
declare
  v_falta text;
  v_total integer;
begin
  select string_agg(v.version, ', ')
    into v_falta
    from (values
      ('20261209000000'),
      ('20261209140000'),
      ('20261209150000'),
      ('20261209160000'),
      ('20261209170000')
    ) as v(version)
   where not exists (
     select 1 from supabase_migrations.schema_migrations m where m.version = v.version);

  if v_falta is not null then
    raise exception 'PROVA FALHOU | versao sem linha no ledger: %', v_falta;
  end if;

  select count(*) into v_total from supabase_migrations.schema_migrations;
  if v_total < 481 then
    raise exception 'PROVA FALHOU | ledger com % linhas, esperado ao menos 481 (476 antigas + 4 de 09/12 + esta)', v_total;
  end if;

  -- Nome vazio quebraria qualquer leitura do ledger por nome.
  select string_agg(m.version, ', ')
    into v_falta
    from supabase_migrations.schema_migrations m
   where m.version in ('20261209000000','20261209140000','20261209150000','20261209160000','20261209170000')
     and coalesce(m.name, '') = '';
  if v_falta is not null then
    raise exception 'PROVA FALHOU | versao registrada sem nome: %', v_falta;
  end if;

  raise notice 'PROVA OK | ledger com % linhas, 5 versoes de 09/12 registradas', v_total;
end
$prova$;
