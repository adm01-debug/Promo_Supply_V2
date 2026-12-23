CREATE OR REPLACE FUNCTION public.scan_fk_without_cascade()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
$function$
