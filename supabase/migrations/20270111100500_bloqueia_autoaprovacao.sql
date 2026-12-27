-- Quem criou a solicitação não aprova nem rejeita a própria solicitação (decisão do dono,
-- 27/12/2026). Antes a regra só existia na tela de etapas e na policy do aprovador comum:
-- admin/coordinator aprovavam direto em solicitacoes/approval_steps/approval_workflows, e
-- escolher a cotação vencedora também promovia a própria solicitação.
--
-- O criador também não apaga nem cancela o fluxo, não apaga, pula nem delega etapa da própria
-- solicitação, não muda o prazo dela, não apaga o valor estimado e não aumenta valor ou
-- quantidade depois de aprovada.
--
-- Só vale para requisição de usuário (auth.uid() preenchido): rotinas e service_role seguem.
-- Se o aprovador da etapa é o criador, o banco passa a etapa a outro admin/coordinator.
--
-- Idempotente: CREATE OR REPLACE, DROP TRIGGER IF EXISTS e INSERT ... WHERE NOT EXISTS.

-- (1) solicitacoes: status, troca de solicitante, valor apagado e aumento de valor ou quantidade
-- depois de aprovada.
CREATE OR REPLACE FUNCTION public.guard_solicitacao_escrita()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  -- Segregação de função: vale para qualquer papel, inclusive admin/coordinator, e dentro
  -- de função SECURITY DEFINER (auth.uid() continua sendo o de quem chamou).
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.solicitante_id = auth.uid() AND NEW.status IN ('aprovada', 'rejeitada', 'em_andamento', 'concluida') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
    ELSE
      IF OLD.solicitante_id = auth.uid() AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovada', 'rejeitada') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
      -- Apagar e informar de novo refaria a alçada (b0_recalcular_ao_informar_valor) e aprovaria
      -- a solicitação por cima do fluxo aberto ou da rejeição.
      IF OLD.solicitante_id = auth.uid() AND OLD.valor_estimado IS NOT NULL AND NEW.valor_estimado IS NULL THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar o valor estimado dela' USING ERRCODE = '42501';
      END IF;
      -- Sem isto o criador nascia abaixo do piso (auto-aprovada) e elevava o valor depois.
      IF OLD.solicitante_id = auth.uid() AND OLD.status IN ('aprovada', 'em_andamento')
         AND (COALESCE(NEW.valor_estimado, 0) > COALESCE(OLD.valor_estimado, 0)
           OR NEW.quantidade > OLD.quantidade
           OR NEW.quantidade_compra > COALESCE(OLD.quantidade_compra, OLD.quantidade)) THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aumentar o valor nem a quantidade depois de aprovada' USING ERRCODE = '42501';
      END IF;
      IF current_user IN ('authenticated', 'anon') AND OLD.solicitante_id IS NOT NULL
         AND NEW.solicitante_id IS DISTINCT FROM OLD.solicitante_id THEN
        RAISE EXCEPTION 'O solicitante de uma solicitação não pode ser trocado' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  -- Sistema (postgres/service_role, funções SECURITY DEFINER), admin e coordinator passam.
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'coordinator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Solicitação deve ser criada como pendente (recebido: %)', NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.organization_id IS NOT NULL AND NEW.organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
      RAISE EXCEPTION 'Organização da solicitação não é a do usuário' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: fora da própria solicitação ainda não aprovada, só o status pode mudar.
  IF NOT (OLD.solicitante_id = auth.uid() AND OLD.status IN ('pendente', 'rejeitada'))
     AND (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'Sem permissão para alterar esta solicitação' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- (2) etapas: nascem pendentes, o criador não decide, apaga, pula, delega nem muda o prazo (a
-- escalada automática pula a vencida), e não ficam com o criador nem com quem ele delegou.
-- SECURITY DEFINER para ler auth.users (banido/excluído). has_role() não serve aqui: em
-- sessão de usuário ele devolve false para terceiros; por isso user_roles direto.
CREATE OR REPLACE FUNCTION public.guard_autoaprovacao_etapa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_fluxo uuid;
  v_criador uuid;
  v_gestor uuid;
  v_sem_regra boolean;
  v_regra jsonb;
  v_designado boolean;
  v_outro uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_fluxo := OLD.workflow_id;
  ELSE
    v_fluxo := NEW.workflow_id;
  END IF;
  -- Exclusão em cascata (da solicitação ou do fluxo): o pai já saiu e v_criador fica nulo.
  SELECT s.solicitante_id, s.aprovador_id, w.rule_id IS NULL,
         CASE WHEN jsonb_typeof(r.aprovadores) = 'array' THEN r.aprovadores ELSE '[]'::jsonb END
    INTO v_criador, v_gestor, v_sem_regra, v_regra
    FROM public.approval_workflows w
    JOIN public.solicitacoes s ON s.id = w.solicitacao_id
    LEFT JOIN public.approval_rules r ON r.id = w.rule_id
   WHERE w.id = v_fluxo;

  IF TG_OP = 'DELETE' THEN
    IF v_criador = auth.uid() THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar etapa de aprovação dela' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'pending' THEN
        RAISE EXCEPTION 'approval_steps: a etapa nasce pendente' USING ERRCODE = '42501';
      END IF;
    ELSIF v_criador = auth.uid()
          AND (NEW.status IS DISTINCT FROM OLD.status
            OR NEW.aprovador_efetivo_id IS DISTINCT FROM OLD.aprovador_efetivo_id
            OR NEW.delegacao_id IS DISTINCT FROM OLD.delegacao_id
            OR NEW.prazo_limite IS DISTINCT FROM OLD.prazo_limite) THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprovar, rejeitar, pular, delegar nem mudar o prazo de etapa dela' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- A triagem (fluxo sem regra) já grava o delegado em aprovador_id, sem delegacao_id.
    v_designado := NEW.aprovador_id = v_criador
      OR (v_sem_regra AND v_gestor = v_criador
          AND EXISTS (SELECT 1 FROM public.approval_delegations d
                       WHERE d.delegante_id = v_criador AND d.delegado_id = NEW.aprovador_id
                         AND d.ativo AND now() BETWEEN d.data_inicio AND d.data_fim));
    -- Delegação que cai no criador é desfeita (decide o delegante); a que parte do criador
    -- também: quem cria não escolhe quem decide no lugar dele.
    IF v_designado OR NEW.aprovador_efetivo_id = v_criador THEN
      NEW.aprovador_efetivo_id := NULL;
      NEW.delegacao_id := NULL;
    END IF;
    IF v_designado THEN
      SELECT u.id INTO v_outro
        FROM public.user_tenants ut
        JOIN public.tenants t ON t.id = ut.tenant_id
        JOIN auth.users u ON u.id = ut.user_id
       WHERE t.organization_id = (SELECT organization_id FROM public.tenants WHERE id = NEW.tenant_id)
         AND u.id <> v_criador
         AND u.deleted_at IS NULL
         AND (u.banned_until IS NULL OR u.banned_until < now())
         AND EXISTS (SELECT 1 FROM public.user_roles ur
                      WHERE ur.user_id = u.id AND ur.role IN ('admin', 'coordinator'))
       -- Quem já decide outro nível deste fluxo (etapa gravada ou aprovador da regra) só
       -- entra se não houver outro: uma pessoa não decide dois níveis.
       ORDER BY (
                  EXISTS (SELECT 1 FROM public.approval_steps x
                           WHERE x.workflow_id = NEW.workflow_id
                             AND u.id IN (x.aprovador_id, x.aprovador_efetivo_id))
                  OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_regra) a
                              WHERE COALESCE(NULLIF(a ->> 'user_id', ''), a ->> 'id') = u.id::text)
                ),
                u.last_sign_in_at DESC NULLS LAST,
                u.id
       LIMIT 1;
      -- Sem outro admin/coordinator a etapa fica como veio: o criador não consegue decidir.
      NEW.aprovador_id := COALESCE(v_outro, NEW.aprovador_id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_autoaprovacao_etapa() FROM PUBLIC, anon, authenticated;

-- "b_" roda depois de a_fill_tenant_id (ordem alfabética): o tenant já está preenchido.
DROP TRIGGER IF EXISTS b_guard_autoaprovacao_etapa ON public.approval_steps;
CREATE TRIGGER b_guard_autoaprovacao_etapa
  BEFORE INSERT OR UPDATE OR DELETE ON public.approval_steps
  FOR EACH ROW EXECUTE FUNCTION public.guard_autoaprovacao_etapa();

-- (3) fluxos: nascem pendentes e o criador não muda o status (cancelado, a decisão sairia das
-- etapas) nem os apaga. INVOKER: ele sempre enxerga a própria.
CREATE OR REPLACE FUNCTION public.guard_autoaprovacao_fluxo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Na exclusão da própria solicitação (cascata) ela já saiu, e o EXISTS não acha nada.
    IF EXISTS (SELECT 1 FROM public.solicitacoes s
                WHERE s.id = OLD.solicitacao_id AND s.solicitante_id = auth.uid()) THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar o fluxo de aprovação dela' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'approval_workflows: o fluxo nasce pendente' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status
        AND EXISTS (SELECT 1 FROM public.solicitacoes s
                     WHERE s.id = OLD.solicitacao_id AND s.solicitante_id = auth.uid()) THEN
    RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprovar, rejeitar nem cancelar o fluxo dela' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_autoaprovacao_fluxo() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS b_guard_autoaprovacao_fluxo ON public.approval_workflows;
CREATE TRIGGER b_guard_autoaprovacao_fluxo
  BEFORE INSERT OR UPDATE OR DELETE ON public.approval_workflows
  FOR EACH ROW EXECUTE FUNCTION public.guard_autoaprovacao_fluxo();

-- (4) escolher a cotação não aprova a própria solicitação, e a escolha não é desfeita.
-- "auth.uid() IS NULL OR": sem ele, rotina em linha sem solicitante nunca promoveria
-- (NULL IS DISTINCT FROM NULL é falso).
CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'aprovada' AND OLD.status IS DISTINCT FROM 'aprovada' AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND (auth.uid() IS NULL OR s.solicitante_id IS DISTINCT FROM auth.uid())
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status <> 'approved'
      );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_cotacao_approved_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.selecionada = true AND (OLD.selecionada IS DISTINCT FROM NEW.selecionada) AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND (auth.uid() IS NULL OR s.solicitante_id IS DISTINCT FROM auth.uid())
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status <> 'approved'
      );
  END IF;
  RETURN NEW;
