-- ============================================================================
-- Reversao de 20261208200000_valida_fk_e_resolve_tenant_zero
-- ============================================================================
-- docs:
--   prova: zero linha em fk_tenant_zero_movidas, trilha removida e as 3 FK de
--          tenant voltam a NOT VALID com o dado de novo no tenant zero.
--   falha: aborta se a trilha nao existir (nao adivinha o que mover de volta).
--   avisa: NOTICE com quantas linhas voltaram.
-- nao-e-bug:
--   - drop-antes-de-mover: NOT VALID so dispensa a varredura do que ja existe;
--     INSERT/UPDATE continua checando. Mover a linha para um tenant inexistente
--     com a constraint em pe' seria recusado, entao a constraint sai primeiro e
--     volta depois, ja NOT VALID, por cima do dado orfao.
--   - validate-nao-volta: VALIDATE CONSTRAINT e' monotonico, nao existe
--     "desvalidar"; a reversao recria as FK como NOT VALID.
--   - nomes-guardados: os nomes das constraints sao lidos ANTES do drop, para
--     recriar exatamente as mesmas.
-- ============================================================================

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

do $reverte$
declare
  r        record;
  v_total  integer := 0;
  v_volta  integer := 0;
  v_fks    jsonb := '[]'::jsonb;
begin
  if to_regclass('public.fk_tenant_zero_movidas') is null then
    raise exception 'trilha public.fk_tenant_zero_movidas nao existe: nada a reverter';
  end if;

  -- 1) Guarda e remove as FK de tenant dessas tabelas.
  for r in
    select distinct c.conname, m.tabela
      from public.fk_tenant_zero_movidas m
      join pg_class cl on cl.relname = m.tabela
      join pg_namespace ns on ns.oid = cl.relnamespace and ns.nspname = 'public'
      join pg_constraint c on c.conrelid = cl.oid and c.contype = 'f'
     where m.migration = '20261208200000'
  loop
    v_fks := v_fks || jsonb_build_object('tabela', r.tabela, 'conname', r.conname);
    execute format('alter table public.%I drop constraint %I', r.tabela, r.conname);
  end loop;

  -- 2) Devolve as linhas ao tenant zero.
  update public.unspsc_codes e set tenant_id = '00000000-0000-0000-0000-000000000000'
    from public.fk_tenant_zero_movidas m
   where m.tabela = 'unspsc_codes' and e.code = m.id;
  get diagnostics v_volta = row_count;
  v_total := v_total + v_volta;

  update public.workflow_templates e set tenant_id = '00000000-0000-0000-0000-000000000000'
    from public.fk_tenant_zero_movidas m
   where m.tabela = 'workflow_templates' and e.id = m.id::uuid;
  get diagnostics v_volta = row_count;
  v_total := v_total + v_volta;

  update public.workflow_sod_rules e set tenant_id = '00000000-0000-0000-0000-000000000000'
    from public.fk_tenant_zero_movidas m
   where m.tabela = 'workflow_sod_rules' and e.id = m.id::uuid;
  get diagnostics v_volta = row_count;
  v_total := v_total + v_volta;

  -- 3) As FK voltam com os mesmos nomes, NOT VALID.
  for r in
    select x ->> 'tabela' as tabela, x ->> 'conname' as conname
      from jsonb_array_elements(v_fks) as x
  loop
    execute format('alter table public.%I add constraint %I foreign key (tenant_id) references public.tenants(id) on delete restrict on update cascade not valid',
                   r.tabela, r.conname);
  end loop;

  drop table public.fk_tenant_zero_movidas;

  raise notice 'reversao ok: % linha(s) de volta ao tenant zero; % FK recriada(s)', v_total, jsonb_array_length(v_fks);
end
$reverte$;

commit;
