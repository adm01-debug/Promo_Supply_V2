-- Prova da 20261215120000 no cluster descartavel montado por outbox_do_kit.sh.
-- Tudo aqui e' assertivo: qualquer desvio levanta excecao.
SET client_min_messages = warning;

DO $t$ DECLARE v_n int; v_ativo boolean; BEGIN
  SELECT d.ativo INTO v_ativo FROM public.evento_destinos d WHERE d.nome = 'estoki';
  SELECT count(*) INTO v_n FROM public.evento_destinos d
   WHERE 'compra.emitida' = ANY (d.tipos)
     AND d.nome = 'estoki'
     AND d.url = 'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox'
     AND d.segredo_env = 'PROMO_EVENTOS_ESTOKI';
  IF v_n <> 1 THEN RAISE EXCEPTION 'destino estoki errado (n=%)', v_n; END IF;
  -- Nasce INATIVO: sem `PROMO_EVENTOS_ESTOKI` na env, destino ativo mataria cada
  -- compra.emitida em ~1h20 (`sem_segredo` gasta as 7 tentativas).
  IF v_ativo IS NOT FALSE THEN
    RAISE EXCEPTION 'destino estoki nasceu ativo sem segredo na env (ativo=%)', v_ativo;
  END IF;

  SELECT count(*) INTO v_n FROM public.evento_destinos d
   WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)
     AND d.nome = 'finance'
     AND d.url = 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-inbox'
     AND d.segredo_env = 'PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE';
  IF v_n <> 1 THEN RAISE EXCEPTION 'destino finance errado (n=%)', v_n; END IF;
END $t$;

