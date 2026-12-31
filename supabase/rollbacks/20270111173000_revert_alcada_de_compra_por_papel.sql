-- Volta da 20270111173000. Desliga a alcada por papel e devolve a triagem como estava em 29/12/2026.
-- As colunas, os fluxos e o historico FICAM: nada se apaga. As faixas continuam com a pessoa interina.
-- Fluxo aberto pela regra nova continua valendo: a etapa tem a pessoa escrita, e a tela antiga a decide.
SET LOCAL lock_timeout = '5s';
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'alcada-subir-vencidas';
  END IF;
END
$cron$;
DROP TRIGGER IF EXISTS trg_alcada_acompanha_solicitacao ON public.solicitacoes;
DROP TRIGGER IF EXISTS zz_alcada_exige_aprovacao ON public.solicitacoes;
DROP TRIGGER IF EXISTS c_alcada_guarda_etapa ON public.approval_steps;
DROP TRIGGER IF EXISTS trg_alcada_apos_decisao ON public.approval_steps;
DROP TRIGGER IF EXISTS c_alcada_guarda_fluxo ON public.approval_workflows;
DROP POLICY IF EXISTS approval_steps_titular_do_papel_decide ON public.approval_steps;
CREATE OR REPLACE FUNCTION public.recalcular_solicitacao_ao_informar_valor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_piso numeric;
  v_centro numeric;
  v_aprovador uuid;
  v_total_etapas int;
  v_tenant uuid;
  v_workflow uuid;
