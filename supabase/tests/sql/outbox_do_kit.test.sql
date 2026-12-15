-- Prova da 20261215120000 no cluster descartavel montado por outbox_do_kit.sh.
-- Tudo aqui e' assertivo: qualquer desvio levanta excecao.
SET client_min_messages = warning;

DO $t$ DECLARE v_n int; BEGIN
  SELECT count(*) INTO v_n FROM public.evento_destinos d
   WHERE d.ativo AND 'compra.emitida' = ANY (d.tipos)
     AND d.nome = 'estoki'
     AND d.url = 'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox'
     AND d.segredo_env = 'PROMO_EVENTOS_ESTOKI';
  IF v_n <> 1 THEN RAISE EXCEPTION 'destino estoki errado (n=%)', v_n; END IF;

  SELECT count(*) INTO v_n FROM public.evento_destinos d
   WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)
     AND d.nome = 'finance'
     AND d.url = 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-inbox'
     AND d.segredo_env = 'PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE';
  IF v_n <> 1 THEN RAISE EXCEPTION 'destino finance errado (n=%)', v_n; END IF;
END $t$;

-- Emissores: nenhum escreve na integration_outbox legada e todos publicam pelo kit.
DO $t$ DECLARE v_legado text[]; v_kit int; BEGIN
  SELECT array_agg(p.proname) INTO v_legado
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('publicar_compra_emitida', 'registrar_pedido_pagamento',
                       'auto_create_pagamento_on_delivery')
     AND p.prosrc LIKE '%public.integration_outbox%';
  IF v_legado IS NOT NULL THEN
    RAISE EXCEPTION 'emissores ainda na integration_outbox: %', v_legado;
  END IF;

  -- Dois publicam (compra e pagamento); o gatilho de entrega so consulta a outbox.
  SELECT count(*) INTO v_kit FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('publicar_compra_emitida', 'registrar_pedido_pagamento')
     AND p.prosrc LIKE '%eventos_publicar%';
  IF v_kit <> 2 THEN RAISE EXCEPTION 'so % emissores publicam pelo kit (esperado 2)', v_kit; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'auto_create_pagamento_on_delivery'
                    AND p.prosrc LIKE '%public.outbox%') THEN
    RAISE EXCEPTION 'gatilho de entrega nao consulta a outbox';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.outbox LIMIT 0) THEN NULL; END IF;
END $t$;

