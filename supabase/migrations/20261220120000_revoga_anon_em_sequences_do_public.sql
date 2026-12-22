-- ============================================================================
-- Revoga `anon` nas 5 sequences do schema `public` que ainda o carregavam, e
-- documenta as duas tabelas de snapshot que ficaram sem produtor.
--
-- MOTIVO
-- No snapshot de producao de 16/12/2026 (docs/contexto/supabase/grants.md na
-- branch `contexto`), `anon` nao tem privilegio em NENHUMA tabela de `public` --
-- o projeto ja revogou isso --, mas ainda aparece com `USAGE, SELECT, UPDATE`
-- em exatamente 5 sequences:
--
--   public.audit_logs_sequencia_seq
--   public.checkpoint_snapshots_id_seq
--   public.deadlock_snapshots_id_seq
--   public.temp_file_snapshots_id_seq
--   public.wal_rate_snapshots_id_seq
--
-- Sao restos do default do Supabase, anteriores a revogacao geral: as demais
-- sequences de `public` nao tem `anon`. `UPDATE` em sequence e o privilegio que
-- `setval()` exige, e a pior delas e a primeira: `audit_logs_sequencia_seq` e a
-- ancora da cadeia de hash de `public.audit_logs` (migration 20261126170000) --
-- rebobinar a sequence faria dois registros de auditoria disputarem a mesma
-- `sequencia`.
--
-- SEM EFEITO COLATERAL
-- Quem usa a sequence da auditoria e o trigger `audit_logs_encadear_hash()`,
-- que e SECURITY DEFINER e roda como dono (`service_role` no grant de EXECUTE),
-- nao como `anon`. As outras 4 sao preenchidas por `DEFAULT nextval(...)` em
-- INSERT de `service_role`. Nenhum caminho anonimo depende destes grants.
--
-- Idempotente: `REVOKE` repetido nao falha. Termina com bloco DO que reprova o
-- apply se sobrar qualquer privilegio de `anon` nas 5.
-- ============================================================================

REVOKE ALL ON SEQUENCE public.audit_logs_sequencia_seq      FROM anon;
REVOKE ALL ON SEQUENCE public.checkpoint_snapshots_id_seq   FROM anon;
REVOKE ALL ON SEQUENCE public.deadlock_snapshots_id_seq     FROM anon;
REVOKE ALL ON SEQUENCE public.temp_file_snapshots_id_seq    FROM anon;
REVOKE ALL ON SEQUENCE public.wal_rate_snapshots_id_seq     FROM anon;

-- Varredura: fecha tambem qualquer sequence criada em `public` DEPOIS do
-- snapshot de 17/12/2026 e antes deste apply, que teria nascido com `anon` pelo
-- privilegio padrao tratado logo abaixo. Nas demais sequences e no-op -- `anon`
-- ja nao as alcancava --, e nao mexe em `authenticated` nem `service_role`.
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- ---------------------------------------------------------------------------
-- PRIVILEGIO PADRAO: sem isto, o furo se reabre sozinho.
--
-- `grants.md` do snapshot de 17/12/2026 lista, em DEFAULT PRIVILEGES:
--   | public | postgres       | sequences | ... anon=rwU/postgres       |
--   | public | supabase_admin | sequences | ... anon=rwU/supabase_admin |
--
-- Ou seja: toda sequence NOVA criada em `public` por esses papeis nasce com
-- `anon` podendo SELECT e UPDATE (e `UPDATE` e o que `setval()` exige). Os 5
-- REVOKE acima so limpam o que ja existe; a proxima migration que criasse uma
-- tabela com `bigserial` traria o problema de volta. Note que o mesmo snapshot
-- mostra `| public | postgres | tables |` SEM anon -- o default errado e so o
-- de sequences.
--
-- `ALTER DEFAULT PRIVILEGES FOR ROLE <r>` exige ser membro de <r>. O apply roda
-- como `postgres`, entao esse e garantido; `supabase_admin` so e alterado se a
-- associacao existir, e o bloco de prova cobra `postgres` e apenas avisa sobre
-- o outro -- assim a migration nao quebra o deploy por falta de permissao.
-- ---------------------------------------------------------------------------

DO $padrao$
DECLARE
  v_role text;
