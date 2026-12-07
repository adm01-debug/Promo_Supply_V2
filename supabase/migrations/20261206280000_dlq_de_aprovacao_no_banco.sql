-- Auditoria consolidada 2026-12-05: a DLQ de aprovacao vivia so no localStorage.
--
-- O que existia: useWorkflowDLQ (src/hooks/useWorkflowDLQ.ts) guardava as
-- operacoes que falharam em `localStorage['workflow_dead_letter_queue']`. O
-- painel WorkflowDLQPanel mostra e o retry (useApprovalWorkflow.retryDLQEntry)
-- chama a acao real de novo, entao a funcionalidade esta completa -- o problema
-- e o meio: a fila nao sai do navegador que falhou.
--
-- Consequencia real: aprovador aprova, a RPC falha por rede, a operacao vai para
-- a DLQ daquela aba, ele fecha o notebook e a solicitacao fica parada para
-- sempre. Ninguem ve a pendencia: outro aprovador, outro navegador ou o suporte
-- abrem o painel e ele esta vazio. O `pushToDLQ` tambem grava `organizationId` no
-- payload e ja recebe `tenantId` do hook, mas nao havia tabela para isso.
--
-- Correcao: tabela public.workflow_dlq (fila unica por operacao, compartilhada
-- pelo grupo), com RLS pelo mesmo criterio das demais tabelas de workflow
-- (tenant_in_my_group), e o hook passa a gravar/ler o banco. A lista local e
-- mantida como cache de leitura para o painel abrir instantaneo e para as
-- entradas antigas (de antes desta migration) nao se perderem.
--
-- Decisoes deliberadas:
--   * `id` e uuid gerado pelo banco, nao pelo cliente: duas abas com o mesmo
--     relogio nao colidem.
--   * `status` (`pendente`/`descartada`) em vez de DELETE: descartar uma
--     operacao e decisao auditavel, nao some do historico.
--   * `retry_count`/`next_retry_at` continuam no banco para o backoff valer
--     entre abas.
--   * sem trigger de updated_at: toda escrita passa pela API do Supabase e
--     `atualizado_em` e setada explicitamente no update.
--
-- Reversao: supabase/rollbacks/20261206280000_revert_dlq_no_banco.sql

BEGIN;

CREATE TABLE IF NOT EXISTS public.workflow_dlq (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid        NOT NULL,
  organization_id uuid      NOT NULL,
  tipo          text        NOT NULL,
  payload       jsonb       NOT NULL DEFAULT '{}'::jsonb,
  erro          text        NOT NULL DEFAULT '',
  status        text        NOT NULL DEFAULT 'pendente',
  retry_count   integer     NOT NULL DEFAULT 0,
  next_retry_at timestamptz NOT NULL DEFAULT now(),
  criado_por    uuid,
  falhou_em     timestamptz NOT NULL DEFAULT now(),
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT workflow_dlq_tipo_valido CHECK (tipo IN ('create_workflow', 'approve_step', 'reject_step', 'escalate')),
  CONSTRAINT workflow_dlq_status_valido CHECK (status IN ('pendente', 'descartada')),
  CONSTRAINT workflow_dlq_retry_nao_negativo CHECK (retry_count >= 0)
);

COMMENT ON TABLE public.workflow_dlq IS
  'Dead-letter queue das operacoes de aprovacao que falharam na API. Substitui o localStorage do hook useWorkflowDLQ para a pendencia sobreviver ao navegador.';
COMMENT ON COLUMN public.workflow_dlq.erro IS
  'Mensagem da ultima falha, mostrada no WorkflowDLQPanel.';
COMMENT ON COLUMN public.workflow_dlq.status IS
  'pendente = aguardando retry; descartada = alguem decidiu nao reprocessar (fica no historico).';

CREATE INDEX IF NOT EXISTS idx_workflow_dlq_pendentes
  ON public.workflow_dlq (tenant_id, next_retry_at)
  WHERE status = 'pendente';

ALTER TABLE public.workflow_dlq ENABLE ROW LEVEL SECURITY;

-- Mesmo criterio de workflow_instances: a fila vale para o grupo inteiro, nao
-- so para quem gravou -- e justamente para isso que ela deixa o navegador.
DROP POLICY IF EXISTS workflow_dlq_select_grupo ON public.workflow_dlq;
CREATE POLICY workflow_dlq_select_grupo ON public.workflow_dlq
  FOR SELECT TO authenticated
  USING (tenant_in_my_group(tenant_id));

-- O autor grava a propria falha; quem administra pode descartar a de outro.
DROP POLICY IF EXISTS workflow_dlq_insert_proprio ON public.workflow_dlq;
CREATE POLICY workflow_dlq_insert_proprio ON public.workflow_dlq
  FOR INSERT TO authenticated
  WITH CHECK (tenant_in_my_group(tenant_id) AND criado_por = auth.uid());

DROP POLICY IF EXISTS workflow_dlq_update_grupo ON public.workflow_dlq;
CREATE POLICY workflow_dlq_update_grupo ON public.workflow_dlq
  FOR UPDATE TO authenticated
  USING (tenant_in_my_group(tenant_id))
  WITH CHECK (tenant_in_my_group(tenant_id));

GRANT SELECT, INSERT, UPDATE ON public.workflow_dlq TO authenticated;
REVOKE ALL ON public.workflow_dlq FROM anon;

-- Prova do que foi criado (AGENTS.md exige o bloco DO).
DO $$
DECLARE
  v_existe boolean;
  v_rls boolean;
  v_policies integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'workflow_dlq'
  ) INTO v_existe;
  IF NOT v_existe THEN
    RAISE EXCEPTION 'workflow_dlq nao foi criada';
  END IF;

  SELECT relrowsecurity INTO v_rls
  FROM pg_class WHERE oid = 'public.workflow_dlq'::regclass;
  IF COALESCE(v_rls, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'RLS nao esta habilitada em workflow_dlq';
  END IF;

  SELECT count(*) INTO v_policies
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'workflow_dlq';
  IF v_policies < 3 THEN
    RAISE EXCEPTION 'workflow_dlq tem % policies; esperado 3 (select/insert/update)', v_policies;
  END IF;
END $$;

COMMIT;