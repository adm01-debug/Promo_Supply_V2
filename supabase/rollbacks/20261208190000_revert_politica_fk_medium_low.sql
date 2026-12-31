-- ============================================================================
-- Reversao de 20261208190000_politica_explicita_em_toda_fk_sem_cascata_cego
-- ============================================================================
-- docs:
--   prova: NOTICE final 'reversao ok: N constraint(s) com a acao de delete
--          original' e scan_fk_without_cascade_listar() volta a enxergar as
--          mesmas FK como MEDIUM/LOW (o estado de antes).
--   falha: aborta se o rastro nao existir -- nao adivinha o que reverter.
--   avisa: WARNING por constraint que ja nao existe mais (nada a fazer).
-- nao-e-bug:
--   - nao-volta-no-action-cego: a acao de delete restaurada vem do rastro
--     gravado na aplicacao (delete_anterior). Reverter tudo para NO ACTION
--     apagaria a politica explicita que ja existia antes (7 tabelas RESTRICT,
--     63 CASCADE/SET NULL).
--   - not-valid-na-reversao: revalidar aqui seria mais caro e mais arriscado que
--     a aplicacao; a constraint em vigor ja e' o estado seguro.
--   - colunas-lidas-do-catalogo: as colunas vem da constraint viva (mesmo nome),
--     nao do rastro -- evita SQL montado a mao divergir do real.
-- ============================================================================

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

do $reverte$
declare
  r            record;
  c            record;
  v_rastro     jsonb;
  v_revertidas integer := 0;
  v_ausentes   integer := 0;
  v_filho_cols text;
  v_pai_cols   text;
begin
  select metadata -> 'applied_constraints' into v_rastro
    from public.system_alerts
   where alert_type = 'fk_missing_cascade'
     and metadata -> 'applied_constraints' is not null
     and metadata ->> 'resolved_by_migration' = '20261208190000'
   order by resolved_at desc
   limit 1;

  if v_rastro is null or jsonb_array_length(v_rastro) = 0 then
    raise exception 'rastro ausente: system_alerts.metadata.applied_constraints vazio para 20261208190000';
  end if;

  for r in
    select x ->> 'child_table'     as tabela,
           x ->> 'constraint_name' as conname,
           x ->> 'delete_anterior' as delete_anterior
      from jsonb_array_elements(v_rastro) as x
  loop
    select c2.conname,
           c2.confrelid::regclass as pai,
           c2.confrelid::regnamespace::text as pai_schema,
           c2.confrelid::regclass::text as pai_rel,
           (select string_agg(format('%I', ca.attname), ', ' order by u.ord)
              from unnest(c2.conkey) with ordinality as u(attnum, ord)
              join pg_attribute ca on ca.attrelid = c2.conrelid and ca.attnum = u.attnum) as filho_cols,
           (select string_agg(format('%I', pa.attname), ', ' order by u.ord)
              from unnest(c2.confkey) with ordinality as u(attnum, ord)
              join pg_attribute pa on pa.attrelid = c2.confrelid and pa.attnum = u.attnum) as pai_cols
      into c
      from pg_constraint c2
     where c2.conname = r.conname
       and c2.conrelid = format('public.%I', r.tabela)::regclass
       and c2.contype = 'f';

    if not found then
      v_ausentes := v_ausentes + 1;
      raise warning 'constraint % de % nao existe mais: nada a reverter', r.conname, r.tabela;
      continue;
    end if;

    execute format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s (%s) ON DELETE %s ON UPDATE NO ACTION NOT VALID',
      r.tabela, c.conname, c.conname, c.filho_cols, c.pai_rel, c.pai_cols, r.delete_anterior
    );
    v_revertidas := v_revertidas + 1;
  end loop;

  raise notice 'reversao ok: % constraint(s) com a acao de delete original; % ausente(s)',
    v_revertidas, v_ausentes;
end
$reverte$;

commit;
