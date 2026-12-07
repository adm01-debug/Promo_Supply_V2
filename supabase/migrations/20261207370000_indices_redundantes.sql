-- ============================================================================
-- IDX-07: remove 20 indices btree que sao prefixo de outro indice btree da MESMA
-- tabela (sem WHERE, mesmas colunas lideres, mesma classe de operador e mesmo
-- collation). Quem filtra por (tenant_id), (user_id) etc. continua servido pelo
-- indice maior; o menor so' custa espaco e escrita em todo INSERT/UPDATE/DELETE.
--
-- PROVA (snapshot de producao em origin/contexto: docs/contexto/supabase/snapshot.json)
--   Para cada par abaixo: (a) o removido e' btree, valido, NAO unico, sem WHERE e
--   sem INCLUDE; (b) a cobertura e' btree, valida, sem WHERE e comeca pelas mesmas
--   colunas (simples, nao expressao). Nenhum removido sustenta PK/UNIQUE/EXCLUDE
--   (pg_constraint.conindid) nem e' REPLICA IDENTITY/CLUSTER. FK: o scan
--   scan_unindexed_fks so' exige um indice que COMECE pelas colunas da FK, e a
--   cobertura comeca por elas -- nenhum alerta db_unindexed_fk novo.
--   Nenhum nome e' citado em src/, supabase/functions/, scripts/, tests-*.
--
-- DIFERENCA CONHECIDA: idx_fx_lookup tem rate_date DESC e a cobertura tem
--   rate_date ASC. Para "base = ? AND quote = ? ORDER BY rate_date DESC LIMIT n"
--   o btree faz scan para tras; nenhum codigo nem funcao do banco le exchange_rates.
--
-- GANHO: pequeno e honesto -- 20 indices, ~296 KB no snapshot (schema public
-- 29.7 MB) e 20 estruturas a menos mantidas por escrita (pedidos, solicitacoes,
-- cotacoes, pagamentos, notifications...). Nao e urgente.
--
-- NAO REMOVIDO DE PROPOSITO: qualquer indice unico/PK/parcial, GiST, e os indices
-- cuja unica cobertura seria parcial.
--
-- SEGURANCA: o bloco 1 ABORTA tudo (RAISE EXCEPTION) se alguma cobertura sumiu ou
-- mudou; nada e' derrubado sem cobertura. Reexecutar e' no-op. DROP INDEX pede lock
-- na tabela: lock_timeout curto aborta em vez de enfileirar escritas.
-- Reversao: supabase/rollbacks/20261207370000_revert_indices_redundantes.sql
-- ============================================================================

SET LOCAL lock_timeout = '10s';

