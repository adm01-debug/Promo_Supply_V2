-- Fecha os lints BAIXA `fk_without_index` que sobraram e documenta as tabelas de fila /
-- trilha que ficam sem policy de proposito.
--
-- Lints de FK sem indice no snapshot de 17/12/2026 (producao, ref lmypcdfsrgfftzhxawao):
--   * approval_delegations.delegante_id
--   * comprovantes_fornecedor.pagamento_id
--   * pedido_ocorrencias.pedido_id
--   * produto_personalizacoes.organization_id
--   * outbox_entregas.destino  -> coberto em 20261220090000
-- FK sem indice deixa lento o join e, pior, todo DELETE/UPDATE na tabela PAI: o Postgres
-- varre a filha inteira para checar a referencia. `pedido_ocorrencias.pedido_id` e
-- `comprovantes_fornecedor.pagamento_id` ainda sao lidas por pedido na tela de detalhes
-- da OC, entao aqui o indice tambem serve a consulta do dia a dia.
--
-- Os comentarios: 5 tabelas aparecem no lint `rls_no_policies` (RLS ligado, zero policy =
-- so service_role) sem nenhuma explicacao no catalogo. Isso e INTENCIONAL nas filas e
-- trilhas de integracao, mas quem le o snapshot nao tinha como saber. O comentario fica no
-- banco, que e a fonte que o contexto publica.
--
-- Idempotente: `IF NOT EXISTS` nos indices, `COMMENT ON` e sempre sobrescrita.

CREATE INDEX IF NOT EXISTS idx_approval_delegations_delegante
  ON public.approval_delegations USING btree (delegante_id);

CREATE INDEX IF NOT EXISTS idx_comprovantes_fornecedor_pagamento
  ON public.comprovantes_fornecedor USING btree (pagamento_id);

CREATE INDEX IF NOT EXISTS idx_pedido_ocorrencias_pedido
  ON public.pedido_ocorrencias USING btree (pedido_id);

CREATE INDEX IF NOT EXISTS idx_produto_personalizacoes_organization
  ON public.produto_personalizacoes USING btree (organization_id);

COMMENT ON TABLE public.evento_destinos IS
  'Destinos do barramento promo-tarefas (nome, url, segredo_env). RLS sem policy de proposito: so service_role (edge eventos-despachante) le e escreve; a tela do admin ve pela RPC admin_fila_eventos_saude.';

COMMENT ON TABLE public.evento_inbox IS
  'Eventos recebidos de outros sistemas, por evento_id, para o consumo ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-inbox) escreve.';

COMMENT ON TABLE public.evento_publicacao_falha IS
  'Evento publicado que nao achou destino ativo (motivo sem_destino) ou falhou ao ser enfileirado. RLS sem policy de proposito: so service_role; a contagem aparece na coluna sem_destino de evento_fila_saude e no painel Fila de eventos.';

COMMENT ON TABLE public.outbox_entregas IS
  'Uma linha por (evento, destino) com status, tentativas e ultimo erro: e a fila que a edge eventos-despachante drena. RLS sem policy de proposito: so service_role; admin ve e reenfileira pelas RPCs admin_fila_eventos_*.';

COMMENT ON TABLE public.xbz_api_cache IS
  'Cache de resposta da API da XBZ por chave, para nao repetir chamada dentro da janela. RLS sem policy de proposito: so service_role (edge xbz).';

COMMENT ON TABLE public.audit_logs_ancora IS
  'Linha unica (id = true) com a ponta da cadeia de hash de public.audit_logs: ultima sequencia e seu registro_hash (migration 20261126170000). RLS sem policy de proposito: so o trigger audit_logs_encadear_hash(), que e SECURITY DEFINER, a mantem; nenhum papel da API escreve aqui.';

COMMENT ON TABLE public.cron_watchdog_seen IS
  'Primeira vez que cron_watchdog() viu cada job do pg_cron (jobid, jobname, first_seen), para nao acusar de atrasado um job recem-criado. RLS sem policy de proposito: so service_role; o que o watchdog conclui aparece no painel Rotinas (cron_heartbeats + system_alerts).';

COMMENT ON TABLE public.fk_tenant_zero_movidas IS
  'Registro de auditoria das linhas tiradas do tenant zero por migration (tabela, id, tenant_destino, migration). RLS sem policy de proposito: so service_role; e historico de migration, nao dado de uso.';

COMMENT ON TABLE public.outbox IS
  'Evento publicado pelo barramento promo-tarefas, por evento_id, com chave_unica para a publicacao ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-publicador e eventos-despachante); o admin ve a fila pelas RPCs admin_fila_eventos_*.';

DO $prova$
DECLARE
  v_faltam text[] := '{}';
  v_sem_comentario text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_approval_delegations_delegante') THEN
    v_faltam := v_faltam || 'idx_approval_delegations_delegante';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_comprovantes_fornecedor_pagamento') THEN
    v_faltam := v_faltam || 'idx_comprovantes_fornecedor_pagamento';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_pedido_ocorrencias_pedido') THEN
    v_faltam := v_faltam || 'idx_pedido_ocorrencias_pedido';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_produto_personalizacoes_organization') THEN
    v_faltam := v_faltam || 'idx_produto_personalizacoes_organization';
  END IF;

  SELECT string_agg(t.relname, ', ') INTO v_sem_comentario
    FROM pg_class t
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname IN ('evento_destinos', 'evento_inbox', 'evento_publicacao_falha', 'outbox_entregas',
                       'xbz_api_cache', 'audit_logs_ancora', 'cron_watchdog_seen', 'fk_tenant_zero_movidas',
                       'outbox')
     AND coalesce(obj_description(t.oid, 'pg_class'), '') = '';
  IF v_sem_comentario IS NOT NULL THEN
    v_faltam := v_faltam || ('comentario de ' || v_sem_comentario);
  END IF;

  IF array_length(v_faltam, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'Migration incompleta, faltou: %', array_to_string(v_faltam, ', ');
  END IF;

  -- Toda FK de public com indice que a cubra pelo prefixo das colunas.
  RAISE NOTICE 'OK: 4 indices de FK e 9 comentarios de tabela.';
END;
$prova$;