END;
$$;

-- (5) baseline: sem isto o scan_security_definer_drift abre alerta.
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', 'guard_autoaprovacao_etapa', 'public.guard_autoaprovacao_etapa()',
       'decisao_dono_autoaprovacao_20261227', now(),
       'gatilho; lê auth.users para achar o aprovador substituto; sem EXECUTE pela API'
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b
    WHERE b.function_signature = 'public.guard_autoaprovacao_etapa()'
 );

-- Prova
DO $$
DECLARE
  f text;
BEGIN
  IF (SELECT count(*) FROM pg_trigger
       WHERE NOT tgisinternal AND tgenabled <> 'D'
         -- os dois gatilhos das aprovações precisam cobrir também o DELETE (bit 8)
         AND (tgname NOT LIKE 'b_guard_autoaprovacao%' OR tgtype & 8 = 8)
         AND ((tgname = 'b_guard_autoaprovacao_etapa' AND tgrelid = 'public.approval_steps'::regclass)
           OR (tgname = 'b_guard_autoaprovacao_fluxo' AND tgrelid = 'public.approval_workflows'::regclass)
           OR (tgname = 'a0_guard_solicitacao_escrita' AND tgrelid = 'public.solicitacoes'::regclass))) <> 3 THEN
    RAISE EXCEPTION 'autoaprovacao: gatilho ausente ou desligado';
  END IF;
  IF pg_get_functiondef('public.guard_solicitacao_escrita()'::regprocedure) NOT LIKE '%autoaprovacao%nem a quantidade%' THEN
    RAISE EXCEPTION 'autoaprovacao: guard_solicitacao_escrita sem o bloqueio';
  END IF;
  FOREACH f IN ARRAY ARRAY['public.auto_transition_solicitacao_on_cotacao_approval()',
                           'public.trg_cotacao_approved_transition()'] LOOP
    IF pg_get_functiondef(f::regprocedure) NOT LIKE '%IS DISTINCT FROM auth.uid()%' THEN
      RAISE EXCEPTION 'autoaprovacao: % ainda promove a solicitação do próprio usuário', f;
    END IF;
  END LOOP;
  IF has_function_privilege('authenticated', 'public.guard_autoaprovacao_etapa()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.guard_autoaprovacao_etapa()', 'EXECUTE') THEN
    RAISE EXCEPTION 'autoaprovacao: guard_autoaprovacao_etapa exposta pela API';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.security_definer_baseline
                  WHERE function_signature = 'public.guard_autoaprovacao_etapa()') THEN
    RAISE EXCEPTION 'autoaprovacao: função fora do security_definer_baseline';
  END IF;
END $$;
