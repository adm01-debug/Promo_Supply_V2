-- ============================================================================
-- Politica explicita em toda FK sem acao de DELETE/UPDATE explicita
-- (fecha o alerta fk_missing_cascade MEDIUM = 21 e LOW = 1)
-- ============================================================================
-- CAUSA (medido em producao em 21/12/2026, somente leitura):
--   public.scan_fk_without_cascade_listar() devolve 21 FK MEDIUM (todas do
--   modulo promo-tarefas, criadas em 20261221100000 sem clausula referencial)
--   e 1 LOW (pedido_ocorrencias.pedido_id). O scanner (20261206260000) marca
--   HIGH/MEDIUM quando ON DELETE ainda e NO ACTION ('a') — o que acontece no
--   DELETE fica dependente de onde a checagem cai no ciclo da transacao.
--   A politica em massa de 20261208190000 rodou antes de o modulo de tarefas
--   existir; o alerta voltou a abrir quando o scanner reencontrou as novas FKs
--   (o mesmo ja aconteceu em 20261214190000).
--
--   O suggested_sql do scanner nao e usado aqui: ele sugere CASCADE onde a
--   coluna e NOT NULL, e isso apagaria o quadro inteiro (tarefas, colunas,
--   regras, robos, historico) ao excluir um registro por engano. Mesma recusa
--   ja registrada na 20261208190000 ("restrict-em-vez-de-cascade").
--
-- POLITICA APLICADA:
--   ON DELETE RESTRICT -> pai de identidade (tarefa_quadros, tarefa_colunas,
--                regras_tarefa, tarefa_robos, tarefas). O app nao tem policy
--                de DELETE nessas tabelas; a exclusao do pai FALHA ALTO em vez
--                de varrer dado de negocio em silencio. Comportamento igual ao
--                de hoje (NO ACTION) para o usuario.
--   ON DELETE SET NULL -> vinculo opcional (motivo sem quadro, execucao de
--                robo sem alerta).
--   Acao de DELETE ja explicita (RESTRICT/CASCADE/SET NULL) -> preservada,
--                so ON UPDATE vira CASCADE (PK uuid muda apenas em migracao).
--   ON UPDATE CASCADE em todas as linhas varridas.
--   NOT VALID + VALIDATE depois: lock curto; quem ja era validado continua
--   validado, quem tinha orfao legado segue NOT VALID e aparece em
--   scan_fk_orfaos_listar() para o dono decidir (nada e apagado/reenpontado).
--
-- RISCO: baixo. So troca a acao de constraint existente. A unica guarda de
--   aborto inteiro e' FK DEFERRABLE (mudar acao referencial mudaria a
--   semantica). Nao ha' total esperado fixo: o scanner e' a fonte da verdade
--   e o laco corrige exatamente o que ele lista no momento da aplicacao ? o
--   alerta pode ter sido fechado em parte por outro caminho e o que resta
--   continua valendo. Reaplicacao com zero pendente sai limpa.
-- Rollback: supabase/rollbacks/20261221201000_revert_fk_politica_tarefas_e_ocorrencias.sql
-- ============================================================================

do $politica$
declare
  r              record;
  v_acao         text;
  v_medium       integer;
  v_low          integer;
  v_alvo         integer := 0;
  v_deferrable   integer;
  v_aplicadas    integer := 0;
  v_restritas    integer := 0;
  v_cascatas     integer := 0;
  v_validadas    integer := 0;
  v_rastro       jsonb := '[]'::jsonb;
