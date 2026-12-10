-- ============================================================================
-- Remove 8 tabelas de scaffolding nunca ligadas ao app, cada uma superada por
-- um mecanismo real ja em producao, com UI/teste.
--
-- Medido em 10/12/2026: as 8 tem 0 linhas, 0 referencia por nome em src/ ou
-- supabase/functions/ (so aparecem em inventario/docs e no types.ts gerado),
-- 0 trigger/funcao do banco as le ou grava, e 0 policy de QUALQUER OUTRA
-- tabela as referencia (checado via pg_policy.polqual/polwithcheck). Todas
-- nasceram entre 31/12/2024 e 19/06/2026, a maioria no bloco "AI generated"/
-- "Manual Policy Edition" de 07-19/05/2026 (scaffolding do Lovable) e foram
-- substituidas por um design diferente que de fato ganhou chamador:
--
-- `user_organizations` (a 9a candidata) FICA DE FORA DE PROPOSITO: tem 0
-- linhas e 0 uso em src/, mas 4 POLICIES DE OUTRAS TABELAS a referenciam no
-- corpo (pg_policy, nao pg_proc -- por isso o primeiro grep nao achou):
--   - "Tenant isolation for solicitacoes" (permissive, inofensiva: outras
--     policies de solicitacoes ja garantem o acesso real hoje)
--   - "tenant_isolation" em category_strategies -- esta e RESTRICTIVE e usa
--     `organization_id = get_my_organization() OR EXISTS(...user_organizations...)`;
--     como a tabela esta vazia o EXISTS nunca e verdadeiro, mas
--     get_my_organization() SEGUE SENDO EXIGIDO (AND com a outra policy
--     restrictive) para o Kraljic Matrix (useCategoryStrategies.ts,
--     KraljicMatrix.tsx, ExecutiveDashboard.tsx) continuar enxergando linha.
--   - "Tenant isolation for category_strategies" (permissive, redundante)
--   - "Users can see their organizations" em organizations
-- Dropar user_organizations sem reescrever essas 4 policies quebraria leitura
-- de `solicitacoes` (tabela central do app) e de `category_strategies` (em
-- uso real) com "relation does not exist" -- nao e scaffolding morto, e
-- infraestrutura de RLS ainda citada. Fica para outra PR, com as policies
-- reescritas primeiro.
--
--   aliquotas_tributarias     -> nunca usada para calcular imposto; o NCM/IPI
--                                e congelado do PIM (GerarOrdem.tsx:383-384) e
--                                ICMS/PIS/COFINS/IPI sai do XML real da NF-e
--                                (leituraXmlFiscal.ts:79-90).
--   approval_hierarchy        -> o teto/alcada de aprovacao em producao vem de
--                                approval_rules + approval_workflows +
--                                approval_steps (useApprovalRules.ts,
--                                useApprovalWorkflow.ts), nao de user->superior.
--   entity_versions           -> versionamento generico nunca usado; quem
--                                cobre isso hoje e audit_logs (generico, com
--                                UI/servico/teste) e as tabelas *_history
--                                especificas por dominio (approval_history,
--                                payment_history, contract_history...).
--   erp_field_mappings        -> o mapeamento de campo por conexao ERP e feito
--                                hoje via erp_connections.settings.fields
--                                (jsonb), lido por
--                                supabase/functions/_shared/erp_connector.ts
--                                (mapRow/fetchEntity), com teste proprio.
--   sourcing_pipeline         -> pipeline de sourcing "AI generated" (07/05)
--                                nunca ligado; o sourcing real (RFx/leilao) usa
--                                sourcing_events + sourcing_responses +
--                                sourcing_response_items + sourcing_awards
--                                ("Strategic Sourcing Infrastructure", 07/05
--                                mais tarde no mesmo dia).
--   sourcing_response_answers -> resposta de fornecedor por pergunta generica,
--                                nunca ligada; o fluxo real grava em
--                                sourcing_response_items
--                                (useSourcingWorkflow.ts:335,
--                                RegistrarPropostaDialog.tsx).
--   spend_forecasts           -> previsao de gasto persistida, nunca ligada; a
--                                feature real e sob demanda, via IA, sem
--                                persistir nada (DemandPredictionPanel.tsx +
--                                edge ai-demand-prediction).
--   workflow_tasks            -> tarefa do motor de workflow generico
--                                (workflow-engine), que e confirmado "sem
--                                chamador real" (so fuzz test); a aprovacao de
--                                verdade usa approval_workflows +
--                                approval_steps.
--
-- `workflow_tasks` tem 1 FK apontando para ela (workflow_audit_log.task_id).
-- `workflow_audit_log` tem 16 linhas (e gravada por algo, so nao tem leitor em
-- src/) e NAO entra neste DROP -- so a constraint de FK dela e removida pelo
-- CASCADE, os dados e a tabela continuam.
--
-- Idempotente: DROP TABLE IF EXISTS ... CASCADE. Sem dado para perder (todas
-- 0 linhas, confirmado no bloco de prova abaixo antes do DROP).
-- ============================================================================