-- 1) Guarda: so' deixa derrubar se a cobertura existir e for equivalente.
DO $guarda$
DECLARE
  r record;
  v_red pg_index%ROWTYPE;
  v_cob pg_index%ROWTYPE;
  v_n int;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('alert_subscriptions', 'idx_alert_subs_user', 'alert_subscriptions_user_id_alert_type_channel_key'),
    ('contracts', 'idx_contracts_supplier_id', 'idx_contracts_supplier_created'),
    ('contracts', 'idx_contracts_tenant_id', 'uq_contracts_tenant_contract_number'),
    ('cost_centers', 'idx_cost_centers_tenant_id', 'uq_cost_centers_tenant_code'),
    ('cotacoes', 'idx_cotacoes_tenant', 'uq_cotacoes_tenant_numero'),
    ('department_budgets', 'idx_department_budgets_cost_center', 'idx_unique_budget_period'),
    ('devolucoes', 'idx_devolucoes_tenant_id', 'uq_devolucoes_tenant_numero'),
    ('entity_versions', 'idx_versions_entity', 'unique_entity_version'),
    ('estoque', 'idx_estoque_org', 'estoque_organization_id_produto_id_localizacao_key'),
    ('exchange_rates', 'idx_fx_lookup', 'exchange_rates_base_currency_quote_currency_rate_date_sourc_key'),
    ('fornecedores', 'idx_fornecedores_tenant', 'uq_fornecedores_tenant_codigo'),
    ('licitacao_propostas', 'idx_licitacao_propostas_licitacao', 'licitacao_propostas_licitacao_id_fornecedor_id_key'),
    ('licitacoes', 'idx_licitacoes_tenant_id', 'uq_licitacoes_tenant_numero'),
    ('notifications', 'idx_notifications_tenant', 'idx_notifications_tenant_created'),
    ('pagamentos', 'idx_pagamentos_tenant', 'uq_pagamentos_tenant_numero'),
    ('pedidos', 'idx_pedidos_tenant', 'uq_pedidos_tenant_numero'),
    ('produtos', 'idx_produtos_tenant', 'uq_produtos_tenant_codigo'),
    ('saved_filters', 'idx_saved_filters_user_entity', 'unique_filter_name_per_user_entity'),
    ('solicitacoes', 'idx_solicitacoes_tenant', 'uq_solicitacoes_tenant_numero'),
    ('user_tenants', 'idx_user_tenants_user', 'user_tenants_pkey')
  ) AS t(tabela, redundante, cobertura)
  LOOP
    SELECT i.* INTO v_red FROM pg_index i
     WHERE i.indexrelid = to_regclass('public.' || r.redundante);
    IF NOT FOUND THEN
      CONTINUE; -- ja' removido (reexecucao)
    END IF;

    SELECT i.* INTO v_cob FROM pg_index i
     WHERE i.indexrelid = to_regclass('public.' || r.cobertura);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'IDX-07: cobertura % de % nao existe -- abortado', r.cobertura, r.redundante;
    END IF;

    v_n := v_red.indnkeyatts;
    IF v_red.indrelid <> to_regclass('public.' || r.tabela)
       OR v_cob.indrelid <> v_red.indrelid
       OR v_red.indisunique OR v_red.indisprimary OR v_red.indisexclusion
       OR v_red.indpred IS NOT NULL OR v_red.indexprs IS NOT NULL
       OR v_red.indnatts <> v_red.indnkeyatts
       OR v_red.indisreplident OR v_red.indisclustered
       OR NOT v_cob.indisvalid OR v_cob.indpred IS NOT NULL
       OR v_cob.indnkeyatts < v_n
       OR (v_cob.indkey::int2[])[0:v_n - 1] <> (v_red.indkey::int2[])[0:v_n - 1]
       OR 0 = ANY ((v_cob.indkey::int2[])[0:v_n - 1])
       OR (v_cob.indclass::oid[])[0:v_n - 1] <> (v_red.indclass::oid[])[0:v_n - 1]
       OR (v_cob.indcollation::oid[])[0:v_n - 1] <> (v_red.indcollation::oid[])[0:v_n - 1]
       OR (SELECT count(*) FROM pg_class c JOIN pg_am a ON a.oid = c.relam
            WHERE c.oid IN (v_red.indexrelid, v_cob.indexrelid) AND a.amname = 'btree') <> 2
    THEN
      RAISE EXCEPTION 'IDX-07: % nao e prefixo seguro de % -- abortado', r.redundante, r.cobertura;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conindid = v_red.indexrelid) THEN
      RAISE EXCEPTION 'IDX-07: % sustenta uma constraint -- abortado', r.redundante;
    END IF;
  END LOOP;
END
$guarda$;

-- 2) Remocao (tabela: cobertura)
-- alert_subscriptions: alert_subscriptions_user_id_alert_type_channel_key
DROP INDEX IF EXISTS public.idx_alert_subs_user;

-- contracts: idx_contracts_supplier_created
DROP INDEX IF EXISTS public.idx_contracts_supplier_id;

-- contracts: uq_contracts_tenant_contract_number
DROP INDEX IF EXISTS public.idx_contracts_tenant_id;

-- cost_centers: uq_cost_centers_tenant_code
DROP INDEX IF EXISTS public.idx_cost_centers_tenant_id;

-- cotacoes: uq_cotacoes_tenant_numero
DROP INDEX IF EXISTS public.idx_cotacoes_tenant;

-- department_budgets: idx_unique_budget_period
DROP INDEX IF EXISTS public.idx_department_budgets_cost_center;

-- devolucoes: uq_devolucoes_tenant_numero
DROP INDEX IF EXISTS public.idx_devolucoes_tenant_id;

-- entity_versions: unique_entity_version
DROP INDEX IF EXISTS public.idx_versions_entity;

-- estoque: estoque_organization_id_produto_id_localizacao_key
DROP INDEX IF EXISTS public.idx_estoque_org;

