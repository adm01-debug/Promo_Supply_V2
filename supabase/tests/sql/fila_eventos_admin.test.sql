-- Provas da migration 20261220090000 (fila de eventos visivel para o admin).
-- Roda em Postgres descartavel: ver fila_eventos_admin.sh.
\set ON_ERROR_STOP on

-- Cenario: um admin, um nao-admin, um destino e tres entregas (pendente, erro, morto).
INSERT INTO public.profiles (user_id, tenant_id)
VALUES ('11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
       ('22222222-2222-2222-2222-222222222222', '99999999-9999-9999-9999-999999999999');
INSERT INTO public.user_roles (user_id, role)
VALUES ('11111111-1111-1111-1111-111111111111', 'admin'),
       ('22222222-2222-2222-2222-222222222222', 'buyer');

INSERT INTO public.evento_destinos (nome, url, segredo_env, ativo)
VALUES ('teste_destino', 'https://exemplo.test/eventos', 'PROMO_EVENTOS_TESTE', true)
ON CONFLICT (nome) DO UPDATE SET ativo = true;

INSERT INTO public.outbox (evento_id, tipo, origem, ocorrido_em, ids, dados, chave_unica)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'teste.um', 'supply', now() - interval '2 hours', '{}', '{}', 'k1'),
       ('aaaaaaaa-0000-0000-0000-000000000002', 'teste.dois', 'supply', now() - interval '1 hour', '{}', '{}', 'k2'),
       ('aaaaaaaa-0000-0000-0000-000000000003', 'teste.tres', 'supply', now() - interval '30 minutes', '{}', '{}', 'k3');

INSERT INTO public.outbox_entregas (evento_id, destino, status, tentativas, proxima_tentativa_em, ultimo_erro)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'teste_destino', 'morto', 5, now() - interval '90 minutes', 'HTTP 500'),
       ('aaaaaaaa-0000-0000-0000-000000000002', 'teste_destino', 'erro', 2, now() - interval '20 minutes', 'timeout'),
       ('aaaaaaaa-0000-0000-0000-000000000003', 'teste_destino', 'pendente', 0, now() + interval '1 minute', NULL);

DO $t$
DECLARE
  v_destino text; v_pend bigint; v_erro bigint; v_mortos bigint; v_n int; v_r jsonb; v_status text;
BEGIN
  -- 1) admin ve a saude da fila
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  SELECT destino, pendentes, com_erro, mortos INTO v_destino, v_pend, v_erro, v_mortos
    FROM public.admin_fila_eventos_saude() WHERE destino = 'teste_destino';
  IF v_destino IS NULL THEN RAISE EXCEPTION '1) admin nao recebeu o destino na saude da fila'; END IF;
  IF v_pend <> 1 OR v_erro <> 1 OR v_mortos <> 1 THEN
    RAISE EXCEPTION '1) contagem errada: pendentes=% com_erro=% mortos=%', v_pend, v_erro, v_mortos;
  END IF;

  -- 2) nao-admin leva 42501 (fail-closed)
  PERFORM set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  BEGIN
    PERFORM * FROM public.admin_fila_eventos_saude();
    RAISE EXCEPTION '2) comprador conseguiu ler a fila de eventos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3) sem sessao tambem leva 42501
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
    PERFORM * FROM public.admin_fila_eventos_travadas(10);
    RAISE EXCEPTION '3) sem sessao conseguiu listar as travadas';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 4) travadas: morto primeiro, pendente no futuro fica de fora
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  SELECT count(*) INTO v_n FROM public.admin_fila_eventos_travadas(50);
  IF v_n <> 2 THEN RAISE EXCEPTION '4) esperava 2 travadas (morto + erro), veio %', v_n; END IF;
  SELECT status INTO v_status FROM public.admin_fila_eventos_travadas(50) LIMIT 1;
  IF v_status <> 'morto' THEN RAISE EXCEPTION '4) morto deveria vir primeiro, veio %', v_status; END IF;

  -- 5) limite e preso entre 1 e 200
  SELECT count(*) INTO v_n FROM public.admin_fila_eventos_travadas(0);
  IF v_n <> 1 THEN RAISE EXCEPTION '5) limite 0 deveria virar 1, veio %', v_n; END IF;

  -- 6) reenfileirar devolve para pendente, zera tentativas e grava auditoria
  v_r := public.admin_fila_eventos_reenfileirar('aaaaaaaa-0000-0000-0000-000000000001', 'teste_destino');
  IF NOT (v_r->>'reenfileirado')::boolean THEN RAISE EXCEPTION '6) nao reenfileirou o morto'; END IF;
  IF (v_r->>'status_anterior') <> 'morto' THEN RAISE EXCEPTION '6) status_anterior errado: %', v_r; END IF;
  SELECT status, tentativas INTO v_status, v_n FROM public.outbox_entregas
   WHERE evento_id = 'aaaaaaaa-0000-0000-0000-000000000001' AND destino = 'teste_destino';
  IF v_status <> 'pendente' OR v_n <> 0 THEN
    RAISE EXCEPTION '6) entrega nao voltou para pendente: status=% tentativas=%', v_status, v_n;
  END IF;
  SELECT count(*) INTO v_n FROM public.audit_logs
   WHERE entity_id = 'aaaaaaaa-0000-0000-0000-000000000001' AND action_type = 'update';
  IF v_n <> 1 THEN RAISE EXCEPTION '6) auditoria do reenfileiramento nao gravou (n=%)', v_n; END IF;

  -- 7) entrega ja entregue nao e tocada
  UPDATE public.outbox_entregas SET status = 'entregue', entregue_em = now()
   WHERE evento_id = 'aaaaaaaa-0000-0000-0000-000000000002';
  v_r := public.admin_fila_eventos_reenfileirar('aaaaaaaa-0000-0000-0000-000000000002', 'teste_destino');
  IF (v_r->>'reenfileirado')::boolean THEN RAISE EXCEPTION '7) reenfileirou entrega ja entregue'; END IF;
  SELECT status INTO v_status FROM public.outbox_entregas
   WHERE evento_id = 'aaaaaaaa-0000-0000-0000-000000000002' AND destino = 'teste_destino';
  IF v_status <> 'entregue' THEN RAISE EXCEPTION '7) status da entregue mudou para %', v_status; END IF;

  -- 8) evento inexistente da erro de dado, nao 500 silencioso
  BEGIN
    PERFORM public.admin_fila_eventos_reenfileirar('aaaaaaaa-0000-0000-0000-00000000dead', 'teste_destino');
    RAISE EXCEPTION '8) aceitou evento inexistente';
  EXCEPTION WHEN invalid_parameter_value OR data_exception THEN NULL;
  END;

  -- 9) nao-admin nao reenfileira
  PERFORM set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  BEGIN
    PERFORM public.admin_fila_eventos_reenfileirar('aaaaaaaa-0000-0000-0000-000000000003', 'teste_destino');
    RAISE EXCEPTION '9) comprador reenfileirou evento';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  RAISE NOTICE 'fila do kit: 9 provas OK';
