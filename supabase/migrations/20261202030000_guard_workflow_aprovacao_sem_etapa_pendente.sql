-- ============================================================================
-- Etapa 093: usuario COMUM podia marcar uma compra como aprovada.
--
-- Medido em producao em 2026-12-02 (`pg_policies` de `approval_workflows`):
--   "Users can manage their organization workflows" | ALL | {public}
--     USING  organization_id IN (select current_organization_id from profiles ...)
--     WITH CHECK: nenhum  -> o Postgres reusa o USING
--
-- Politicas permissivas sao OR. Entao qualquer usuario da organizacao passa no
-- USING (linha antiga) e no WITH CHECK (linha nova) por essa politica, sem
-- precisar de papel nenhum. A politica "Admins and coordinators can update
-- workflows" nao restringe nada: ela so ADICIONA um caminho.
--
-- Reproduzido em Postgres local com as 6 politicas de producia copiadas:
--   usuario sem nenhuma linha em user_roles, mesma organizacao
--   UPDATE approval_workflows SET status='approved', etapa_atual=3  -> UPDATE 1
--   resultado: status=approved com 2 etapas ainda 'pending', valor 50.000
--
-- POR QUE O GATILHO, E NAO MEXER NA POLITICA: tirar a escrita daquela politica
-- ALL quebraria a criacao de solicitacao. `useSolicitacoes.ts:262` chama
-- `createWorkflow` como o proprio solicitante, e o INSERT em
-- `useApprovalWorkflow.ts:210` mais o UPDATE de `total_etapas` em :286 passam
-- hoje por essa politica -- a politica de INSERT exige admin/coordinator. Um
-- solicitante comum deixaria de conseguir abrir solicitacao com alcada, que e
-- justamente o caminho que as etapas 073/074 mandaram para a DLQ.
--
-- O gatilho fecha o que importa, sem esse risco: vale para qualquer caminho de
-- escrita, independente de qual politica autorizou, e barra a transicao
-- ilegitima em vez de barrar a tabela.
--
-- Regras (so para chamada de usuario: `authenticated`/`anon`; service_role e as
-- edges passam, como nos outros guards deste repositorio):
--   1. status -> 'approved' exige ZERO etapas 'pending' e nenhuma 'rejected'
--   2. status -> 'rejected' exige ao menos uma etapa 'rejected'
--   3. `valor` e `solicitacao_id` nao mudam depois de criados -- mudar o valor
--      mudaria qual alcada se aplicava a compra
--
-- Conferido contra os caminhos reais do front, que continuam passando:
--   approveStep  (useApprovalWorkflow.ts:377) marca a etapa 'approved' ANTES e
--                so aprova o workflow quando nao sobra pendente
--   rejectStep   (:418,428) marca a etapa 'rejected' ANTES do workflow
--   escalacao    (:532 e supabase/functions/check-approval-escalations) usa
--                status 'escalated', que o gatilho nao restringe
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_workflow_status_legitimo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_pendentes INTEGER;
  v_rejeitadas INTEGER;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca
  -- quem chamou: sem ler o papel do JWT o guard nunca dispararia (foi o defeito
  -- de 20261201210000). Leitura em bloco proprio porque sem JWT isto estoura.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  -- 3. Valor e solicitacao sao imutaveis.
  IF NEW.solicitacao_id IS DISTINCT FROM OLD.solicitacao_id THEN
    RAISE EXCEPTION 'A solicitacao de um fluxo de aprovacao nao pode ser trocada'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.valor IS DISTINCT FROM OLD.valor THEN
    RAISE EXCEPTION 'O valor de um fluxo de aprovacao nao pode ser alterado (mudaria a alcada aplicada)'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT
    count(*) FILTER (WHERE s.status = 'pending'),
    count(*) FILTER (WHERE s.status = 'rejected')
    INTO v_pendentes, v_rejeitadas
  FROM public.approval_steps s
  WHERE s.workflow_id = NEW.id;

  -- 1. Aprovar exige que nao sobre etapa pendente nem rejeitada.
  IF NEW.status = 'approved' THEN
    IF v_pendentes > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ainda ha % etapa(s) pendente(s)', v_pendentes
        USING ERRCODE = '42501';
    END IF;
    IF v_rejeitadas > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ha % etapa(s) rejeitada(s)', v_rejeitadas
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- 2. Rejeitar exige uma etapa rejeitada de fato.
  IF NEW.status = 'rejected' AND v_rejeitadas = 0 THEN
    RAISE EXCEPTION 'Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.guard_workflow_status_legitimo() IS
  'Etapa 093: barra transicao ilegitima de status em approval_workflows feita por usuario (authenticated/anon). Aprovar exige zero etapa pendente e zero rejeitada; rejeitar exige etapa rejeitada; valor e solicitacao_id sao imutaveis. Necessario porque a politica "Users can manage their organization workflows" (ALL, public, sem WITH CHECK) deixa qualquer membro da organizacao gravar na tabela.';

-- Prefixo `a1_` para ordenar antes de gatilhos de negocio (mesmo padrao de
-- `a1_guard_pedido_exclusao_por_status`): a recusa tem de vir antes de qualquer
-- efeito colateral de outro gatilho.
DROP TRIGGER IF EXISTS a1_guard_workflow_status_legitimo ON public.approval_workflows;
CREATE TRIGGER a1_guard_workflow_status_legitimo
  BEFORE UPDATE ON public.approval_workflows
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_workflow_status_legitimo();
