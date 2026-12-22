-- ============================================================================
-- ROLLBACK de 20261221201000_fk_politica_tarefas_e_ocorrencias.sql
-- ============================================================================
-- Volta toda FK de public que hoje tem acao explicita a NO ACTION implicito
-- (o estado anterior a esta migration) e VALIDATE o que ja era validado.
-- O roteiro exato (quais constraints, acao anterior, validada_antes) fica em
-- system_alerts.metadata.applied_constraints e no NOTICE da migration.
-- ============================================================================

do $rollback$
declare
  r            record;
  v_validadas  integer := 0;
begin
  for r in
    select c.conname,
           cl.relname as tabela,
           cp.relnamespace::regnamespace::text as pai_schema,
           cp.relname as pai,
           c.convalidated,
           (select string_agg(format('%I', ca.attname), ', ' order by u.ord)
              from unnest(c.conkey) with ordinality as u(attnum, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.attnum
           ) as filho_cols,
           (select string_agg(format('%I', pa.attname), ', ' order by u.ord)
              from unnest(c.confkey) with ordinality as u(attnum, ord)
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.attnum
           ) as pai_cols
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_class cp on cp.oid = c.confrelid
     where c.contype = 'f'
       and ns.nspname = 'public'
       and c.conname in (
         'regras_tarefa_coluna_id_fkey','regras_tarefa_quadro_id_fkey',
         'tarefa_anexos_tarefa_id_fkey','tarefa_checklist_tarefa_id_fkey',
         'tarefa_colunas_quadro_id_fkey','tarefa_comentarios_tarefa_id_fkey',
         'tarefa_eventos_tarefa_id_fkey','tarefa_motivos_cancelamento_quadro_id_fkey',
         'tarefa_papeis_vagos_tarefa_id_fkey','tarefa_robo_execucoes_robo_id_fkey',
         'tarefa_robo_execucoes_tarefa_alerta_id_fkey','tarefa_robo_execucoes_tarefa_id_fkey',
         'tarefa_robo_passos_execucao_id_fkey','tarefa_robo_versoes_robo_id_fkey',
         'tarefa_robos_coluna_id_fkey','tarefa_robos_quadro_id_fkey',
         'tarefa_robos_regra_id_fkey','tarefas_coluna_id_fkey',
         'tarefas_coluna_retida_id_fkey','tarefas_quadro_id_fkey',
         'pedido_ocorrencias_pedido_id_fkey'
       )
     order by cl.relname, c.conname
  loop
    execute format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s.%I (%s) ON UPDATE NO ACTION, ON DELETE NO ACTION NOT VALID',
      r.tabela, r.conname, r.conname, r.filho_cols, r.pai_schema, r.pai, r.pai_cols
    );

    begin
      execute format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, r.conname);
      v_validadas := v_validadas + 1;
    exception when others then
      raise warning 'FK % de % segue NAO VALIDADA: %', r.conname, r.tabela, sqlerrm;
    end;
  end loop;

  raise notice 'rollback: FKs voltaram a NO ACTION; % revalidadas', v_validadas;
end
$rollback$;
