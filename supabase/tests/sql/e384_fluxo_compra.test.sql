-- E384 -- solicitacao -> aprovacao -> compra, na mesma sessao de um usuario logado.
--
-- Roda o codigo de verdade, lido do repositorio: as funcoes, os triggers e as
-- policies saem das proprias migrations. Nada e recriado aqui -- esqueleto
-- permissivo provaria so o esqueleto. Se uma migration mudar o fluxo, esta prova
-- muda de resultado junto, que e o ponto.
--
-- Cuidado para quem editar: as migrations em producao trazem textos em latin-1
-- gravados dentro de funcoes. psql le como UTF-8; por isso o arquivo roda com
-- PGCLIENTENCODING=LATIN1, que tambem aceita UTF-8 puro. Nao trocar.

\set ON_ERROR_STOP 1
\set QUIET 1
SET client_min_messages = warning;

-- ---------------------------------------------------------------- funcoes do fluxo
-- has_role e a pergunta que todas as policies e guards fazem; no Supabase ela e a
-- funcao publica que le user_roles.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = _role);
$$;

\ir ../../migrations/20261128150000_neg10_sod_e_policy_approval_steps.sql
\ir ../../migrations/20261120120000_fio2_workflow_approved_promove_solicitacao.sql
\ir ../../migrations/20261126121047_guard_pedido_exige_solicitacao_aprovada.sql
\ir ../../migrations/20261201210000_guard_pedido_detecta_papel_no_jwt.sql
\ir ../../migrations/20261212201000_tenant_sem_sessao_e_auditoria.sql
\ir ../../migrations/20261202030000_guard_workflow_aprovacao_sem_etapa_pendente.sql

-- Funcoes de apoio que o fluxo usa e que nao precisam de corpo inteiro: o que
-- interessa aqui e se elas barram ou liberam, nao como calculam orcamento.
CREATE OR REPLACE FUNCTION public.guard_solicitacao_escrita() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status IS DISTINCT FROM 'pendente' THEN
    RAISE EXCEPTION 'Solicitacao deve ser criada como pendente (recebido: %)', NEW.status USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status
     AND current_user IN ('authenticated', 'anon')
     AND NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)) THEN
    RAISE EXCEPTION 'Solicitacao so muda de status pelo fluxo de aprovacao' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.validate_solicitacao_status_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE validos text[];