DO $prova_vazia$
DECLARE
  v_tabela text;
  v_linhas bigint;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'aliquotas_tributarias', 'approval_hierarchy', 'entity_versions',
    'erp_field_mappings', 'sourcing_pipeline', 'sourcing_response_answers',
    'spend_forecasts', 'workflow_tasks'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = v_tabela) THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_tabela) INTO v_linhas;
      IF v_linhas <> 0 THEN
        RAISE EXCEPTION 'remove_tabelas_scaffolding_mortas: % tem % linha(s) -- abortando, nao e scaffolding vazio', v_tabela, v_linhas;
      END IF;
    END IF;
  END LOOP;
END
$prova_vazia$;

DROP TABLE IF EXISTS public.aliquotas_tributarias CASCADE;
DROP TABLE IF EXISTS public.approval_hierarchy CASCADE;
DROP TABLE IF EXISTS public.entity_versions CASCADE;
DROP TABLE IF EXISTS public.erp_field_mappings CASCADE;
DROP TABLE IF EXISTS public.sourcing_pipeline CASCADE;
DROP TABLE IF EXISTS public.sourcing_response_answers CASCADE;
DROP TABLE IF EXISTS public.spend_forecasts CASCADE;
DROP TABLE IF EXISTS public.workflow_tasks CASCADE;

-- ---------------------------------------------------------------------------
-- Prova: as 8 nao existem mais; workflow_audit_log sobrevive com os dados;
-- user_organizations continua (nao faz parte deste DROP).
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_tabela text;
  v_audit_log_linhas bigint;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'aliquotas_tributarias', 'approval_hierarchy', 'entity_versions',
    'erp_field_mappings', 'sourcing_pipeline', 'sourcing_response_answers',
    'spend_forecasts', 'workflow_tasks'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = v_tabela) THEN
      RAISE EXCEPTION 'remove_tabelas_scaffolding_mortas: % ainda existe', v_tabela;
    END IF;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'workflow_audit_log') THEN
    RAISE EXCEPTION 'remove_tabelas_scaffolding_mortas: workflow_audit_log desapareceu (nao deveria)';
  END IF;

  EXECUTE 'SELECT count(*) FROM public.workflow_audit_log' INTO v_audit_log_linhas;
  IF v_audit_log_linhas < 16 THEN
    RAISE EXCEPTION 'remove_tabelas_scaffolding_mortas: workflow_audit_log perdeu linhas (tinha >=16, tem %)', v_audit_log_linhas;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_organizations') THEN
    RAISE EXCEPTION 'remove_tabelas_scaffolding_mortas: user_organizations foi dropada, mas nao deveria (4 policies de outras tabelas a referenciam)';
  END IF;
END
$prova$;