-- Segredo do cron: gerado, 64 hex, e a RPC aceita exatamente ele.
DO $t$ DECLARE v_seg text; v_ok boolean; BEGIN
  SELECT decrypted_secret INTO v_seg FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron';
  IF v_seg IS NULL THEN RAISE EXCEPTION 'segredo promo_eventos_cron nao foi gerado'; END IF;
  IF length(v_seg) <> 64 OR v_seg !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'segredo do cron fora do formato esperado: %', length(v_seg);
  END IF;

  v_ok := public.eventos_despachante_autorizado(v_seg);
  IF v_ok IS NOT TRUE THEN RAISE EXCEPTION 'RPC recusou o segredo do cron'; END IF;

  v_ok := public.eventos_despachante_autorizado(
    (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key'));
  IF v_ok IS NOT TRUE THEN RAISE EXCEPTION 'RPC recusou o edge_invoke_service_key do Vault'; END IF;

  IF public.eventos_despachante_autorizado('nao-e-o-segredo-mas-tem-32-chars') THEN
    RAISE EXCEPTION 'RPC aceitou token invalido';
  END IF;
  IF public.eventos_despachante_autorizado('abc') THEN
    RAISE EXCEPTION 'RPC aceitou token curto';
  END IF;
  IF public.eventos_despachante_autorizado(NULL) THEN
    RAISE EXCEPTION 'RPC aceitou token nulo';
  END IF;
END $t$;

DO $t$ BEGIN
  IF has_function_privilege('anon', 'public.eventos_despachante_autorizado(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.eventos_despachante_autorizado(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'autorizacao executavel por anon/authenticated';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.eventos_despachante_autorizado(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role sem EXECUTE na autorizacao';
  END IF;
END $t$;

-- Fluxo real: compra.emitida cai na outbox, cria entrega para o estoki e a
-- segunda publicacao com a MESMA chave nao duplica nada.
DO $t$ DECLARE v_chave text; v_1 uuid; v_2 uuid; v_n int; v_dest text; BEGIN
  v_chave := 'compra.emitida:' || gen_random_uuid()::text;
  v_1 := public.eventos_publicar('compra.emitida', 'supply',
           '{"numero":"OC-TESTE"}'::jsonb, '{"supply_pedido_compra_id":"abc"}'::jsonb, v_chave);
  IF v_1 IS NULL THEN RAISE EXCEPTION 'eventos_publicar devolveu null com destino ativo'; END IF;

  v_2 := public.eventos_publicar('compra.emitida', 'supply',
           '{"numero":"OC-TESTE"}'::jsonb, '{"supply_pedido_compra_id":"abc"}'::jsonb, v_chave);
  IF v_2 <> v_1 THEN RAISE EXCEPTION 'chave repetida criou outro evento (% x %)', v_1, v_2; END IF;

  SELECT count(*) INTO v_n FROM public.outbox WHERE chave_unica = v_chave AND tipo = 'compra.emitida';
  IF v_n <> 1 THEN RAISE EXCEPTION 'outbox com % linhas para a mesma chave', v_n; END IF;

  SELECT count(*) INTO v_n FROM public.outbox_entregas WHERE evento_id = v_1;
  IF v_n <> 1 THEN RAISE EXCEPTION 'entregas=% para um destino (esperado 1)', v_n; END IF;

  SELECT e.destino INTO v_dest FROM public.outbox_entregas e WHERE e.evento_id = v_1;
  IF v_dest <> 'estoki' THEN RAISE EXCEPTION 'compra.emitida foi para o destino %', v_dest; END IF;
END $t$;

DO $t$ DECLARE v_chave text; v_1 uuid; v_dest text; v_n int; BEGIN
  v_chave := 'pagamento.solicitado:' || gen_random_uuid()::text;
  v_1 := public.eventos_publicar('pagamento.solicitado', 'supply',
           '{"compra":{"numero":"OC-TESTE"}}'::jsonb, '{"supply_pedido_compra_id":"abc"}'::jsonb, v_chave);
  IF v_1 IS NULL THEN RAISE EXCEPTION 'pagamento.solicitado sem evento'; END IF;

  SELECT e.destino INTO v_dest FROM public.outbox_entregas e WHERE e.evento_id = v_1;
  IF v_dest <> 'finance' THEN RAISE EXCEPTION 'pagamento.solicitado foi para o destino %', v_dest; END IF;

  SELECT count(*) INTO v_n FROM public.outbox_entregas WHERE evento_id = v_1;
  IF v_n <> 1 THEN RAISE EXCEPTION 'pagamento.solicitado gerou % entregas', v_n; END IF;
END $t$;

-- Tipo sem destino ativo: nao entra na outbox, registra a falha e avisa (null).
DO $t$ DECLARE v_id uuid; v_n int; BEGIN
  v_id := public.eventos_publicar('venda.teste.sem_destino', 'supply', '{}'::jsonb, '{}'::jsonb,
            'venda.teste:' || gen_random_uuid()::text);
  IF v_id IS NOT NULL THEN RAISE EXCEPTION 'tipo sem destino entrou na outbox (%)', v_id; END IF;
  SELECT count(*) INTO v_n FROM public.evento_publicacao_falha WHERE motivo = 'sem_destino';
  IF v_n < 1 THEN RAISE EXCEPTION 'falha sem_destino nao registrada'; END IF;
END $t$;

-- Cron: 1 min, segredo lido do Vault em tempo de execucao (nunca literal).
DO $t$ DECLARE v_sched text; v_cmd text; BEGIN
  SELECT j.schedule, j.command INTO v_sched, v_cmd FROM cron.job j
   WHERE j.jobname = 'eventos-despachante-1min' AND j.active;
  IF v_sched IS NULL THEN RAISE EXCEPTION 'cron eventos-despachante-1min ausente'; END IF;
  IF v_sched <> '* * * * *' THEN RAISE EXCEPTION 'schedule do despachante = %', v_sched; END IF;
  IF v_cmd NOT LIKE '%vault.decrypted_secrets%' THEN
    RAISE EXCEPTION 'cron nao le o segredo do Vault';
  END IF;
  IF v_cmd NOT LIKE '%/functions/v1/eventos-despachante%' THEN
    RAISE EXCEPTION 'cron nao chama a edge eventos-despachante';
  END IF;
  IF v_cmd ~ '[0-9a-f]{32}' THEN
    RAISE EXCEPTION 'segredo literal dentro de cron.job.command';
  END IF;
  IF v_cmd NOT LIKE '%x-cron-secret%' THEN
    RAISE EXCEPTION 'cron nao manda x-cron-secret';
  END IF;
END $t$;

\echo 'outbox do kit: assercoes OK'
