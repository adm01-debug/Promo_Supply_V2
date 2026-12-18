-- ============================================================================
-- O alerta fk_missing_cascade parava de sugerir CASCADE para tudo.
--
-- A migration 20261206230000 (PR #849) agrupou o alerta e manteve o
-- suggested_sql que a funcao tinha desde julho/2026: ON DELETE CASCADE para
-- QUALQUER FK sem politica. Medido em producao em 06/12/2026, isso e' conselho
-- perigoso para as 87 FK de nivel HIGH:
--
--   pai             total  coluna NOT NULL  coluna aceita nulo
--   tenants            65               63                   2
--   organizations      22                0                  22
--
-- e NADA no projeto apaga tenant ou organization -- nem o app
-- (`grep -rE "from\(['\"](tenants|organizations)['\"]\)" src/ supabase/functions/`
-- cruzado com delete: zero) nem migration (`DELETE FROM tenants|organizations`:
-- zero arquivo). Ou seja: a exclusao que o CASCADE cobriria nunca acontece pelo
-- sistema. O que pode acontecer e' alguem apagar um tenant a mao no SQL Editor
-- -- e com CASCADE nas 65 FK isso apagaria os dados do tenant inteiro, em
-- silencio, sem erro nenhum.
--
-- A sugestao passa a depender do caso:
--
--   pai raiz (tenants, organizations, profiles, user_roles)
--       -> ON DELETE RESTRICT: a exclusao falha alto em vez de varrer o tenant.
--   coluna que aceita nulo, pai comum
--       -> ON DELETE SET NULL: o registro fica, perde o vinculo.
--   coluna obrigatoria, pai comum
--       -> ON DELETE CASCADE: linha de detalhe nao existe sem o pai.
--
-- ON UPDATE CASCADE continua em todos (trocar a chave do pai e' renomear, nao
-- excluir). Cada sugestao vem com o comentario do porque.
--
-- Duas mudancas a mais, ambas necessarias para a correcao chegar na tela:
--
--   1. a lista passa a devolver `coluna` e `coluna_obrigatoria`, que e' o dado
--      que sustenta a escolha (FK composta: obrigatoria so se TODAS as colunas
--      forem NOT NULL);
--   2. o dedupe de 7 dias passa a ignorar alerta ja resolvido
--      (`resolved_at is null`). Sem isso, resolver os 3 alertas de hoje -- que
--      carregam o CASCADE cego no metadata -- nao deixaria os novos aparecerem
--      antes de 13/12. Alerta resolvido nao deve bloquear um novo: e' a
--      semantica que os outros scanners desta base ja usam.
--
-- Os 3 alertas de hoje sao resolvidos no fim desta migration com o motivo
-- registrado, para a proxima rodada horaria recriar com o SQL certo.
--
-- A deteccao, a classificacao de gravidade e as assinaturas nao mudam.
-- Idempotente: CREATE OR REPLACE e UPDATE por alert_type. Termina com bloco DO
-- que reprova o apply se sobrar CASCADE sugerido para FK de pai raiz.
-- ============================================================================

drop function if exists public.scan_fk_without_cascade_listar();

create or replace function public.scan_fk_without_cascade_listar()
returns table(
  severity text,
  child_table text,
  constraint_name text,
  parent text,
  coluna text,
  coluna_obrigatoria boolean,
  delete_action text,
  update_action text,
  suggested_sql text
)
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
  SELECT
    CASE
      WHEN f.confdeltype = 'a' AND f.pai_raiz THEN 'HIGH'
      WHEN f.confdeltype = 'a' THEN 'MEDIUM'
      ELSE 'LOW'
    END,
    f.child_table,
    f.constraint_name,
    f.parent_schema || '.' || f.parent_table,
    f.child_cols,
    f.obrigatoria,
    f.del_action,
    f.upd_action,
    format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %I.%I ON DELETE %s ON UPDATE CASCADE;  -- %s',
      f.child_table, f.constraint_name, f.constraint_name,
      f.child_cols, f.parent_schema, f.parent_table,
      CASE
        WHEN f.pai_raiz        THEN 'RESTRICT'
        WHEN NOT f.obrigatoria THEN 'SET NULL'
        ELSE 'CASCADE'
      END,
      CASE
        WHEN f.pai_raiz THEN
          'pai raiz: a exclusao deve falhar alto, nao varrer os dados do tenant em silencio'
        WHEN NOT f.obrigatoria THEN
          'coluna aceita nulo: o registro fica e perde o vinculo'
        ELSE
          'coluna obrigatoria: linha de detalhe nao existe sem o pai'
      END
    )
  FROM (
    SELECT
      c.conname AS constraint_name,
      cl_child.relname AS child_table,
      cl_parent.relname AS parent_table,
      ns_parent.nspname AS parent_schema,
      c.confdeltype,
      c.confupdtype,
      cl_parent.relname = ANY(ARRAY['tenants','organizations','profiles','user_roles']) AS pai_raiz,
      CASE c.confdeltype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS del_action,
      CASE c.confupdtype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS upd_action,
      (SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
         FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS child_cols,
      -- FK composta so e' obrigatoria se TODAS as colunas forem NOT NULL.
      (SELECT bool_and(att.attnotnull)
         FROM unnest(c.conkey) AS u(attnum)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS obrigatoria
    FROM pg_constraint c
    JOIN pg_class cl_child ON cl_child.oid = c.conrelid
    JOIN pg_namespace ns_child ON ns_child.oid = cl_child.relnamespace
    JOIN pg_class cl_parent ON cl_parent.oid = c.confrelid
    JOIN pg_namespace ns_parent ON ns_parent.oid = cl_parent.relnamespace
    WHERE c.contype = 'f'
      AND ns_child.nspname = 'public'
      AND ns_parent.nspname NOT IN ('auth','storage','realtime','vault','supabase_functions')
  ) f
  WHERE f.confdeltype = 'a' OR f.confupdtype = 'a'
  ORDER BY 1, 2, 3;
$function$;

revoke all on function public.scan_fk_without_cascade_listar() from public;
grant execute on function public.scan_fk_without_cascade_listar() to authenticated, service_role;

-- O scanner acompanha: amostra com a coluna e a obrigatoriedade, dedupe que
-- ignora alerta resolvido, e o hint sem CASCADE cego.
create or replace function public.scan_fk_without_cascade()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_alerts_created integer := 0;
  rec RECORD;
  v_dedup_key text;
BEGIN
  FOR rec IN
    SELECT
      t.severity,
      count(*)::int AS total,
      jsonb_agg(
        jsonb_build_object(
          'child_table',        t.child_table,
          'constraint_name',    t.constraint_name,
          'parent',             t.parent,
          'coluna',             t.coluna,
          'coluna_obrigatoria', t.coluna_obrigatoria,
          'delete_action',      t.delete_action,
          'update_action',      t.update_action,
          'suggested_sql',      t.suggested_sql
        ) ORDER BY t.child_table, t.constraint_name
      ) FILTER (WHERE t.rn <= 20) AS amostra
    FROM (
      SELECT l.*,
             row_number() OVER (PARTITION BY l.severity
                                    ORDER BY l.child_table, l.constraint_name) AS rn
        FROM public.scan_fk_without_cascade_listar() l
    ) t
    GROUP BY t.severity
    ORDER BY CASE t.severity WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END
  LOOP
    v_dedup_key := 'fk_no_cascade:' || rec.severity;

    -- Alerta resolvido nao bloqueia um novo.
    IF EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.metadata->>'dedup_key' = v_dedup_key
         AND a.resolved_at IS NULL
         AND a.created_at > now() - interval '7 days'
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
    VALUES (
      'fk_missing_cascade',
      rec.severity,
      format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
      format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
             rec.total, rec.severity),
      jsonb_build_object(
        'dedup_key', v_dedup_key,
        'total', rec.total,
        'nivel', rec.severity,
        'amostra', coalesce(rec.amostra, '[]'::jsonb),
        'diagnostic_sql',
          format('SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = %L;', rec.severity),
        'hint', 'O suggested_sql de cada linha ja vem com a politica certa para aquele caso e o motivo no comentario: RESTRICT quando o pai e tenant/empresa/usuario (exclusao deve falhar alto, nao varrer o tenant), SET NULL quando a coluna aceita nulo, CASCADE so quando a coluna e obrigatoria. Rode um por vez, em migration. Nunca CASCADE em documento fiscal congelado.'
      )
    );
    v_alerts_created := v_alerts_created + 1;
  END LOOP;

  RETURN v_alerts_created;
END;
$function$;

-- Os 3 alertas abertos carregam o CASCADE cego no metadata: resolve com motivo
-- para a proxima rodada recriar com a sugestao certa.
update public.system_alerts
   set resolved_at = now(),
       metadata = metadata || jsonb_build_object(
         'resolution_reason',
         'metadata trazia ON DELETE CASCADE para todas as FK, inclusive 87 de pai raiz; recriado pela migration 20261206260000 com a politica certa por caso'
       )
 where alert_type = 'fk_missing_cascade'
   and resolved_at is null;

-- ============================================================================
-- PROVA: nenhuma FK de pai raiz pode sair com CASCADE sugerido, a coluna e a
-- obrigatoriedade tem de vir preenchidas, e o scanner tem de voltar a abrir os
-- alertas agora que os antigos estao resolvidos.
-- ============================================================================
do $prova$
declare
  v_raiz_cascade int;
  v_sem_coluna   int;
  v_criados      int;
  v_abertos      int;
  v_restrict     int;
  v_setnull      int;
  v_cascade      int;
begin
  select count(*) into v_raiz_cascade
    from public.scan_fk_without_cascade_listar() l
   where l.severity = 'HIGH' and l.suggested_sql like '%ON DELETE CASCADE%';
  if v_raiz_cascade > 0 then
    raise exception 'PROVA FALHOU | % FK de pai raiz ainda saem com CASCADE sugerido', v_raiz_cascade;
  end if;

  select count(*) into v_sem_coluna
    from public.scan_fk_without_cascade_listar() l
   where l.coluna is null or l.coluna_obrigatoria is null;
  if v_sem_coluna > 0 then
    raise exception 'PROVA FALHOU | % linhas sem coluna/obrigatoriedade', v_sem_coluna;
  end if;

  select
    count(*) filter (where suggested_sql like '%ON DELETE RESTRICT%'),
    count(*) filter (where suggested_sql like '%ON DELETE SET NULL%'),
    count(*) filter (where suggested_sql like '%ON DELETE CASCADE%')
    into v_restrict, v_setnull, v_cascade
    from public.scan_fk_without_cascade_listar();

  select public.scan_fk_without_cascade() into v_criados;

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'fk_missing_cascade' and resolved_at is null;

  if v_criados = 0 then
    raise exception 'PROVA FALHOU | o scanner nao recriou nenhum alerta depois de resolver os antigos';
  end if;
  if v_abertos > 3 then
    raise exception 'PROVA FALHOU | % alertas abertos, o teto e 3', v_abertos;
  end if;

  raise notice 'PROVA OK | sugestoes: % RESTRICT, % SET NULL, % CASCADE | % alerta(s) recriado(s), % aberto(s)',
    v_restrict, v_setnull, v_cascade, v_criados, v_abertos;
end $prova$;
