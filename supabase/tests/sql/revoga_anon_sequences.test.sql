-- Provas estruturais de 20261220120000.
\set ON_ERROR_STOP on

-- 1) anon nao tem mais nada nas 5 sequences nomeadas.
DO $$
DECLARE s text; p text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'public.audit_logs_sequencia_seq','public.checkpoint_snapshots_id_seq',
    'public.deadlock_snapshots_id_seq','public.temp_file_snapshots_id_seq',
    'public.wal_rate_snapshots_id_seq'] LOOP
    FOREACH p IN ARRAY ARRAY['USAGE','SELECT','UPDATE'] LOOP
      IF has_sequence_privilege('anon', s, p) THEN
        RAISE EXCEPTION 'prova 1 falhou: anon ainda tem % em %', p, s;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- 2) service_role continua podendo escrever (o INSERT real depende disto).
DO $$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'public.audit_logs_sequencia_seq','public.checkpoint_snapshots_id_seq',
    'public.deadlock_snapshots_id_seq','public.temp_file_snapshots_id_seq',
    'public.wal_rate_snapshots_id_seq'] LOOP
    IF NOT has_sequence_privilege('service_role', s, 'UPDATE') THEN
      RAISE EXCEPTION 'prova 2 falhou: service_role perdeu UPDATE em %', s;
    END IF;
  END LOOP;
END $$;

-- 3) A sequence de controle nao foi tocada: authenticated segue com USAGE.
DO $$
BEGIN
  IF NOT has_sequence_privilege('authenticated', 'public.controle_intocada_seq', 'USAGE') THEN
    RAISE EXCEPTION 'prova 3 falhou: o REVOKE varreu alem das 5 sequences nomeadas';
  END IF;
END $$;

-- 4) Nenhuma outra sequence de public ficou com anon (varredura do catalogo).
DO $$
DECLARE v_sobrou text;
BEGIN
  SELECT string_agg(c.relname, ', ')
    INTO v_sobrou
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relkind = 'S'
     AND (has_sequence_privilege('anon', c.oid, 'USAGE')
       OR has_sequence_privilege('anon', c.oid, 'SELECT')
       OR has_sequence_privilege('anon', c.oid, 'UPDATE'));
  IF v_sobrou IS NOT NULL THEN
    RAISE EXCEPTION 'prova 4 falhou: anon ainda alcanca sequences de public: %', v_sobrou;
  END IF;
END $$;

-- 5) Os dois comentarios de tabela sem produtor foram gravados.
DO $$
DECLARE t text; c text;
BEGIN
  FOREACH t IN ARRAY ARRAY['public.checkpoint_snapshots','public.wal_rate_snapshots'] LOOP
    SELECT obj_description(to_regclass(t), 'pg_class') INTO c;
    IF c IS NULL OR c NOT LIKE 'SEM PRODUTOR%' OR c NOT LIKE '%20261210020500%' THEN
      RAISE EXCEPTION 'prova 5 falhou: comentario de % nao explica a ausencia de produtor (%)', t, c;
    END IF;
  END LOOP;
END $$;

SELECT 'provas estruturais OK' AS resultado;