BEGIN
  IF to_regrole('anon') IS NULL THEN
    RAISE NOTICE 'Role anon nao existe: nada a ajustar no privilegio padrao.';
    RETURN;
  END IF;

  FOREACH v_role IN ARRAY ARRAY['postgres', 'supabase_admin'] LOOP
    IF to_regrole(v_role) IS NULL THEN
      RAISE NOTICE 'Role % nao existe neste banco: pulando.', v_role;
      CONTINUE;
    END IF;
    IF NOT pg_has_role(current_user, v_role, 'USAGE') THEN
      RAISE NOTICE 'Sem associacao com %: privilegio padrao dele nao foi alterado.', v_role;
      CONTINUE;
    END IF;
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon',
      v_role
    );
    RAISE NOTICE 'Privilegio padrao de sequences revogado para anon em FOR ROLE %.', v_role;
  END LOOP;
END
$padrao$;

-- ---------------------------------------------------------------------------
-- Documenta as duas tabelas de snapshot que nao tem mais quem as escreva, para
-- que ninguem reconstrua cegamente o scanner que foi apagado de proposito.
-- `checkpoint_snapshots` e `wal_rate_snapshots` estao com 0 linhas porque
-- `scan_checkpoint_health()` e `scan_wal_generation_rate()` foram dropadas na
-- migration 20261210020500 (abriam alerta novo a cada chamada, sem dedupe).
-- As rotinas de limpeza (`cleanup-checkpoint-snapshots`,
-- `cleanup-wal-rate-snapshots-daily`) continuam agendadas e rodam sobre tabela
-- vazia. A decisao de dropar as tabelas e das rotinas e do dono.
-- ---------------------------------------------------------------------------

COMMENT ON TABLE public.checkpoint_snapshots IS
  'SEM PRODUTOR desde 10/12/2026: scan_checkpoint_health() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-checkpoint-snapshots roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao.';

COMMENT ON TABLE public.wal_rate_snapshots IS
  'SEM PRODUTOR desde 10/12/2026: scan_wal_generation_rate() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-wal-rate-snapshots-daily roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao.';

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_sequences text[] := ARRAY[
    'public.audit_logs_sequencia_seq',
    'public.checkpoint_snapshots_id_seq',
    'public.deadlock_snapshots_id_seq',
    'public.temp_file_snapshots_id_seq',
    'public.wal_rate_snapshots_id_seq'
  ];
  v_seq        text;
  v_priv       text;
  v_sobrou     text[] := ARRAY[]::text[];
  v_comentario text;
BEGIN
  IF to_regrole('anon') IS NULL THEN
    RAISE NOTICE 'Role anon nao existe neste banco: nada a revogar.';
  ELSE
    FOREACH v_seq IN ARRAY v_sequences LOOP
      IF to_regclass(v_seq) IS NULL THEN
        RAISE EXCEPTION 'Sequence % nao existe -- migration fora de ordem.', v_seq;
      END IF;
      FOREACH v_priv IN ARRAY ARRAY['USAGE', 'SELECT', 'UPDATE'] LOOP
        IF has_sequence_privilege('anon', v_seq, v_priv) THEN
          v_sobrou := v_sobrou || (v_seq || ':' || v_priv);
        END IF;
      END LOOP;
    END LOOP;

    IF array_length(v_sobrou, 1) IS NOT NULL THEN
      RAISE EXCEPTION 'anon ainda tem privilegio em sequence de public: %', array_to_string(v_sobrou, ', ');
    END IF;
  END IF;

  FOREACH v_seq IN ARRAY ARRAY['public.checkpoint_snapshots', 'public.wal_rate_snapshots'] LOOP
    SELECT obj_description(to_regclass(v_seq), 'pg_class') INTO v_comentario;
    IF v_comentario IS NULL OR v_comentario NOT LIKE 'SEM PRODUTOR%' THEN
      RAISE EXCEPTION 'Comentario de % nao foi gravado.', v_seq;
    END IF;
  END LOOP;

  -- Privilegio padrao: `postgres` nao pode mais deixar anon em sequence nova.
  IF to_regrole('anon') IS NOT NULL AND to_regrole('postgres') IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM pg_default_acl d
      JOIN pg_namespace n ON n.oid = d.defaclnamespace
      WHERE n.nspname = 'public'
        AND d.defaclobjtype = 'S'
        AND d.defaclrole = to_regrole('postgres')
        AND array_to_string(d.defaclacl, ',') LIKE '%anon=%'
    ) THEN
      RAISE EXCEPTION 'DEFAULT PRIVILEGES de sequences em public ainda dao privilegio a anon (FOR ROLE postgres): sequence nova nasceria furada.';
    END IF;
  END IF;

  RAISE NOTICE 'OK: anon sem privilegio nas 5 sequences de public; 2 tabelas sem produtor documentadas.';
END
$prova$;
