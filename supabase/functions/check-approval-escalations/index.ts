import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { EdgeLogger } from "../_shared/logger.ts";
import { verifyCronSecret, buildCorsHeaders } from "../_shared/security.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";
import { insertNotification } from "../_shared/notifications.ts";

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: cors });
  }
  const cronDenied = verifyCronSecret(req);
  if (cronDenied) return cronDenied;

  // O logger nasce fora do try para o catch conseguir persistir a falha em
  // telemetry_logs: dentro do bloco ele saia do escopo e o catch estourava
  // ReferenceError antes de registrar o erro.
  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger('check-approval-escalations', requestId);

  try {
    logger.info('Starting approval escalation check...');

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find workflows that need escalation
    const now = new Date().toISOString();
    
    // Get pending steps that have exceeded their deadline
    const { data: expiredSteps, error: stepsError } = await supabase
      .from('approval_steps')
      .select(`
        *,
        workflow:approval_workflows!approval_steps_workflow_id_fkey(
          id,
          status,
          valor,
          solicitacao_id,
          tenant_id,
          organization_id,
          etapa_atual,
          rule:approval_rules!approval_workflows_rule_id_fkey(
            id,
            escalacao_automatica,
            escalacao_para,
            tempo_limite_horas
          )
        )
      `)
      .eq('status', 'pending')
      .lt('prazo_limite', now)
      .is('decidido_em', null);

    if (stepsError) {
      logger.error('Error fetching expired steps', { error: stepsError });
      throw stepsError;
    }

    logger.info(`Found expired approval steps`, { count: expiredSteps?.length || 0 });

    const escalatedWorkflows: string[] = [];
    const reminders: string[] = [];
    let warningsSent = 0;

    for (const step of expiredSteps || []) {
      const workflow = step.workflow;
      
      if (!workflow || workflow.status !== 'pending') {
        continue;
      }

      const rule = workflow.rule;
      
      // DD-135 (E369): a subida por prazo so existe nas faixas ate R$ 50 mil e vai para o
      // papel do destino lido AGORA no banco (diretor nas de 2,5-10 mil; finance/socios nas
      // de 10-50 mil). Acima de 50 mil nao sobe. O destino nunca e o proprio aprovador da
      // etapa: nesse caso a faixa apenas lembra. Tudo isso mora em alcada_deve_subir.
      let escalacaoPara: string | null = null;
      if (rule?.escalacao_automatica) {
        const { data: destinoSubida, error: subidaError } = rule.id
          ? await supabase.rpc('alcada_deve_subir', {
            p_rule_id: rule.id,
            p_prazo_limite: step.prazo_limite,
            p_aprovador: step.aprovador_id,
          })
          : { data: null, error: null };
        if (subidaError) {
          logger.error('Error checking escalation destination', { workflowId: workflow.id, error: subidaError });
        } else {
          escalacaoPara = (destinoSubida as string | null) ?? null;
        }
      }

      // Check if automatic escalation is enabled
      if (rule?.escalacao_automatica && escalacaoPara) {
        logger.info(`Escalating workflow`, { workflowId: workflow.id, escalateTo: escalacaoPara });
        
        // A etapa nova precisa ser DECIDIVEL, e e isso que o `status` governa.
        // `approveStep` (src/hooks/useApprovalWorkflow.ts:327) recusa com "Este fluxo
        // de aprovacao ja foi encerrado" quando o status nao e 'pending', e :335 com
        // "Etapa fora de ordem" quando `step.etapa !== workflow.etapa_atual`. Marcar
        // 'escalated' sem avancar `etapa_atual` produzia uma etapa VISIVEL na fila do
        // novo aprovador e impossivel de aprovar -- pior do que nao criar nenhuma,
        // porque ele tenta e nao entende por que nao vai.
        //
        // O escalonamento, entao, nao muda o status: fica registrado em `escalado_em`
        // / `escalado_para` (que e o que o filtro de reescalonamento le, nao o status)
        // e no historico com `acao: 'escalated'`. `etapa_atual` avanca junto com a
        // etapa criada logo abaixo, para a ordem bater.
        const destino = escalacaoPara;
        const etapaEscalada = (workflow.etapa_atual ?? step.etapa ?? 1) + 1;
        const { error: updateWorkflowError } = await supabase
          .from('approval_workflows')
          .update({
            escalado_em: now,
            escalado_para: destino,
            etapa_atual: etapaEscalada,
            updated_at: now
          })
          .eq('id', workflow.id);

        if (updateWorkflowError) {
          logger.error(`Error escalating workflow`, { workflowId: workflow.id, error: updateWorkflowError });
          continue;
        }

        // `approval_history.tenant_id` e `approval_steps.tenant_id` sao NOT NULL e sem
        // default: sem tenant o insert falhava com 23503/23502 e a trilha do
        // escalonamento automatico se perdia (so um console.error). O tenant vem do
        // proprio workflow e, se faltar, da solicitacao vinculada.
        let tenantId: string | null = workflow.tenant_id ?? null;
        if (!tenantId && workflow.solicitacao_id) {
          const { data: solicitacao } = await supabase
            .from('solicitacoes')
            .select('tenant_id')
            .eq('id', workflow.solicitacao_id)
            .maybeSingle();
          tenantId = (solicitacao as { tenant_id?: string | null } | null)?.tenant_id ?? null;
        }

        // QA J3-17: o escalonamento marcava o workflow como 'escalated', pulava a
        // etapa vencida e notificava o destinatario -- sem nunca criar a etapa nova.
        // O avisado abria /aprovacoes e nao tinha nada para decidir: a aprovacao
        // morria ali, sem pendencia para ninguem. A etapa nova nasce aqui, e se ela
        // nao nascer o escalonamento e desfeito para a proxima rodada tentar de novo,
        // em vez de deixar a solicitacao presa.
        const desfazEscalonamento = async (motivo: string) => {
          logger.error(`Escalonamento desfeito: ${motivo}`, { workflowId: workflow.id });
          await supabase
            .from('approval_workflows')
            .update({
              escalado_em: null,
              escalado_para: null,
              etapa_atual: workflow.etapa_atual,
              updated_at: now,
            })
            .eq('id', workflow.id);
        };

        if (!tenantId) {
          await desfazEscalonamento('workflow e solicitacao sem tenant_id');
          continue;
        }

        const horasDoPrazo = Number(rule.tempo_limite_horas) > 0 ? Number(rule.tempo_limite_horas) : 24;
        const { data: novaEtapa, error: novaEtapaError } = await supabase
          .from('approval_steps')
          .insert({
            workflow_id: workflow.id,
            etapa: etapaEscalada,
            aprovador_id: destino,
            organization_id: workflow.organization_id ?? null,
            tenant_id: tenantId,
            prazo_limite: new Date(Date.now() + horasDoPrazo * 3600_000).toISOString(),
          })
          .select('aprovador_id')
          .single();

        if (novaEtapaError) {
          await desfazEscalonamento(`etapa do escalonamento nao foi criada: ${novaEtapaError.message}`);
          continue;
        }

        // Se o destinatario criou a solicitacao, o gatilho do banco passa a etapa a outro
        // admin/coordinator: registro e aviso seguem quem ficou na etapa.
        const destinatario: string = novaEtapa?.aprovador_id ?? destino;
        if (destinatario !== destino) {
          const { error: destinatarioError } = await supabase
            .from('approval_workflows')
            .update({ escalado_para: destinatario })
            .eq('id', workflow.id);
          if (destinatarioError) {
            logger.error('Error recording the substitute approver', { workflowId: workflow.id, error: destinatarioError });
          }
        }

        // Update the step status
        const { error: updateStepError } = await supabase
          .from('approval_steps')
          .update({
            status: 'skipped'
          })
          .eq('id', step.id);

        if (updateStepError) {
          console.error(`Error updating step ${step.id}:`, updateStepError);
        }

        {
          const { error: historyError } = await supabase
            .from('approval_history')
            .insert({
              workflow_id: workflow.id,
              solicitacao_id: workflow.solicitacao_id,
              step_id: step.id,
              acao: 'escalated',
              usuario_id: null,
              usuario_nome: 'Sistema',
              tenant_id: tenantId,
              detalhes: {
                motivo: 'Prazo limite excedido',
                prazo_original: step.prazo_limite,
                escalado_para: destinatario,
                aprovador_original: step.aprovador_id
              }
            });

          if (historyError) {
            logger.error(`Error logging escalation history:`, { workflowId: workflow.id, error: historyError });
          }
        }

        // Create notification for the escalation target
        // `insertNotification` nunca lança: sinaliza o descarte em `ok`/`skipped`,
        // então ler só `error` fazia a notificação perdida passar como enviada.
        const escalationNotif = await insertNotification(supabase, {
            user_id: destinatario,
            type: 'escalation',
            priority: 'high',
            title: 'Aprovação Escalada',
            message: `Uma aprovação foi escalada para você por exceder o prazo limite. Valor: R$ ${workflow.valor?.toLocaleString('pt-BR')}`,
            action_url: '/aprovacoes',
            action_label: 'Ver Aprovação'
          });

        if (!escalationNotif.ok) {
          logger.warn(`Escalation notification not created`, {
            workflowId: workflow.id,
            skipped: escalationNotif.skipped,
            error: escalationNotif.error,
          });
        }

        escalatedWorkflows.push(workflow.id);
      } else {
        // Send reminder if not already sent
        if (!step.lembrete_enviado) {
          logger.info(`Sending reminder for step`, { stepId: step.id });
          
          // Update step to mark reminder as sent
          const { error: reminderError } = await supabase
            .from('approval_steps')
            .update({
              lembrete_enviado: true
            })
            .eq('id', step.id);

          if (reminderError) {
            console.error(`Error marking reminder sent for step ${step.id}:`, reminderError);
          }

          // Create reminder notification
          const reminderNotif = await insertNotification(supabase, {
              user_id: step.aprovador_id,
              type: 'reminder',
              priority: 'medium',
              title: 'Aprovação Pendente - Prazo Expirado',
              message: `Você tem uma aprovação pendente que excedeu o prazo limite. Por favor, analise com urgência.`,
              action_url: '/aprovacoes',
              action_label: 'Ver Aprovação'
            });

          if (!reminderNotif.ok) {
            logger.warn(`Reminder notification not created`, {
              stepId: step.id,
              skipped: reminderNotif.skipped,
              error: reminderNotif.error,
            });
          }

          reminders.push(step.id);
        }
      }
    }

    // Check for steps approaching deadline (send warning)
    const warningTime = new Date();
    warningTime.setHours(warningTime.getHours() + 4); // 4 hours before deadline
    
    const { data: approachingSteps, error: approachingError } = await supabase
      .from('approval_steps')
      .select('*')
      .eq('status', 'pending')
      .gt('prazo_limite', now)
      .lt('prazo_limite', warningTime.toISOString())
      .eq('lembrete_enviado', false);

    if (approachingError) {
      console.error('Error fetching approaching deadline steps:', approachingError);
    } else {
      console.log(`Found ${approachingSteps?.length || 0} steps approaching deadline`);

      for (const step of approachingSteps || []) {
        // Create warning notification
        const warningNotif = await insertNotification(supabase, {
            user_id: step.aprovador_id,
            type: 'warning',
            priority: 'medium',
            title: 'Aprovação com Prazo Próximo',
            message: `Você tem uma aprovação pendente com prazo expirando em breve. Por favor, analise antes do vencimento.`,
            action_url: '/aprovacoes',
            action_label: 'Ver Aprovação'
          });

        if (warningNotif.ok) {
          warningsSent++;
        } else {
          logger.warn(`Warning notification not created`, {
            stepId: step.id,
            skipped: warningNotif.skipped,
            error: warningNotif.error,
          });
        }

        // Mark as warned
        await supabase
          .from('approval_steps')
          .update({ lembrete_enviado: true })
          .eq('id', step.id);
      }
    }

    const result = {
      success: true,
      escalatedWorkflows: escalatedWorkflows.length,
      remindersSent: reminders.length,
      warningsSent,
      timestamp: now
    };

    logger.info('Escalation check completed', { result });

    await recordCronHeartbeat(supabase as any, "check-approval-escalations");
    return new Response(JSON.stringify(result), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Error in escalation check', { error: errorMessage });
    const supabaseForHb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await recordCronHeartbeat(supabaseForHb as any, "check-approval-escalations", errorMessage);
    return new Response(JSON.stringify({
      error: errorMessage,
      success: false
    }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
