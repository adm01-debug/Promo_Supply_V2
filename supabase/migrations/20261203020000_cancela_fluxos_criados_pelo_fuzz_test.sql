-- ============================================================================
-- Cancela (NÃO apaga) os 16 fluxos criados pelo teste de fuzzing do CI
-- Data: 2026-12-02
--
-- Causa: o teste supabase/functions/workflow-engine/fuzz.test.ts chama a edge
-- PUBLICADA. Entre 28/11 18:13 e 01/12 20:59 UTC a edge de produção estava
-- desatualizada (o deploy falhava por SUPABASE_ACCESS_TOKEN inválido; corrigido
-- em 01/12, deploy run 46744137581) e aceitou os payloads maliciosos do fuzzer.
-- Ficaram 16 linhas reais em public.workflow_instances com
-- entity_type = ' OR '1'='1, template_id 11111111-…, status 'running', de uma
-- única empresa, aparecendo como fluxos "em andamento".
--
-- O que faz: muda só essas 16 linhas para 'cancelled' (valor do enum
-- workflow_status), preenche completed_at/updated_at e registra cada uma em
-- workflow_audit_log (estado antes/depois). Nada é apagado. Não há tarefas
-- (workflow_tasks) nem aprovações (workflow_approvals) pendentes ligadas a
-- elas (conferido em 02/12, leitura).
--
-- Travas: filtro estrito (template + entity_type exato + status + janela de
-- criação); se encontrar exatamente 0 linhas-alvo, não faz nada (idempotente,
-- já aplicada); se encontrar um número diferente de 16, ABORTA sem mudar nada.
--
-- Rollback (só se necessário):
--   UPDATE public.workflow_instances i
--      SET status = 'running', completed_at = NULL, updated_at = now()
--    FROM public.workflow_audit_log a
--   WHERE a.instance_id = i.id
--     AND a.event_type = 'cancelled_fuzz_test_artifact';
-- ============================================================================

DO $cancela_fuzz$
DECLARE
  v_alvo integer;
BEGIN
  SELECT count(*) INTO v_alvo
    FROM public.workflow_instances
   WHERE template_id = '11111111-1111-1111-1111-111111111111'::uuid
     AND entity_type = ''' OR ''1''=''1'
     AND status = 'running'
     AND started_at >= '2026-11-28 18:00:00+00'
     AND started_at <  '2026-12-01 21:00:00+00';

  IF v_alvo = 0 THEN
    RAISE NOTICE 'Nenhum fluxo de fuzz em running: nada a fazer (já aplicada).';
    RETURN;
  END IF;

  IF v_alvo <> 16 THEN
    RAISE EXCEPTION 'Esperava 16 fluxos de fuzz em running, encontrei %. Nada foi alterado.', v_alvo;
  END IF;

  WITH alvo AS (
    SELECT id, tenant_id, status
      FROM public.workflow_instances
     WHERE template_id = '11111111-1111-1111-1111-111111111111'::uuid
       AND entity_type = ''' OR ''1''=''1'
       AND status = 'running'
       AND started_at >= '2026-11-28 18:00:00+00'
       AND started_at <  '2026-12-01 21:00:00+00'
     FOR UPDATE
  ), atualizado AS (
    UPDATE public.workflow_instances i
       SET status = 'cancelled',
           completed_at = now(),
           updated_at = now()
      FROM alvo
     WHERE i.id = alvo.id
    RETURNING i.id, i.tenant_id
  )
  INSERT INTO public.workflow_audit_log (tenant_id, instance_id, event_type, old_state, new_state)
  SELECT a.tenant_id, a.id, 'cancelled_fuzz_test_artifact',
         jsonb_build_object('status', 'running'),
         jsonb_build_object('status', 'cancelled',
                            'motivo', 'fluxo criado por teste de fuzzing do CI contra edge desatualizada (28/11 a 01/12)')
    FROM atualizado a;
END
$cancela_fuzz$;