BEGIN
  -- So' o caso da triagem: valor que antes nao existia e agora existe, na linha
  -- ainda pendente. Qualquer outro UPDATE segue o fluxo normal do app.
  IF NEW.valor_estimado IS NULL
     OR OLD.valor_estimado IS NOT NULL
     OR NEW.status IS DISTINCT FROM 'pendente'
     OR NEW.triagem_motivo IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_tenant := COALESCE(
    (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
    (SELECT t.id FROM public.tenants t
      WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
      ORDER BY t.created_at LIMIT 1)
  );

  -- Piso: o MENOR limite configurado vence (mesma leitura do trigger de INSERT).
  SELECT min(r.valor_min) INTO v_piso
    FROM public.approval_rules r
   WHERE r.ativo
     AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
       OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));

  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT cc.approval_threshold INTO v_centro
      FROM public.cost_centers cc
     WHERE cc.id = NEW.cost_center_id;
    IF v_centro IS NOT NULL AND v_centro > 0 THEN
      v_piso := least(COALESCE(v_piso, v_centro), v_centro);
    END IF;
  END IF;

  IF v_piso IS NOT NULL AND NEW.valor_estimado < v_piso THEN
    NEW.status := 'aprovada';
  ELSE
    NEW.status := 'em_cotacao';
  END IF;

  -- Fluxo de aprovacao: so' nasce com aprovador de verdade. pproval_steps
  -- tem provador_id NOT NULL; abrir o fluxo sem aprovador explodiria o
  -- UPDATE e o comprador continuaria sem conseguir corrigir o valor. Sem
  -- aprovador, quem coordena o tenant decide (ver o bloco de notificacao).
  IF NEW.status = 'em_cotacao'
     AND NOT EXISTS (
       SELECT 1 FROM public.approval_workflows w
        WHERE w.solicitacao_id = NEW.id
          AND w.status IN ('pending', 'escalated')
     ) THEN
    SELECT count(*) INTO v_total_etapas
      FROM public.approval_rules r
     WHERE r.ativo
       AND NEW.valor_estimado >= r.valor_min
       AND NEW.valor_estimado <= r.valor_max
       AND (r.categoria_id IS NULL OR r.categoria_id = NEW.categoria_id)
       AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
         OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));
    v_total_etapas := GREATEST(COALESCE(v_total_etapas, 0), 1);

    -- get_effective_approver devolve TABELA (uma linha): em expressao escalar use
    -- subconsulta, senao o plpgsql recusa a atribuicao.
    SELECT COALESCE(a.approver_id, NEW.aprovador_id, cc.manager_id) INTO v_aprovador
      FROM (SELECT 1) AS base
      LEFT JOIN LATERAL public.get_effective_approver(NEW.aprovador_id, NEW.categoria_id, NEW.valor_estimado) a ON true
      LEFT JOIN public.cost_centers cc ON cc.id = NEW.cost_center_id;

    IF v_aprovador IS NOT NULL THEN
      INSERT INTO public.approval_workflows (solicitacao_id, status, etapa_atual, total_etapas, valor, categoria_id, tenant_id)
      VALUES (NEW.id, 'pending', 1, v_total_etapas, NEW.valor_estimado, NEW.categoria_id, v_tenant)
      RETURNING id INTO v_workflow;

      INSERT INTO public.approval_steps (workflow_id, etapa, aprovador_id, status)
      VALUES (v_workflow, 1, v_aprovador, 'pending');
    END IF;
  END IF;

  NEW.triagem_em := NULL;

  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT ut.user_id,
         CASE WHEN NEW.status = 'aprovada'
              THEN 'Pedido da triagem liberado (auto-aprovado)'
              ELSE 'Pedido da triagem liberado para cotacao' END,
         'A solicitacao ' || NEW.numero || ' recebeu o valor estimado de R$ ' ||
         replace(to_char(NEW.valor_estimado, 'FM999G999G999D00'), '.', ',') ||
         CASE WHEN NEW.status = 'aprovada'
              THEN ' e foi aprovada automaticamente, abaixo da alcada.'
              ELSE ' e seguiu para cotacao com o fluxo de aprovacao aberto.' END,
         'approval',
         'normal',
         ut.tenant_id,
         '/aprovacoes',
         'Ver aprovacoes'
    FROM public.user_tenants ut
   WHERE ut.tenant_id = v_tenant
     AND ut.role IN ('buyer', 'admin');

  -- Sem aprovador nao ha etapa para abrir: o recado vai para quem decide no
  -- tenant (admin/coordinator) apontando a tela de aprovacoes.
  IF NEW.status = 'em_cotacao' AND v_aprovador IS NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
    SELECT p.user_id,
           'Pedido da triagem espera aprovador',
           'A solicitacao ' || NEW.numero || ' recebeu valor e precisa de aprovador: nao ha regra de alcada nem gestor de centro de custo nesta empresa.',
           'approval',
           'high',
           ut.tenant_id,
           '/aprovacoes',
           'Definir aprovador'
      FROM public.profiles p
      JOIN public.user_tenants ut ON ut.user_id = p.user_id
     WHERE ut.tenant_id = v_tenant
       AND ut.role IN ('admin', 'coordinator')
       AND public.get_user_role(p.user_id) IN ('admin'::app_role, 'coordinator'::app_role)
       AND NOT EXISTS (
             SELECT 1 FROM public.notifications n
              WHERE n.user_id = p.user_id
                AND n.action_url = '/aprovacoes'
                AND n.message LIKE '%' || NEW.numero || '%'
           );
  END IF;

  RETURN NEW;
END;
$function$;
DROP FUNCTION IF EXISTS public.alcada_minhas_etapas(), public.alcada_reprocessar(uuid), public.alcada_subir_vencidas(), public.alcada_apos_decisao(), public.alcada_guarda_fluxo(),
  public.alcada_guarda_etapa(), public.alcada_exige_aprovacao(), public.alcada_acompanha_solicitacao(), public.alcada_cancelar(uuid, text), public.alcada_abrir(uuid),
  public.alcada_como_antes(text[]), public.alcada_como_sistema(), public.alcada_avisar_gestao(uuid, uuid, text, text), public.alcada_avisar_etapa(uuid, text),
  public.alcada_piso(uuid, uuid), public.alcada_regra(numeric, uuid, uuid, uuid), public.alcada_quem_pediu(uuid), public.alcada_rotulo(text),
  public.alcada_sou_titular(text, uuid), public.alcada_titulares(text, uuid);
DELETE FROM public.security_definer_baseline WHERE approved_by = 'migration 20270111173000';