END $t$;

-- integration_outbox legada
INSERT INTO public.integration_outbox (id, tenant_id, target, endpoint, payload, status, retries, last_error)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', '99999999-9999-9999-9999-999999999999', 'zapp',
        'https://exemplo.test/zapp', '{"a":1}', 'dead', 7, 'HTTP 502'),
       ('bbbbbbbb-0000-0000-0000-000000000002', '88888888-8888-8888-8888-888888888888', 'zapp',
        'https://exemplo.test/zapp', '{"a":2}', 'dead', 7, 'HTTP 502'),
       ('bbbbbbbb-0000-0000-0000-000000000003', '99999999-9999-9999-9999-999999999999', 'zapp',
        'https://exemplo.test/zapp', '{"a":3}', 'delivered', 0, NULL);

DO $t$
DECLARE v_r jsonb; v_status text; v_retries int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

  -- 10) morto do proprio grupo volta para pending com retries zerado
  v_r := public.admin_outbox_reenfileirar('bbbbbbbb-0000-0000-0000-000000000001');
  IF NOT (v_r->>'reenfileirado')::boolean THEN RAISE EXCEPTION '10) nao reenfileirou o dead'; END IF;
  SELECT status, retries INTO v_status, v_retries FROM public.integration_outbox
   WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
  IF v_status <> 'pending' OR v_retries <> 0 THEN
    RAISE EXCEPTION '10) status=% retries=%', v_status, v_retries;
  END IF;

  -- 11) evento de outro grupo e recusado (mesmo recorte da policy de leitura)
  BEGIN
    PERFORM public.admin_outbox_reenfileirar('bbbbbbbb-0000-0000-0000-000000000002');
    RAISE EXCEPTION '11) reenfileirou evento de outro grupo';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 12) delivered nao e tocado
  v_r := public.admin_outbox_reenfileirar('bbbbbbbb-0000-0000-0000-000000000003');
  IF (v_r->>'reenfileirado')::boolean THEN RAISE EXCEPTION '12) reenfileirou evento ja entregue'; END IF;

  RAISE NOTICE 'integration_outbox: 3 provas OK';
END $t$;

-- 13) EXECUTE: anon nao chama nenhuma das 4; authenticated chama as 4.
DO $t$
DECLARE v_fn text; v_n int := 0;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.admin_fila_eventos_saude()',
    'public.admin_fila_eventos_travadas(integer)',
    'public.admin_fila_eventos_reenfileirar(uuid, text)',
    'public.admin_outbox_reenfileirar(uuid)'
  ] LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION '13) anon ainda pode executar %', v_fn;
    END IF;
    IF NOT has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION '13) authenticated nao pode executar %', v_fn;
    END IF;
    v_n := v_n + 1;
  END LOOP;
  IF v_n <> 4 THEN RAISE EXCEPTION '13) conferiu % funcoes, esperava 4', v_n; END IF;
  RAISE NOTICE 'grants: 4 funcoes OK';
END $t$;

-- 14) Baseline de SECURITY DEFINER tem as 4 assinaturas.
DO $t$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM public.security_definer_baseline
   WHERE function_name IN ('admin_fila_eventos_saude', 'admin_fila_eventos_travadas',
                           'admin_fila_eventos_reenfileirar', 'admin_outbox_reenfileirar');
  IF v_n <> 4 THEN RAISE EXCEPTION '14) baseline tem % das 4 funcoes', v_n; END IF;
  RAISE NOTICE 'baseline: OK';
END $t$;

-- 15) A view saiu do lint ALTA: security_invoker ligado.
DO $t$
DECLARE v_opts text;
BEGIN
  SELECT array_to_string(c.reloptions, ',') INTO v_opts
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'evento_fila_saude';
  IF coalesce(v_opts, '') NOT LIKE '%security_invoker=on%' THEN
    RAISE EXCEPTION '15) evento_fila_saude sem security_invoker (opcoes: %)', coalesce(v_opts, '<nenhuma>');
  END IF;
  RAISE NOTICE 'evento_fila_saude: security_invoker OK';
END $t$;