-- exchange_rates: exchange_rates_base_currency_quote_currency_rate_date_sourc_key
DROP INDEX IF EXISTS public.idx_fx_lookup;

-- fornecedores: uq_fornecedores_tenant_codigo
DROP INDEX IF EXISTS public.idx_fornecedores_tenant;

-- licitacao_propostas: licitacao_propostas_licitacao_id_fornecedor_id_key
DROP INDEX IF EXISTS public.idx_licitacao_propostas_licitacao;

-- licitacoes: uq_licitacoes_tenant_numero
DROP INDEX IF EXISTS public.idx_licitacoes_tenant_id;

-- notifications: idx_notifications_tenant_created
DROP INDEX IF EXISTS public.idx_notifications_tenant;

-- pagamentos: uq_pagamentos_tenant_numero
DROP INDEX IF EXISTS public.idx_pagamentos_tenant;

-- pedidos: uq_pedidos_tenant_numero
DROP INDEX IF EXISTS public.idx_pedidos_tenant;

-- produtos: uq_produtos_tenant_codigo
DROP INDEX IF EXISTS public.idx_produtos_tenant;

-- saved_filters: unique_filter_name_per_user_entity
DROP INDEX IF EXISTS public.idx_saved_filters_user_entity;

-- solicitacoes: uq_solicitacoes_tenant_numero
DROP INDEX IF EXISTS public.idx_solicitacoes_tenant;

-- user_tenants: user_tenants_pkey
DROP INDEX IF EXISTS public.idx_user_tenants_user;

-- 3) Prova
DO $prova$
DECLARE
  v_restam text;
  v_sem_cob text;
BEGIN
  SELECT string_agg(n, ', ') INTO v_restam
    FROM unnest(ARRAY[
    'idx_alert_subs_user',
    'idx_contracts_supplier_id',
    'idx_contracts_tenant_id',
    'idx_cost_centers_tenant_id',
    'idx_cotacoes_tenant',
    'idx_department_budgets_cost_center',
    'idx_devolucoes_tenant_id',
    'idx_versions_entity',
    'idx_estoque_org',
    'idx_fx_lookup',
    'idx_fornecedores_tenant',
    'idx_licitacao_propostas_licitacao',
    'idx_licitacoes_tenant_id',
    'idx_notifications_tenant',
    'idx_pagamentos_tenant',
    'idx_pedidos_tenant',
    'idx_produtos_tenant',
    'idx_saved_filters_user_entity',
    'idx_solicitacoes_tenant',
    'idx_user_tenants_user'
    ]) AS n
   WHERE to_regclass('public.' || n) IS NOT NULL;
  IF v_restam IS NOT NULL THEN
    RAISE EXCEPTION 'IDX-07: indices que deveriam ter sido removidos: %', v_restam;
  END IF;

  SELECT string_agg(c, ', ') INTO v_sem_cob
    FROM unnest(ARRAY[
    'alert_subscriptions_user_id_alert_type_channel_key',
    'estoque_organization_id_produto_id_localizacao_key',
    'exchange_rates_base_currency_quote_currency_rate_date_sourc_key',
    'idx_contracts_supplier_created',
    'idx_notifications_tenant_created',
    'idx_unique_budget_period',
    'licitacao_propostas_licitacao_id_fornecedor_id_key',
    'unique_entity_version',
    'unique_filter_name_per_user_entity',
    'uq_contracts_tenant_contract_number',
    'uq_cost_centers_tenant_code',
    'uq_cotacoes_tenant_numero',
    'uq_devolucoes_tenant_numero',
    'uq_fornecedores_tenant_codigo',
    'uq_licitacoes_tenant_numero',
    'uq_pagamentos_tenant_numero',
    'uq_pedidos_tenant_numero',
    'uq_produtos_tenant_codigo',
    'uq_solicitacoes_tenant_numero',
    'user_tenants_pkey'
    ]) AS c
   WHERE NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = to_regclass('public.' || c) AND i.indisvalid);
  IF v_sem_cob IS NOT NULL THEN
    RAISE EXCEPTION 'IDX-07: cobertura ausente ou invalida: %', v_sem_cob;
  END IF;

  RAISE NOTICE 'IDX-07: 20 indices redundantes removidos; coberturas validas';
END
$prova$;
