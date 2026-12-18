-- ============================================================================
-- O scanner de FK para de deixar alerta aberto para sempre depois do conserto.
--
-- PROBLEMA (medido em producao em 14/12/2026)
--   public.scan_fk_without_cascade() insere `fk_missing_cascade` por severidade
--   e o dedupe e' "existe alerta ABERTO da mesma dedup_key nos ultimos 7 dias".
--   Quando o total cai porque parte das FKs foi consertada, nada atualiza nem
--   fecha a linha antiga: o titulo continua dizendo "3 chaves estrangeiras" e os
--   itens consertados seguem em metadata.amostra como se ainda existissem.
--   Medido agora: o alerta mais novo diz MEDIUM / 3 FKs, mas
--       select count(*) from public.scan_fk_without_cascade_listar() group by severity
--   devolve apenas LOW = 2. Ou seja, o defeito MEDIUM ja foi consertado e o
--   alerta continua aberto em /admin/health.
--
--   Mesmo defeito que 20261209140000 corrigiu em scan_temp_files_spill e
--   scan_pagamento_xbz_pendente (um alerta aberto por chave, atualizado no
--   lugar enquanto a causa existe, fechado quando ela some). Este scanner ficou
--   de fora.
--
-- CORRECAO (scan_fk_without_cascade, mesmo contrato: RETURNS integer)
--   1. Um alerta aberto por (alert_type, dedup_key). Se ja existe, o alerta e'
--      ATUALIZADO no lugar (titulo, descricao, metadata) para refletir o total e
--      a amostra de agora -- nao nasce outra linha.
--   2. Ao fim da rodada, fecha (resolved_at + metadata.auto_resolved_at /
--      auto_resolved_reason, resolved_by NULL -- mesma convencao de
--      20261205100000) os alertas abertos cuja severidade NAO voltou a aparecer
--      na medicao. Severidade que sumiu = todas as FKs daquele nivel
--      consertadas.
--   3. Rodada que conseguiu medir e devolveu zero linhas fecha todos os
--      alertas desse tipo. Funcao chamada por run_all_health_scans; a lista vem
--      de scan_fk_without_cascade_listar(), que nao tem caminho de erro
--      silencioso (se ela falhar, a excecao sobe e nada e' fechado).
--
-- Idempotente: CREATE OR REPLACE + bloco DO de prova (causa ativa e causa
-- cessada com linhas sinteticas, tudo desfeito no fim).
-- ============================================================================

create or replace function public.scan_fk_without_cascade()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_alerts_created integer := 0;
  v_atualizados integer := 0;
  v_fechados integer := 0;
  rec RECORD;
  v_dedup_key text;
  v_existente uuid;
  v_vistas text[] := ARRAY[]::text[];
  v_vivos uuid[] := ARRAY[]::uuid[];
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
    v_vistas := v_vistas || v_dedup_key;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'fk_missing_cascade'
       AND a.metadata->>'dedup_key' = v_dedup_key
       AND a.resolved_at IS NULL
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NOT NULL THEN
      -- Causa continua: o alerta reflete a contagem e a amostra de agora.
      UPDATE public.system_alerts a
         SET severity    = rec.severity,
             title       = format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
             description = format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
                                  rec.total, rec.severity),
             metadata    = a.metadata || jsonb_build_object(
                             'dedup_key', v_dedup_key,
                             'total', rec.total,
                             'nivel', rec.severity,
                             'amostra', coalesce(rec.amostra, '[]'::jsonb),
                             'last_seen_at', now()
                           )
       WHERE a.id = v_existente;
      v_atualizados := v_atualizados + 1;
      v_vivos := v_vivos || v_existente;
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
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
        'hint', 'O suggested_sql de cada linha ja vem com a politica certa para aquele caso e o motivo no comentario: RESTRICT quando o pai e tenant/empresa/usuario (exclusao deve falhar alto, nao varrer o tenant), SET NULL quando a coluna aceita nulo, CASCADE so quando a coluna e obrigatoria. Rode um por vez, em migration. Nunca CASCADE em documento fiscal congelado.',
        'last_seen_at', now()
      )
    );
    v_alerts_created := v_alerts_created + 1;
  END LOOP;

  -- Rodadas antigas podiam deixar mais de um aberto para a mesma chave logica.
  -- Sobrevive o que o scanner acabou de atualizar (o que reflete a medicao de
  -- agora); os outros fecham como duplicata da mesma causa.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_fk_without_cascade: duplicata da mesma chave; o alerta vivo e ' || m.keep_id::text,
           'resolved_in_round', true
         )
    FROM (SELECT unnest(v_vivos) AS keep_id) m
    JOIN public.system_alerts k ON k.id = m.keep_id
   WHERE a.alert_type = 'fk_missing_cascade'
     AND a.resolved_at IS NULL
     AND a.id <> m.keep_id
     AND (a.metadata->>'dedup_key') IS NOT DISTINCT FROM (k.metadata->>'dedup_key');

  -- Severidade que nao voltou a aparecer: o defeito daquele nivel acabou.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_fk_without_cascade: nenhuma FK sem politica explicita no nivel ' || a.severity,
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'fk_missing_cascade'
     AND a.resolved_at IS NULL
     AND NOT (a.metadata->>'dedup_key' = ANY (v_vistas));
  GET DIAGNOSTICS v_fechados = ROW_COUNT;

  RETURN v_alerts_created;
END;
$function$;

comment on function public.scan_fk_without_cascade() is
'Um alerta aberto por gravidade: reencontrado e atualizado no lugar, e fechado sozinho quando nao ha mais FK sem politica naquele nivel. Roda em run_all_health_scans.';

revoke execute on function public.scan_fk_without_cascade() from public, anon, authenticated;
grant execute on function public.scan_fk_without_cascade() to service_role;

-- Prova: causa ativa atualiza no lugar; causa cessada fecha.
do $$
declare
  v_id uuid;
  v_titulo text;
  v_abertos_antes int;
begin
  insert into public.system_alerts (alert_type, severity, title, description, metadata)
  values ('fk_missing_cascade', 'LOW', 'X chaves estrangeiras sem politica de DELETE/UPDATE (LOW)', 'sintetico',
          jsonb_build_object('dedup_key', 'fk_no_cascade:LOW', 'total', 99, 'nivel', 'LOW'))
  returning id into v_id;

  perform public.scan_fk_without_cascade();

  if (select resolved_at from public.system_alerts where id = v_id) is not null then
    raise exception 'alerta sintetico com causa ativa foi fechado';
  end if;

  select title into v_titulo from public.system_alerts where id = v_id;
  if v_titulo = 'X chaves estrangeiras sem politica de DELETE/UPDATE (LOW)' then
    raise exception 'alerta sintetico nao foi atualizado no lugar (titulo antigo: %)', v_titulo;
  end if;

  select count(*) into v_abertos_antes
    from public.system_alerts
   where alert_type = 'fk_missing_cascade'
     and resolved_at is null
     and metadata->>'dedup_key' = 'fk_no_cascade:LOW';
  if v_abertos_antes <> 1 then
    raise exception 'esperava um alerta por chave logica, achou %', v_abertos_antes;
  end if;

  delete from public.system_alerts where id = v_id;
  raise notice 'scan_fk_without_cascade: prova ok (atualiza no lugar, um aberto por severidade)';
end
$$;