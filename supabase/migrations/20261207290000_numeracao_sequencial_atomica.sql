-- ============================================================================
-- Numeracao sequencial: o numero passa a ser garantido dentro do INSERT
-- ============================================================================
-- Achados IDX-01 e IDX-02.
--
-- IDX-01 (colisao 23505): o front chama public.generate_sequential_number por RPC
-- isolada e so depois faz o INSERT. O pg_advisory_xact_lock da funcao cai no
-- COMMIT da propria RPC; dois usuarios simultaneos leem o mesmo MAX+1 e o 2o
-- INSERT estoura a unique (tenant_id, numero) (sourcing_events: numero) com
-- erro 23505 cru, perdendo o que o usuario digitou. So pedidos tinha retry no
-- front. Em solicitacoes o gatilho assign_numero_solicitacao so preenchia
-- numero NULO e o front sempre envia o numero ja gerado, entao nunca rodava.
--
-- IDX-02 (fornecedores): a funcao le a coluna `numero`, que fornecedores nao
-- tem (so `codigo`). O RPC falhava com "column numero does not exist", o front
-- descartava o erro e caia no carimbo FOR-yyyyMMddHHmmss; dois cadastros no
-- mesmo segundo colidiam em uq_fornecedores_tenant_codigo.
--
-- Correcao, sem mexer no front:
--   1. generate_sequential_number('FOR','fornecedores') passa a ler `codigo`,
--      ignorando codigos que nao sejam FOR-<ate 9 digitos> (os carimbos
--      FOR-yyyyMMddHHmmss ja gravados estouram INTEGER e nao entram na conta).
--      Demais tabelas: comportamento identico ao anterior.
--   2. Gatilho BEFORE INSERT generico (assign_numero_sequencial) em solicitacoes,
--      pedidos, cotacoes, pagamentos, devolucoes, licitacoes, sourcing_events e
--      fornecedores. Ele chama o gerador DENTRO da transacao do INSERT (o lock
--      fica retido ate o COMMIT, serializando concorrentes) e so troca o numero
--      que o front mandou quando ele vem vazio ou JA EXISTE na tabela. Numero
--      livre enviado pelo chamador e respeitado. Quem perde a corrida espera o
--      commit do outro e recebe MAX+1 ja atualizado, em vez de 23505.
--   3. Em solicitacoes o gatilho trg_assign_numero_solicitacao e' substituido
--      pelo generico (a funcao assign_numero_solicitacao fica no banco, sem uso,
--      para o rollback).
--
-- Efeito para o usuario: o numero exibido continua sendo o que o INSERT devolve
-- (os hooks leem a linha retornada). Formato PREFIXO-000001 inalterado.
-- Risco aceito: INSERTs nessas tabelas passam a serializar ate o COMMIT por
-- tabela (lock por tabela+prefixo); ordens opostas de insert entre duas
-- transacoes longas poderiam gerar deadlock (o Postgres aborta uma das duas).
--
-- Idempotente. Reversao: supabase/rollbacks/20261207290000_revert_numeracao_sequencial_atomica.sql
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_sequential_number(prefix text, table_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  next_num INTEGER;
  result   TEXT;
  lock_key BIGINT;
  v_col    TEXT;
  v_pat    TEXT;
BEGIN
  -- Sanitiza table_name: apenas identificadores válidos (letra/digito/_)
  IF table_name !~ '^[a-zA-Z_][a-zA-Z0-9_]*$' THEN
    RAISE EXCEPTION 'invalid table_name: %', table_name;
  END IF;
  IF prefix IS NULL OR length(prefix) = 0 OR length(prefix) > 16 THEN
    RAISE EXCEPTION 'invalid prefix';
  END IF;

  -- Advisory lock por tabela+prefix — serializa somente geradores concorrentes
  -- da MESMA sequência lógica. Liberado no COMMIT/ROLLBACK.
  lock_key := hashtextextended(table_name || '|' || prefix, 42);
  PERFORM pg_advisory_xact_lock(lock_key);

  -- fornecedores guarda o codigo em `codigo` (nao tem `numero`) e ja tem codigos
  -- carimbados FOR-yyyyMMddHHmmss: so contam os de ate 9 digitos, ancorados.
  IF table_name = 'fornecedores' THEN
    v_col := 'codigo';
    v_pat := '^' || prefix || '-(\d{1,9})$';
  ELSE
    v_col := 'numero';
    v_pat := prefix || '-(\d+)';
  END IF;

  EXECUTE format(
    'SELECT COALESCE(MAX(CAST(SUBSTRING(%I FROM %L) AS INTEGER)), 0) + 1 FROM public.%I',
    v_col, v_pat, table_name
  ) INTO next_num;

  result := prefix || '-' || LPAD(next_num::TEXT, 6, '0');
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.assign_numero_sequencial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_prefixo text := TG_ARGV[0];
  v_coluna  text := COALESCE(TG_ARGV[1], 'numero');
  v_atual   text := to_jsonb(NEW) ->> COALESCE(TG_ARGV[1], 'numero');
  v_proximo text;
  v_ocupado boolean := false;
BEGIN
  -- Gera primeiro: o advisory lock da funcao fica retido ate o COMMIT deste INSERT.
  v_proximo := public.generate_sequential_number(v_prefixo, TG_TABLE_NAME);

  IF v_atual IS NOT NULL AND btrim(v_atual) <> '' THEN
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I WHERE %I = $1)',
                   TG_TABLE_SCHEMA, TG_TABLE_NAME, v_coluna)
      INTO v_ocupado USING v_atual;
  END IF;

  IF v_atual IS NULL OR btrim(v_atual) = '' OR v_ocupado THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object(v_coluna, v_proximo));
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.assign_numero_sequencial() IS
  'BEFORE INSERT: preenche numero (ou codigo, TG_ARGV[1]) com PREFIXO-NNNNNN dentro da transacao do INSERT quando vem vazio ou ja existe. O advisory lock de generate_sequential_number fica ate o COMMIT, o que elimina o 23505 por corrida entre RPC e INSERT.';