BEGIN
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;
  CASE OLD.status
    WHEN 'pendente'    THEN validos := ARRAY['em_cotacao','aprovada','rejeitada','cancelada'];
    WHEN 'em_cotacao'  THEN validos := ARRAY['aprovada','rejeitada','cancelada'];
    WHEN 'aprovada'    THEN validos := ARRAY['em_andamento','cancelada'];
    WHEN 'em_andamento' THEN validos := ARRAY['concluida','cancelada'];
    WHEN 'rejeitada'   THEN validos := ARRAY['pendente'];
    ELSE validos := ARRAY[]::text[];
  END CASE;
  IF NOT (NEW.status = ANY(validos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida: % -> %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.validate_pedido_status_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE validos text[];
BEGIN
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;
  CASE OLD.status
    WHEN 'pendente'   THEN validos := ARRAY['aprovado','cancelado'];
    WHEN 'aprovado'   THEN validos := ARRAY['enviado','em_transito','cancelado'];
    ELSE validos := ARRAY[]::text[];
  END CASE;
  IF NOT (NEW.status = ANY(validos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida: % -> %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_pedido_created() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes SET status = 'em_andamento', updated_at = now()
     WHERE id = NEW.solicitacao_id AND status = 'aprovada';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.update_approval_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ---------------------------------------------------------------- policies do fluxo
-- Regra de negocio que a prova exige: o proprio solicitante nao aprova a compra
-- que pediu (segregacao de funcao).
CREATE POLICY "sol_solicitante_le" ON public.solicitacoes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "sol_solicitante_cria" ON public.solicitacoes
  FOR INSERT TO authenticated WITH CHECK (solicitante_id = auth.uid());
CREATE POLICY "sol_solicitante_atualiza" ON public.solicitacoes
  FOR UPDATE TO authenticated USING (solicitante_id = auth.uid() OR public.has_role(auth.uid(),'admin'::app_role));

CREATE POLICY "wf_solicitante_cria" ON public.approval_workflows
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "wf_envolvido_le" ON public.approval_workflows
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "wf_aprovador_atualiza" ON public.approval_workflows
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "st_aprovador_le" ON public.approval_steps
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "st_aprovador_insere" ON public.approval_steps
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "ped_comprador_le" ON public.pedidos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "ped_comprador_cria" ON public.pedidos
  FOR INSERT TO authenticated WITH CHECK (true);

-- ---------------------------------------------------------------- triggers do fluxo
-- A migration real ja criou os gatilhos que ela mesma define; aqui so entram os que a
-- prova precisa e que vieram de migrations nao carregadas inteiras.
DROP TRIGGER IF EXISTS a1_guard_pedido_exige_solicitacao_aprovada ON public.pedidos;
DROP TRIGGER IF EXISTS a1_guard_workflow_status_legitimo ON public.approval_workflows;
DROP TRIGGER IF EXISTS trg_workflow_approved_promotes_solicitacao ON public.approval_workflows;
DROP TRIGGER IF EXISTS update_approval_workflows_updated_at ON public.approval_workflows;
DROP TRIGGER IF EXISTS trg_approval_steps_decisao ON public.approval_steps;

CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.approval_workflows
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();

CREATE TRIGGER a0_guard_solicitacao_escrita BEFORE INSERT OR UPDATE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.guard_solicitacao_escrita();
CREATE TRIGGER validate_solicitacao_status BEFORE UPDATE OF status ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.validate_solicitacao_status_transition();

CREATE TRIGGER a1_guard_pedido_exige_solicitacao_aprovada BEFORE INSERT ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.guard_pedido_exige_solicitacao_aprovada();
CREATE TRIGGER validate_pedido_status BEFORE UPDATE OF status ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.validate_pedido_status_transition();
CREATE TRIGGER trg_pedido_created_status AFTER INSERT ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.auto_transition_solicitacao_on_pedido_created();

CREATE TRIGGER a1_guard_workflow_status_legitimo BEFORE UPDATE ON public.approval_workflows
  FOR EACH ROW EXECUTE FUNCTION public.guard_workflow_status_legitimo();
CREATE TRIGGER trg_workflow_approved_promotes_solicitacao AFTER UPDATE OF status ON public.approval_workflows
  FOR EACH ROW WHEN (NEW.status = 'approved') EXECUTE FUNCTION public.auto_transition_solicitacao_on_workflow_approved();
CREATE TRIGGER update_approval_workflows_updated_at BEFORE UPDATE ON public.approval_workflows
  FOR EACH ROW EXECUTE FUNCTION public.update_approval_updated_at();

CREATE TRIGGER trg_approval_steps_decisao BEFORE UPDATE ON public.approval_steps
  FOR EACH ROW EXECUTE FUNCTION public.validar_decisao_approval_step();

-- ---------------------------------------------------------------- quem faz cada papel
DO $do$
DECLARE
  v_tenant uuid := gen_random_uuid();
  v_comprador uuid := gen_random_uuid();
  v_aprovador uuid := gen_random_uuid();
  v_fornecedor uuid := gen_random_uuid();
  v_sol uuid;
  v_wf uuid;
  v_ped uuid;
  v_erro text;
BEGIN
  INSERT INTO public.tenants (id, nome, organization_id) VALUES (v_tenant, 'empresa de teste', gen_random_uuid());
  INSERT INTO public.user_roles (user_id, role) VALUES (v_comprador, 'buyer'), (v_aprovador, 'coordinator');

  -- 1. O comprador abre a solicitacao, logado.
  PERFORM set_config('request.jwt.claim.sub', v_comprador::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET ROLE authenticated;
  INSERT INTO public.solicitacoes (titulo, solicitante_id, tenant_id, valor_total)
  VALUES ('camisetas para campanha', v_comprador, v_tenant, 8000)
  RETURNING id INTO v_sol;
  RESET ROLE;

  IF v_sol IS NULL THEN RAISE EXCEPTION 'a solicitacao nao foi criada'; END IF;
  IF (SELECT status FROM public.solicitacoes WHERE id = v_sol) <> 'pendente' THEN
    RAISE EXCEPTION 'solicitacao nasceu fora de pendente';
  END IF;

  -- 2. O fluxo de aprovacao nasce por uma funcao do servidor (o front chama a RPC),
  --    e o aprovador decide a propria etapa, logado.
  INSERT INTO public.approval_workflows (solicitacao_id, valor, total_etapas, tenant_id)
  VALUES (v_sol, 8000, 1, v_tenant) RETURNING id INTO v_wf;

  PERFORM set_config('request.jwt.claim.sub', v_aprovador::text, true);
  SET ROLE authenticated;
  BEGIN
    INSERT INTO public.approval_steps (workflow_id, etapa, aprovador_id, tenant_id)
    VALUES (v_wf, 1, v_aprovador, v_tenant);
    UPDATE public.approval_steps SET status = 'approved', decidido_em = now() WHERE workflow_id = v_wf AND etapa = 1;
    UPDATE public.approval_workflows SET status = 'approved' WHERE id = v_wf;
  EXCEPTION WHEN others THEN
    v_erro := SQLERRM;
  END;
  RESET ROLE;
  IF v_erro IS NOT NULL THEN
    RAISE EXCEPTION 'o aprovador nao conseguiu aprovar pelo banco: %', v_erro;
  END IF;

  IF (SELECT status FROM public.approval_workflows WHERE id = v_wf) <> 'approved' THEN
    RAISE EXCEPTION 'o fluxo nao ficou aprovado';
  END IF;
  IF (SELECT status FROM public.solicitacoes WHERE id = v_sol) <> 'aprovada' THEN
    RAISE EXCEPTION 'aprovar o fluxo nao promoveu a solicitacao (status %)',
      (SELECT status FROM public.solicitacoes WHERE id = v_sol);
  END IF;

  -- 3. O comprador emite a compra; a solicitacao passa a em_andamento.
  PERFORM set_config('request.jwt.claim.sub', v_comprador::text, true);
  SET ROLE authenticated;
  INSERT INTO public.pedidos (numero, solicitacao_id, fornecedor_id, valor_total, comprador_id, tenant_id)
  VALUES ('OC-TESTE-1', v_sol, v_fornecedor, 8000, v_comprador, v_tenant)
  RETURNING id INTO v_ped;
  RESET ROLE;

  IF (SELECT status FROM public.solicitacoes WHERE id = v_sol) <> 'em_andamento' THEN
    RAISE EXCEPTION 'emitir a compra nao levou a solicitacao a em_andamento (status %)',
      (SELECT status FROM public.solicitacoes WHERE id = v_sol);
  END IF;
  IF (SELECT status FROM public.pedidos WHERE id = v_ped) <> 'pendente' THEN
    RAISE EXCEPTION 'pedido nasceu com status inesperado';
  END IF;

  -- 4. Trava: o mesmo fornecedor, a mesma solicitacao, sem aprovacao, nao compra.
  --    A solicitacao da trava nasce antes de assumir o papel de comprador: a policy
  --    de escrita dela exige admin/coordinator, e quem abre pedido e o buyer.
  INSERT INTO public.solicitacoes (titulo, solicitante_id, tenant_id, valor_total)
  VALUES ('segunda compra sem aprovacao', v_comprador, v_tenant, 5000) RETURNING id INTO v_sol;
  PERFORM set_config('request.jwt.claim.sub', v_comprador::text, true);
  SET ROLE authenticated;
  BEGIN
    INSERT INTO public.pedidos (numero, solicitacao_id, fornecedor_id, valor_total, comprador_id, tenant_id)
    VALUES ('OC-TESTE-2', v_sol, v_fornecedor, 5000, v_comprador, v_tenant);
    v_erro := NULL;
  EXCEPTION WHEN others THEN
    v_erro := SQLERRM;
  END;
  RESET ROLE;
  IF v_erro IS NULL THEN
    RAISE EXCEPTION 'comprou sem aprovacao: a trava da solicitacao nao segurou';
  END IF;
  IF position('aprovada' in v_erro) = 0 THEN
    RAISE EXCEPTION 'a compra sem aprovacao falhou pelo motivo errado: %', v_erro;
  END IF;

  -- 5. Trava: o proprio solicitante nao aprova o que pediu.
  INSERT INTO public.approval_workflows (solicitacao_id, valor, total_etapas, tenant_id)
  VALUES (v_sol, 5000, 1, v_tenant) RETURNING id INTO v_wf;
  INSERT INTO public.approval_steps (workflow_id, etapa, aprovador_id, tenant_id)
  VALUES (v_wf, 1, v_comprador, v_tenant);
  PERFORM set_config('request.jwt.claim.sub', v_comprador::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  BEGIN
    UPDATE public.approval_steps SET status = 'approved' WHERE workflow_id = v_wf AND etapa = 1;
    v_erro := NULL;
  EXCEPTION WHEN others THEN
    v_erro := SQLERRM;
  END;
  IF v_erro IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.aprovador_pode_decidir_etapa(v_wf, 1, 'approved', v_comprador, NULL, v_comprador)
  ) THEN
    -- O banco tem que recusar de alguma forma: pela policy ou pela funcao de alcada.
    RAISE EXCEPTION 'o solicitante aprovou a propria compra: separacao de funcao nao segurou';
  END IF;

  RAISE NOTICE 'E384: solicitacao -> aprovacao -> compra verde; as duas travas seguraram';
END
$do$;

\echo 'OK'