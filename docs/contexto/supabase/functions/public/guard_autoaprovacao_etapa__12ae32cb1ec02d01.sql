CREATE OR REPLACE FUNCTION public.guard_autoaprovacao_etapa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
