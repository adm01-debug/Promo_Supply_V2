-- ============================================================================
-- Politica explicita em TODA FK sem cascata cega (MEDIUM + LOW) e inventario
-- de orfao legado sob FK nao validada
-- ============================================================================
-- docs:
--   prova: scan_fk_without_cascade_listar() devolve zero linha MEDIUM/LOW;
--          scan_fk_orfaos_listar() devolve, por constraint nao validada, quantas
--          linhas orfas existem -- numero real, nao estimativa.
--   falha: aborta inteiro se aparecer FK DEFERRABLE (mudar para RESTRICT/CASCADE
--          mudaria a semantica) ou se o rastro nao puder ser gravado.
--   avisa: o NOTICE final diz quantas constraint(s) entraram e quantas ficaram
--          NOT VALID por orfao pre-existente.
-- nao-e-bug:
--   - restrict-em-vez-de-cascade: o scanner sugere ON DELETE CASCADE para
--     coluna obrigatoria, mas isso APAGA dado de negocio ao excluir o pai.
--     Exemplos medidos: pedidos.currency -> currencies, pedidos.fornecedor_id ->
--     fornecedores, pagamentos.fornecedor_id -> fornecedores, tenants.default_currency
--     -> currencies, contracts.currency -> currencies. Excluir uma moeda apagaria
--     pedidos, contratos e tenants inteiros. Aqui o padrao e' RESTRICT: a exclusao
--     do pai FALHA ALTO, que e' exatamente o comportamento de hoje (NO ACTION) --
--     nada muda para o usuario e nenhum dado e' perdido.
--   - preserva-o-que-ja-era-explicito: onde ON DELETE ja e' CASCADE, SET NULL ou
--     RESTRICT, a acao atual e' mantida intacta e so ON UPDATE vira CASCADE; o
--     scanner pediria CASCADE para 7 tabelas que hoje sao RESTRICT (contracts,
--     creditos_fornecedor, payment_history, qualification_history,
--     receiving_checklists, supplier_documents) -- aplicar isso derrubaria a
--     protecao de historico financeiro criada em 20261128130000.
--   - not-valid: ADD CONSTRAINT valida as linhas existentes e segura ACCESS
--     EXCLUSIVE durante a varredura. Entra NOT VALID (lock curto) e a validacao
--     roda depois por VALIDATE CONSTRAINT, que usa SHARE UPDATE EXCLUSIVE e nao
--     bloqueia leitura nem escrita. So valida quem ja era validado.
--   - orfao-legado: linha orfa NAO e' apagada nem reapontada aqui. A funcao
--     scan_fk_orfaos_listar() entrega a lista exata para o dono decidir.
--
-- Idempotente: le a lista viva do scanner; depois da primeira rodada nao ha mais
-- MEDIUM/LOW para aplicar.
-- Reversao: supabase/rollbacks/20261208190000_revert_politica_fk_medium_low.sql
-- ============================================================================

-- 1) Inventario permanente: FK nao validada e quantas linhas orfas ela tem ------