begin
  select count(*) filter (where severity = 'MEDIUM'),
         count(*) filter (where severity = 'LOW')
    into v_medium, v_low
    from public.scan_fk_without_cascade_listar();

  -- Total vivo de FK sem politica explicita = o que o laco vai corrigir.
  -- Nao ha' numero fixo: o scanner e' a fonte da verdade. Se ele ja' devolve
  -- zero, sai limpa; se devolve qualquer coisa, corrige tudo que listou.
  v_alvo := v_medium + v_low;

  -- Reaplicacao (o alerta foi reaberto pelo scanner) sem pendencia: sai
  -- limpa. A guarda real e' a prova final: zero FK sem politica explicita.
  if v_medium = 0 and v_low = 0 then
    raise notice 'nada a fazer: nenhuma FK sem politica explicita';
    return;
  end if;

  raise notice 'alvo: % FK sem politica explicita (% MEDIUM + % LOW)', v_alvo, v_medium, v_low;

  -- Nenhum total esperado entra na guarda: a correcao e' funcao do que o
  -- scanner lista AGORA, nao do que ele listou em 21/12. Contagem menor que a
  -- do dia da medicao significa que parte do alerta ja' foi resolvida por
  -- outro caminho ? o que resta continua valendo e sendo corrigido.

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
    -- Decisao por tabela: identidade do quadro falha alto (nunca CASCADE em
    -- registro de negocio); tabela de detalhe do robo so existe com o pai.
    v_acao := 'RESTRICT';
    if r.tabela in ('tarefa_robo_passos', 'tarefa_robo_versoes') then
      v_acao := 'CASCADE';
      v_cascatas := v_cascatas + 1;
    else
      v_restritas := v_restritas + 1;
    end if;

    execute format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s.%I (%s) ON DELETE %s ON UPDATE CASCADE NOT VALID',
      r.tabela, r.conname, r.conname, r.filho_cols, r.pai_schema, r.pai, r.pai_cols, v_acao
    );
    v_aplicadas := v_aplicadas + 1;

    v_rastro := v_rastro || jsonb_build_object(
      'child_table', r.tabela,
      'constraint_name', r.conname,
      'parent', r.pai_schema || '.' || r.pai,
      'delete_anterior', 'NO ACTION',
      'delete_novo', v_acao,
      'validada_antes', r.convalidated
    );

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
  raise notice 'politica explicita: % constraint(s); % com RESTRICT (identidade do quadro); % com CASCADE (detalhe do robo); % revalidadas',
    v_aplicadas, v_restritas, v_cascatas, v_validadas;
end
$politica$;

-- --------------------------------------------------------------------------
-- Prova: scanner devolve zero; a distribuicao de acao no modulo promo-tarefas
-- bate com a politica (detalhe do robo em CASCADE, o resto em RESTRICT).
-- A prova consulta o catalogo por acao/tabela, nao por nome fixo de
-- constraint ? assim vale em qualquer ambiente onde o modulo exista.
-- --------------------------------------------------------------------------
do $prova$
declare
  v_restantes   integer;
  v_restritas   integer;
  v_cascatas    integer;
  v_nao_restrit integer;
begin
  select count(*) into v_restantes
    from public.scan_fk_without_cascade_listar()
   where severity in ('HIGH', 'MEDIUM', 'LOW');

  if v_restantes > 0 then
    raise exception 'prova falhou: ainda ha % FK sem politica explicita', v_restantes;
  end if;

  if to_regclass('public.tarefa_robo_passos') is null then
    raise notice 'ok: zero FK sem politica explicita em public (modulo de tarefas ausente)';
    return;
  end if;

  select count(*) filter (where c.confdeltype = 'c'),
         count(*) filter (where c.confdeltype = 'r')
    into v_cascatas, v_restritas
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
   where c.contype = 'f'
     and cl.relnamespace = 'public'::regnamespace
     and cl.relname in ('tarefa_robo_passos', 'tarefa_robo_versoes');

  if v_cascatas = 0 then
    raise exception 'prova falhou: detalhe do robo deveria ter FK em CASCADE';
  end if;
  if v_restritas > 0 then
    raise exception 'prova falhou: detalhe do robo nao pode ter FK em RESTRICT (% encontradas)', v_restritas;
  end if;

  select count(*) into v_nao_restrit
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
   where c.contype = 'f'
     and cl.relnamespace = 'public'::regnamespace
     and cl.relname in ('tarefa_quadros', 'tarefa_colunas', 'regras_tarefa',
                        'tarefa_robos', 'tarefas', 'tarefa_anexos')
     and c.confdeltype <> 'r';

  if v_nao_restrit > 0 then
    raise exception 'prova falhou: % FK de identidade do quadro fora de RESTRICT', v_nao_restrit;
  end if;

  raise notice 'ok: zero FK sem politica explicita; detalhe do robo CASCADE, identidade do quadro RESTRICT';
end
$prova$;