-- Emissores: nenhum ESCREVE na integration_outbox legada (leem na trava de
-- transicao) e todos publicam pelo kit.
DO $t$ DECLARE v_legado text[]; v_kit int; BEGIN
  SELECT array_agg(p.proname) INTO v_legado
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('publicar_compra_emitida', 'registrar_pedido_pagamento',
                       'auto_create_pagamento_on_delivery')
     AND p.prosrc ~* '(insert[[:space:]]+into|update)[[:space:]]+public\.integration_outbox';
  IF v_legado IS NOT NULL THEN
    RAISE EXCEPTION 'emissores ainda escrevem na integration_outbox: %', v_legado;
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

  -- A chave de servico do Vault NAO autoriza: pode ser a anon key (publica, no
  -- bundle do front) e com verify_jwt = false isso abriria a outbox ao mundo.
  v_ok := public.eventos_despachante_autorizado(
    (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key'));
  IF v_ok IS NOT FALSE THEN RAISE EXCEPTION 'RPC aceitou o edge_invoke_service_key do Vault'; END IF;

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

-- Destino inativo nao e' destino: com estoki inativo, `compra.emitida` nao entra
-- na outbox e deixa rastro em evento_publicacao_falha (visivel em evento_fila_saude).
DO $t$ DECLARE v_id uuid; v_n int; BEGIN
  v_id := public.eventos_publicar('compra.emitida', 'supply', '{"numero":"OC-MORTA"}'::jsonb,
            '{"supply_pedido_compra_id":"abc"}'::jsonb, 'compra.emitida:' || gen_random_uuid()::text);
  IF v_id IS NOT NULL THEN RAISE EXCEPTION 'destino inativo recebeu evento (%)', v_id; END IF;
  SELECT count(*) INTO v_n FROM public.evento_publicacao_falha
   WHERE motivo = 'sem_destino' AND tipo = 'compra.emitida';
  IF v_n < 1 THEN RAISE EXCEPTION 'falha sem_destino de compra.emitida nao registrada'; END IF;
END $t$;

-- Ativacao (o passo que o dono roda depois de cadastrar PROMO_EVENTOS_ESTOKI).
UPDATE public.evento_destinos SET ativo = true WHERE nome = 'estoki';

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

-- Emissor real de compra.emitida pelo gatilho de status: envelope versao 2 e SEM
-- preco (valor_total/valor_unitario nao vao ao Estoki), com a chave de negocio.
DO $t$
DECLARE
  v_forn uuid; v_sol uuid; v_ped uuid; v_o public.outbox%ROWTYPE; v_item jsonb;
BEGIN
  INSERT INTO public.fornecedores (razao_social, cnpj, singu_company_id)
  VALUES ('Fornecedor Teste', '00000000000191', gen_random_uuid()) RETURNING id INTO v_forn;
  INSERT INTO public.solicitacoes (origem_sistema, champions_pedido_id, champions_item_id, quantidade, produto_sku)
  VALUES ('champions', gen_random_uuid(), gen_random_uuid(), 10, 'SKU-1') RETURNING id INTO v_sol;
  INSERT INTO public.pedidos (numero, status, valor_total, data_previsao, moeda,
                             fornecedor_id, solicitacao_id, tenant_id)
  VALUES ('OC-V2', 'pendente', 1234.56, CURRENT_DATE + 10, 'BRL', v_forn, v_sol, gen_random_uuid())
  RETURNING id INTO v_ped;

  UPDATE public.pedidos SET status = 'enviado' WHERE id = v_ped;

  SELECT * INTO v_o FROM public.outbox
   WHERE tipo = 'compra.emitida' AND chave_unica = 'compra.emitida:' || v_ped::text;
  IF NOT FOUND THEN RAISE EXCEPTION 'gatilho nao publicou compra.emitida'; END IF;
  IF v_o.versao <> 2 THEN RAISE EXCEPTION 'compra.emitida saiu com versao %', v_o.versao; END IF;
  IF v_o.dados ? 'valor_total' THEN RAISE EXCEPTION 'compra.emitida levou valor_total ao Estoki'; END IF;

  SELECT e INTO v_item FROM jsonb_array_elements(v_o.dados -> 'itens') e LIMIT 1;
  IF v_item IS NULL THEN RAISE EXCEPTION 'compra.emitida sem itens'; END IF;
  IF v_item ? 'valor_unitario' THEN RAISE EXCEPTION 'item levou valor_unitario ao Estoki'; END IF;
  IF NOT (v_item ? 'quantidade') THEN RAISE EXCEPTION 'item sem quantidade'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.outbox_entregas e
                  WHERE e.evento_id = v_o.evento_id AND e.destino = 'estoki') THEN
    RAISE EXCEPTION 'compra.emitida sem entrega para o estoki';
  END IF;
END $t$;

-- OC ja publicada pelo caminho legado (integration_outbox) nao e' publicada de
-- novo durante a transicao: o Estoki receberia o mesmo fato 2x.
DO $t$
DECLARE v_forn uuid; v_sol uuid; v_ped uuid; v_n int;
BEGIN
  INSERT INTO public.fornecedores (razao_social, cnpj, singu_company_id)
  VALUES ('Fornecedor Legado', '00000000000191', gen_random_uuid()) RETURNING id INTO v_forn;
  INSERT INTO public.solicitacoes (origem_sistema, champions_pedido_id, champions_item_id, quantidade, produto_sku)
  VALUES ('champions', gen_random_uuid(), gen_random_uuid(), 5, 'SKU-2') RETURNING id INTO v_sol;
  INSERT INTO public.pedidos (numero, status, valor_total, data_previsao, moeda,
                             fornecedor_id, solicitacao_id, tenant_id)
  VALUES ('OC-LEGADA', 'pendente', 99, CURRENT_DATE + 5, 'BRL', v_forn, v_sol, gen_random_uuid())
  RETURNING id INTO v_ped;

  INSERT INTO public.integration_outbox (target, endpoint, payload, status)
  VALUES ('estoki', 'https://exemplo.test/inbox',
          jsonb_build_object('idempotency_key', 'compra.emitida:' || v_ped::text), 'pending');

  UPDATE public.pedidos SET status = 'enviado' WHERE id = v_ped;

  SELECT count(*) INTO v_n FROM public.outbox
   WHERE tipo = 'compra.emitida' AND chave_unica = 'compra.emitida:' || v_ped::text;
  IF v_n <> 0 THEN RAISE EXCEPTION 'OC do caminho legado foi publicada de novo (n=%)', v_n; END IF;
END $t$;

-- registrar_pedido_pagamento SEM destino ativo: erro visivel, nada gravado.
DO $t$
DECLARE v_forn uuid; v_ped uuid; v_n int; v_erro text := '';
BEGIN
  INSERT INTO public.fornecedores (razao_social, cnpj) VALUES ('Forn Pag', '00000000000191') RETURNING id INTO v_forn;
  INSERT INTO public.pedidos (numero, status, valor_total, fornecedor_id, tenant_id)
  VALUES ('OC-PAG-SEM-ROTA', 'entregue', 500, v_forn, gen_random_uuid()) RETURNING id INTO v_ped;

  UPDATE public.evento_destinos SET ativo = false WHERE nome = 'finance';
  BEGIN
    PERFORM public.registrar_pedido_pagamento(v_ped,
      '[{"percentual":100,"gatilho":"recebimento_conferido"}]'::jsonb,
      'diaria', NULL, NULL, NULL, gen_random_uuid());
  EXCEPTION WHEN OTHERS THEN
    v_erro := SQLERRM;
  END;

  IF v_erro NOT LIKE '%Nenhum destino ativo recebe pagamento.solicitado%' THEN
    RAISE EXCEPTION 'pedido manual sem destino nao deu erro visivel (erro=%)', v_erro;
  END IF;
  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_ped;
  IF v_n <> 0 THEN RAISE EXCEPTION 'sem destino gravou % parcelas', v_n; END IF;

  -- Gatilho de entrega (solicitante nulo): a OC nao trava, mas tambem nao grava
  -- parcela -- fica o rastro da falha.
  PERFORM public.registrar_pedido_pagamento(v_ped,
    '[{"percentual":100,"gatilho":"recebimento_conferido"}]'::jsonb,
    'diaria', NULL, NULL, NULL, NULL);
  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_ped;
  IF v_n <> 0 THEN RAISE EXCEPTION 'gatilho sem destino gravou % parcelas', v_n; END IF;
  SELECT count(*) INTO v_n FROM public.evento_publicacao_falha
   WHERE tipo = 'pagamento.solicitado' AND motivo = 'sem_destino';
  IF v_n < 1 THEN RAISE EXCEPTION 'falha sem_destino do pagamento nao registrada (n=%)', v_n; END IF;

  UPDATE public.evento_destinos SET ativo = true WHERE nome = 'finance';
END $t$;

-- registrar_pedido_pagamento COM destino: grava as parcelas e publica 1 evento com
-- 1 entrega para o finance; pedir de novo devolve ja_solicitado e nao duplica.
DO $t$
DECLARE v_forn uuid; v_ped uuid; v_r jsonb; v_r2 jsonb; v_n int; v_ev uuid;
BEGIN
  INSERT INTO public.fornecedores (razao_social, cnpj) VALUES ('Forn Pag 2', '00000000000191') RETURNING id INTO v_forn;
  INSERT INTO public.pedidos (numero, status, valor_total, fornecedor_id, tenant_id)
  VALUES ('OC-PAG', 'entregue', 500, v_forn, gen_random_uuid()) RETURNING id INTO v_ped;

  v_r := public.registrar_pedido_pagamento(v_ped,
    '[{"percentual":50,"gatilho":"recebimento_conferido"},{"percentual":50,"gatilho":"recebimento_conferido"}]'::jsonb,
    'diaria', NULL, NULL, NULL, gen_random_uuid());
  IF v_r ->> 'evento_id' IS NULL THEN RAISE EXCEPTION 'pagamento com destino nao publicou evento'; END IF;
  IF (v_r ->> 'ja_solicitado')::boolean THEN RAISE EXCEPTION 'primeira solicitacao veio como ja_solicitado'; END IF;

  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_ped;
  IF v_n <> 2 THEN RAISE EXCEPTION 'parcelas gravadas = % (esperado 2)', v_n; END IF;

  v_ev := (v_r ->> 'evento_id')::uuid;
  SELECT count(*) INTO v_n FROM public.outbox_entregas e
   WHERE e.evento_id = v_ev AND e.destino = 'finance';
  IF v_n <> 1 THEN RAISE EXCEPTION 'entrega do finance = % (esperado 1)', v_n; END IF;

  v_r2 := public.registrar_pedido_pagamento(v_ped,
    '[{"percentual":100,"gatilho":"recebimento_conferido"}]'::jsonb,
    'diaria', NULL, NULL, NULL, gen_random_uuid());
  IF NOT (v_r2 ->> 'ja_solicitado')::boolean THEN RAISE EXCEPTION 'pedido repetido nao veio ja_solicitado'; END IF;
  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_ped;
  IF v_n <> 2 THEN RAISE EXCEPTION 'pedido repetido duplicou parcelas (% linhas)', v_n; END IF;
END $t$;

-- Trava de transicao no PAGAMENTO: OC ja pedida pelo caminho legado devolve
-- ja_solicitado e nao grava parcela nova.
DO $t$
DECLARE v_forn uuid; v_ped uuid; v_r jsonb; v_n int;
BEGIN
  INSERT INTO public.fornecedores (razao_social, cnpj) VALUES ('Forn Pag 3', '00000000000191') RETURNING id INTO v_forn;
  INSERT INTO public.pedidos (numero, status, valor_total, fornecedor_id, tenant_id)
  VALUES ('OC-PAG-LEGADA', 'entregue', 300, v_forn, gen_random_uuid()) RETURNING id INTO v_ped;

  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status,
                                 parcela, gatilho, percentual, idempotency_key)
  VALUES ('PAG-LEGADO', v_ped, v_forn, 300, 'pendente', 1, 'recebimento_conferido', 100,
          v_ped::text || ':1');
  INSERT INTO public.integration_outbox (target, endpoint, payload, status)
  VALUES ('finance', 'https://exemplo.test/inbox',
          jsonb_build_object('idempotency_key', 'pagamento.solicitado:' || v_ped::text), 'pending');

  v_r := public.registrar_pedido_pagamento(v_ped,
    '[{"percentual":100,"gatilho":"recebimento_conferido"}]'::jsonb,
    'diaria', NULL, NULL, NULL, gen_random_uuid());
  IF NOT (v_r ->> 'ja_solicitado')::boolean THEN RAISE EXCEPTION 'trava de transicao nao viu a integration_outbox'; END IF;
  IF jsonb_array_length(v_r -> 'parcelas') <> 1 THEN
    RAISE EXCEPTION 'parcelas devolvidas = % (esperado 1, do pagamentos)', jsonb_array_length(v_r -> 'parcelas');
  END IF;
  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_ped;
  IF v_n <> 1 THEN RAISE EXCEPTION 'trava de transicao duplicou parcelas (% linhas)', v_n; END IF;
  SELECT count(*) INTO v_n FROM public.outbox
   WHERE tipo = 'pagamento.solicitado' AND chave_unica = 'pagamento.solicitado:' || v_ped::text;
  IF v_n <> 0 THEN RAISE EXCEPTION 'trava de transicao publicou de novo (n=%)', v_n; END IF;
END $t$;

\echo 'outbox do kit: assercoes OK'