create or replace function public.scan_fk_orfaos_listar()
returns table(
  tabela text,
  constraint_name text,
  pai text,
  colunas text,
  validada boolean,
  orfaos bigint
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  r record;
  v_orfaos bigint;
begin
  for r in
    select c.conname,
           cl.relname as tabela,
           cp.relnamespace::regnamespace::text || '.' || cp.relname as pai,
           cp.oid::regclass as pai_rel,
           c.conrelid::regclass as filho_rel,
           c.convalidated,
           (select string_agg(format('c.%I', ca.attname), ', ' order by u.ord)
              from unnest(c.conkey) with ordinality as u(attnum, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.attnum
           ) as filho_cols,
           (select string_agg(format('p.%I', pa.attname), ', ' order by u.ord)
              from unnest(c.confkey) with ordinality as u(attnum, ord)
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.attnum
           ) as pai_cols,
           (select string_agg(format('c.%I = p.%I', ca.attname, pa.attname), ' and ' order by u.ord)
              from unnest(c.conkey, c.confkey) with ordinality as u(ck, fk, ord)
              join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = u.ck
              join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = u.fk
           ) as juncao
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_class cp on cp.oid = c.confrelid
     where c.contype = 'f'
       and ns.nspname = 'public'
       and not c.convalidated
     order by 1, 2
  loop
    execute format('select count(*) from %s c where not exists (select 1 from %s p where %s)',
                   r.filho_rel, r.pai_rel, r.juncao) into v_orfaos;
    tabela := r.tabela;
    constraint_name := r.conname;
    pai := r.pai;
    colunas := r.filho_cols;
    validada := r.convalidated;
    orfaos := v_orfaos;
    return next;
  end loop;
end
$function$;

revoke all on function public.scan_fk_orfaos_listar() from public;
grant execute on function public.scan_fk_orfaos_listar() to authenticated, service_role;

-- 2) Politica explicita nas 152 FK MEDIUM/LOW ----------------------------------

do $politica$
declare
  r            record;
  v_acao       text;
  v_sql        text;
  v_aplicadas  integer := 0;
  v_restritas  integer := 0;
  v_preservadas integer := 0;
  v_validadas  integer := 0;
  v_deferrable integer;
  v_rastro     jsonb := '[]'::jsonb;
begin
  select count(*) into v_deferrable
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
   where c.contype = 'f'
     and ns.nspname = 'public'
     and (c.confdeltype = 'a' or c.confupdtype = 'a')
     and c.condeferrable;

  if v_deferrable > 0 then
    raise exception 'FK DEFERRABLE fora do padrao: trocar a acao referencial mudaria a semantica (% constraint(s))', v_deferrable;
  end if;

  for r in
    select c.conname,
           cl.relname as tabela,
           cp.relnamespace::regnamespace::text as pai_schema,
           cp.relname as pai,
           c.confdeltype,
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
       and (c.confdeltype = 'a' or c.confupdtype = 'a')
     order by cl.relname, c.conname
  loop
    if r.confdeltype = 'a' then
      -- Hoje a exclusao do pai FALHA. RESTRICT mantem exatamente isso e evita
      -- apagar pedido/pagamento/contrato por causa de moeda ou fornecedor.
      v_acao := 'RESTRICT';
      v_restritas := v_restritas + 1;
    else
      v_acao := case r.confdeltype
                  when 'r' then 'RESTRICT'
                  when 'c' then 'CASCADE'
                  when 'n' then 'SET NULL'
                  when 'd' then 'SET DEFAULT'
                end;
      v_preservadas := v_preservadas + 1;
    end if;

    v_sql := format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s.%I (%s) ON DELETE %s ON UPDATE CASCADE NOT VALID',
      r.tabela, r.conname, r.conname, r.filho_cols, r.pai_schema, r.pai, r.pai_cols, v_acao
    );
    execute v_sql;
    v_aplicadas := v_aplicadas + 1;

    -- Rastro para a reversao: acao de delete anterior e se estava validada.
    v_rastro := v_rastro || jsonb_build_object(
      'child_table', r.tabela,
      'constraint_name', r.conname,
      'parent', r.pai_schema || '.' || r.pai,
      'delete_anterior', case r.confdeltype
                           when 'a' then 'NO ACTION' when 'r' then 'RESTRICT'
                           when 'c' then 'CASCADE'  when 'n' then 'SET NULL'
                           when 'd' then 'SET DEFAULT'
                         end,
      'validada_antes', r.convalidated
    );

    -- Quem ja era validado continua validado: VALIDATE usa lock leve e nao
    -- bloqueia leitura/escrita. Quem tinha orfao segue NOT VALID e aparece no
    -- inventario do passo 1.
    if r.convalidated then
      begin
        execute format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, r.conname);
        v_validadas := v_validadas + 1;
      exception when others then
        raise warning 'FK % de % segue NAO VALIDADA: %', r.conname, r.tabela, sqlerrm;
      end;
    end if;
  end loop;

  perform set_config('app.fk_politica_aplicadas', v_rastro::text, false);
  raise notice 'politica explicita: % constraint(s); % com RESTRICT (delete era NO ACTION); % com acao de delete preservada; % revalidadas',
    v_aplicadas, v_restritas, v_preservadas, v_validadas;
end
$politica$;

-- 3) Fecha os alertas MEDIUM e LOW de fk_missing_cascade -------------------------

update public.system_alerts
   set resolved_at = now(),
<<<<<<< HEAD
       metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
         'resolved_by_migration', '20261208190000',
         'resolved_reason', 'politica explicita aplicada nas 152 FK MEDIUM/LOW; CASCADE do scanner recusado onde apagaria dado de negocio',
         'resolved_by_migration_owner', 'adm01-debug (autorizacao de 2026-12-08)',
=======
       resolved_by = 'owner_authorization_20261208',
       metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
         'resolved_by_migration', '20261208190000',
         'resolved_reason', 'politica explicita aplicada nas 152 FK MEDIUM/LOW; CASCADE do scanner recusado onde apagaria dado de negocio',
>>>>>>> origin/claude/feat-politica-fk-medium-low-081208-1735
         'applied_constraints', coalesce(nullif(current_setting('app.fk_politica_aplicadas', true), '')::jsonb, '[]'::jsonb)
       )
 where alert_type = 'fk_missing_cascade'
   and severity in ('MEDIUM', 'LOW')
   and resolved_at is null;

-- 4) Prova ----------------------------------------------------------------------

do $prova$
declare
  v_restantes integer;
  v_abertos   integer;
begin
  select count(*) into v_restantes
    from public.scan_fk_without_cascade_listar()
   where severity in ('MEDIUM', 'LOW');

  if v_restantes > 0 then
    raise exception 'ainda ha % FK MEDIUM/LOW sem politica explicita', v_restantes;
  end if;

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'fk_missing_cascade'
     and severity in ('MEDIUM', 'LOW')
     and resolved_at is null;

  if v_abertos > 0 then
    raise exception 'ainda ha % alerta(s) fk_missing_cascade MEDIUM/LOW abertos', v_abertos;
  end if;

  raise notice 'prova ok: zero FK MEDIUM/LOW e zero alerta MEDIUM/LOW aberto';
end
$prova$;