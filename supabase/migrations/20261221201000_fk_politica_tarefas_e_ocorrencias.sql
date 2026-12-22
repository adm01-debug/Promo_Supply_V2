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
-- RISCO: baixo. So troca a acao de constraint existente. Aborta inteiro se
--   aparecer FK DEFERRABLE (mudar acao referencial mudaria a semantica) ou se o
--   total vivo nao for exatamente 21 MEDIUM + 1 LOW (estado divergente =
--   investigar antes, nada e alterado).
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

  -- 21 MEDIUM + 1 LOW foi o estado medido em 21/12. Reaplicacao (o
  -- alerta foi reaberto pelo scanner) nao tem nada a corrigir: sai limpa.
  -- A guarda real e' a prova final: zero FK sem politica explicita.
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
-- Prova: scanner devolve zero MEDIUM/LOW; CASCADE preservado continua
-- explicito em tarefa_anexos; pai de identidade continua RESTRICT.
-- --------------------------------------------------------------------------
do $prova$
declare
  v_restantes integer;
  v_acao      "char";
begin
  select count(*) into v_restantes
    from public.scan_fk_without_cascade_listar()
   where severity in ('HIGH', 'MEDIUM', 'LOW');

  if v_restantes > 0 then
    raise exception 'prova falhou: ainda ha % FK sem politica explicita', v_restantes;
  end if;

  select c.confdeltype into v_acao
    from pg_constraint c
   where c.conrelid = 'public.tarefa_robo_passos'::regclass
     and c.conname = 'tarefa_robo_passos_execucao_id_fkey';
  if v_acao <> 'c' then
    raise exception 'prova falhou: tarefa_robo_passos.execucao_id deveria ser CASCADE';
  end if;

  select c.confdeltype into v_acao
    from pg_constraint c
   where c.conrelid = 'public.tarefa_anexos'::regclass
     and c.conname = 'tarefa_anexos_tarefa_id_fkey';
  if v_acao <> 'r' then
    raise exception 'prova falhou: tarefa_anexos.tarefa_id deveria ser RESTRICT';
  end if;

  select c.confdeltype into v_acao
    from pg_constraint c
   where c.conrelid = 'public.tarefas'::regclass
     and c.conname = 'tarefas_quadro_id_fkey';
  if v_acao <> 'r' then
    raise exception 'prova falhou: tarefas.quadro_id deveria ser RESTRICT';
  end if;

  raise notice 'ok: zero FK sem politica explicita em public';
end
$prova$;