REVOKE ALL ON FUNCTION public.assign_numero_sequencial() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_assign_numero_solicitacao ON public.solicitacoes;

DO $mig$
DECLARE
  alvos text[][] := ARRAY[
    ['solicitacoes',   'SOL', 'numero'],
    ['pedidos',        'PED', 'numero'],
    ['cotacoes',       'COT', 'numero'],
    ['pagamentos',     'PAG', 'numero'],
    ['devolucoes',     'DEV', 'numero'],
    ['licitacoes',     'LIC', 'numero'],
    ['sourcing_events','SRC', 'numero'],
    ['fornecedores',   'FOR', 'codigo']
  ];
  i int;
BEGIN
  FOR i IN 1 .. array_length(alvos, 1) LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_assign_numero_sequencial ON public.%I', alvos[i][1]);
    EXECUTE format(
      'CREATE TRIGGER trg_assign_numero_sequencial BEFORE INSERT ON public.%I '
      'FOR EACH ROW EXECUTE FUNCTION public.assign_numero_sequencial(%L, %L)',
      alvos[i][1], alvos[i][2], alvos[i][3]);
  END LOOP;
END
$mig$;

-- Prova: o que a migration prometeu existe; senao, aborta.
DO $prova$
DECLARE
  t text;
  n int;
BEGIN
  IF pg_get_functiondef('public.generate_sequential_number(text,text)'::regprocedure) NOT LIKE '%''codigo''%' THEN
    RAISE EXCEPTION 'generate_sequential_number nao trata fornecedores.codigo';
  END IF;
  IF to_regprocedure('public.assign_numero_sequencial()') IS NULL THEN
    RAISE EXCEPTION 'assign_numero_sequencial ausente';
  END IF;
  FOREACH t IN ARRAY ARRAY['solicitacoes','pedidos','cotacoes','pagamentos','devolucoes','licitacoes','sourcing_events','fornecedores'] LOOP
    SELECT count(*) INTO n FROM pg_trigger
     WHERE tgrelid = ('public.' || t)::regclass
       AND tgname = 'trg_assign_numero_sequencial'
       AND tgenabled <> 'D' AND NOT tgisinternal
       AND (tgtype & 1) = 1 AND (tgtype & 2) = 2 AND (tgtype & 4) = 4;  -- ROW, BEFORE, INSERT
    IF n <> 1 THEN
      RAISE EXCEPTION 'gatilho trg_assign_numero_sequencial ausente em %', t;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_assign_numero_solicitacao' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'gatilho antigo trg_assign_numero_solicitacao ainda existe';
  END IF;
  RAISE NOTICE 'numeracao_sequencial_atomica: 8 gatilhos + gerador de fornecedores OK';
END
$prova$;
