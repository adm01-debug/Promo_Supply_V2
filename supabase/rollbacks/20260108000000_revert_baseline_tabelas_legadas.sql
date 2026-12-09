-- Rollback de 20260108000000_baseline_tabelas_legadas_sem_create.sql
--
-- Estas 6 tabelas existem em producao desde antes do versionamento e guardam dado
-- real (documentos de fornecedor, historico de qualificacao, log de acesso).
-- Por isso o rollback nao apaga tabela com dado: se qualquer uma tiver linha,
-- aborta e deixa a decisao explicita.
begin;

do $guarda$
declare
  v_tabelas text[] := array[
    'blocked_countries',
    'geo_access_logs',
    'qualification_requirements',
    'qualification_history',
    'supplier_documents',
    'supplier_qualification_scores'
  ];
  v_tabela text;
  v_linhas bigint;
begin
  foreach v_tabela in array v_tabelas loop
    if to_regclass('public.' || v_tabela) is null then
      continue;
    end if;

    execute format('select count(*) from public.%I', v_tabela) into v_linhas;

    if v_linhas > 0 then
      raise exception 'recusado: % tem % linha(s); apagar seria perda de dado', v_tabela, v_linhas;
    end if;
  end loop;
end
$guarda$;

drop table if exists public.supplier_qualification_scores;
drop table if exists public.supplier_documents;
drop table if exists public.qualification_history;
drop table if exists public.qualification_requirements;
drop table if exists public.geo_access_logs;
drop table if exists public.blocked_countries;

commit;
