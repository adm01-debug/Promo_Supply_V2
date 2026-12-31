import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import { logger } from '@/lib/logger';
import { useWorkflowDLQ } from './useWorkflowDLQ';
import { useApprovalRules } from './useApprovalRules';
import { useApprovalHistory } from './useApprovalHistory';
import { LIMITE_ETAPAS_APROVACAO } from '@/pages/aprovacoes/aprovacoesData';
import type {
  ApprovalWorkflow,
  ApprovalWorkflowWithRelations,
  ApprovalStep,
} from './approvalWorkflowTypes';

export type {
  ApprovalRule, ApprovalDelegation, ApprovalWorkflow,
  ApprovalWorkflowWithRelations, ApprovalStep, ApprovalHistory,
} from './approvalWorkflowTypes';

// Module-level guard so only one consumer drives escalation polling.
// `latestCheckEscalations` is a ref updated on every render so the interval
// always calls the freshest closure (avoids stale user/org/fetch bindings).
let escalationRefCount = 0;
let escalationIntervalId: ReturnType<typeof setInterval> | null = null;
let latestCheckEscalations: (() => Promise<void>) | null = null;

/**
 * F-022 refactor: useApprovalWorkflow is now a composition facade.
 * Business logic lives in focused sub-hooks:
 *   - useApprovalRules    → rules/delegations CRUD + findApplicableRuleRPC
 *   - useApprovalHistory  → fetchHistory / fetchAllHistory
 * Workflow state (pending workflows/steps) and step actions remain here.
 */
// O erro do PostgREST e um objeto simples ({ message, details, hint }), nao um
// Error: `String(error)` imprimiria "[object Object]" na tela (QA 251).
const mensagemDeErro = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : ((error as { message?: string } | null)?.message ?? String(error));

export const useApprovalWorkflow = () => {
  const { user, organizationId, tenantId } = useAuth();
  const [workflows, setWorkflows] = useState<ApprovalWorkflowWithRelations[]>([]);
  const [pendingSteps, setPendingSteps] = useState<ApprovalStep[]>([]);
  // Tudo o que ja passou pela aprovacao existe so no espelho filtrado de pendentes
  // ate aqui: sem estas duas listas a tela de Aprovacoes nao tinha como contar
  // decididos nem medir tempo de decisao (QA 099/100).
  const [allWorkflows, setAllWorkflows] = useState<ApprovalWorkflowWithRelations[]>([]);
  const [allSteps, setAllSteps] = useState<ApprovalStep[]>([]);
  const [loading, setLoading] = useState(false);
  // Falha de leitura nao pode virar "nada pendente" (QA 251): os fetches abaixo
  // engoliam o erro no logger, entao a tela de aprovacoes anunciava "todas as
  // solicitacoes foram processadas" quando a consulta tinha falhado.
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const fetchesEmCursoRef = useRef(0);

  const iniciarFetch = useCallback(() => {
    fetchesEmCursoRef.current += 1;
    setFetching(true);
  }, []);

  const encerrarFetch = useCallback(() => {
    fetchesEmCursoRef.current = Math.max(0, fetchesEmCursoRef.current - 1);
    if (fetchesEmCursoRef.current === 0) setFetching(false);
  }, []);

  const rulesApi = useApprovalRules();
  const historyApi = useApprovalHistory();
  const { pushToDLQ, dlqEntries, retryableEntries, retryEntry, removeEntry, clearDLQ } = useWorkflowDLQ();

  // Stable refs to rulesApi methods (rulesApi object literal is rebuilt each render
  // — including it in a useEffect dep array triggers an infinite re-run).
  const fetchRulesRef = useRef(rulesApi.fetchRules);
  const fetchDelegationsRef = useRef(rulesApi.fetchDelegations);
  fetchRulesRef.current = rulesApi.fetchRules;
  fetchDelegationsRef.current = rulesApi.fetchDelegations;

  // ── Workflow / step fetches ──────────────────────────────────────────────

/**
 * QA J3-19: `approvalWorkflowTypes.ts` declarava `solicitacoes.solicitante` e
 * `categorias.nome`, mas o select nunca trazia nenhum dos dois -- todo card da
 * fila de aprovacao mostrava solicitante "Sistema" e categoria "Geral", e a
 * busca por nome de solicitante nao achava ninguem.
 */
const SELECT_WORKFLOW_COM_RELACOES =
  '*, solicitacoes:solicitacoes(numero, titulo, prioridade, solicitante_id), categorias:categorias(nome)';

/**
 * `solicitacoes.solicitante_id` nao tem chave estrangeira para `profiles`
 * (conferido em information_schema), entao o PostgREST nao consegue embutir o
 * nome: ele vem numa segunda consulta e e anexado na forma que a UI ja espera.
 */
async function anexarSolicitantes(
  linhas: ApprovalWorkflowWithRelations[],
): Promise<ApprovalWorkflowWithRelations[]> {
  const ids = [
    ...new Set(
      linhas
        .map((linha) => linha.solicitacoes?.solicitante_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (ids.length === 0) return linhas;

  const { data, error } = await supabase.from('profiles').select('user_id, full_name').in('user_id', ids);
  if (error) {
    // O nome e complemento: sem ele o card ainda mostra numero, valor e prazo.
    logger.warn('Nao foi possivel resolver o nome dos solicitantes da fila', { error });
    return linhas;
  }

  const nomePorId = new Map((data ?? []).map((perfil) => [perfil.user_id, perfil.full_name]));
  return linhas.map((linha) => {
    const id = linha.solicitacoes?.solicitante_id;
    if (!id || !linha.solicitacoes) return linha;
    return {
      ...linha,
      solicitacoes: { ...linha.solicitacoes, solicitante: { full_name: nomePorId.get(id) ?? null } },
    };
  });
}


  const fetchPendingWorkflows = useCallback(async () => {
    if (!user || !organizationId) return;
    iniciarFetch();
    try {
      const { data, error } = await supabase
        .from('approval_workflows')
        .select(SELECT_WORKFLOW_COM_RELACOES)
        .eq('status', 'pending')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setWorkflows(await anexarSolicitantes((data ?? []) as unknown as ApprovalWorkflowWithRelations[]));
      setFetchError(null);
    } catch (error) {
      logger.error('Error fetching workflows', { error });
      setFetchError(mensagemDeErro(error));
    } finally {
      encerrarFetch();
    }
  }, [user, organizationId, iniciarFetch, encerrarFetch]);

  const fetchPendingSteps = useCallback(async () => {
    if (!user || !organizationId) return;
    iniciarFetch();
    try {
      // A etapa pode ser minha por nome, por delegacao ou pelo papel: quem sabe e o banco.
      const { data, error } = await supabase.rpc('alcada_minhas_etapas')
        .order('prazo_limite', { ascending: true });
      if (error) throw error;
      setPendingSteps((data || []) as ApprovalStep[]);
      setFetchError(null);
    } catch (error) {
      logger.error('Error fetching pending steps', { error });
      setFetchError(mensagemDeErro(error));
    } finally {
      encerrarFetch();
    }
  }, [user, organizationId, iniciarFetch, encerrarFetch]);

  const fetchAllWorkflows = useCallback(async () => {
    if (!user || !organizationId) return;
    try {
      const { data, error } = await supabase
        .from('approval_workflows')
        .select(SELECT_WORKFLOW_COM_RELACOES)
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(LIMITE_ETAPAS_APROVACAO);
      if (error) throw error;
      setAllWorkflows(await anexarSolicitantes((data ?? []) as unknown as ApprovalWorkflowWithRelations[]));
      setFetchError(null);
    } catch (error) {
      // QA-100: engolir o erro aqui fazia a tela de Aprovacoes mostrar 0
      // aprovadas / 0 rejeitadas / 0 escalacoes e "nenhuma decisao registrada"
      // como se fosse o estado real da operacao.
      logger.error('Error fetching all workflows', { error });
      setFetchError(mensagemDeErro(error));
    }
  }, [user, organizationId]);

  const fetchAllSteps = useCallback(async () => {
    if (!user || !organizationId) return;
    try {
      const { data, error } = await supabase.from('approval_steps').select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      setAllSteps((data || []) as ApprovalStep[]);
      setFetchError(null);
    } catch (error) {
      logger.error('Error fetching all steps', { error });
      setFetchError(mensagemDeErro(error));
    }
  }, [user, organizationId]);

  // ── Workflow creation ────────────────────────────────────────────────────

  /**
   * Quem abre o fluxo e o banco, quando a solicitacao tem valor (migration
   * 20270111173000): faixa, papel, prazo e aviso saem de la, para a compra feita na
   * tela e para a que chega de fora. Aqui so se pede de novo, quando a regra ou o
   * aprovador faltavam na hora.
   */
  const createWorkflow = useCallback(async (solicitacaoId: string): Promise<boolean> => {
    try {
      setLoading(true);
      const { data, error } = await supabase.rpc('alcada_reprocessar', { p_solicitacao: solicitacaoId });
      if (error) throw error;
      if (!data) {
        toast.error('Nenhuma regra de aprovação para este valor. Cadastre a regra e reprocesse.');
        return false;
      }
      await fetchPendingWorkflows();
      return true;
    } catch (error) {
      logger.error('Error creating workflow', { error, solicitacaoId });
      toast.error('Erro ao abrir a aprovação');
      return false;
    } finally { setLoading(false); }
  }, [fetchPendingWorkflows]);

  // ── Step actions ─────────────────────────────────────────────────────────

  const approveStep = useCallback(async (stepId: string, comentario?: string, fromDLQ = false): Promise<boolean> => {
    try {
      setLoading(true);
      const { data: step, error: stepError } = await supabase.from('approval_steps')
        .select('*, approval_workflows(*)')
        .eq('id', stepId).single();
      if (stepError) throw stepError;

      const workflow = step.approval_workflows;

      // A ordem das etapas e pre-condicao, nao ordenacao de exibicao: aprovar a
      // ultima etapa primeiro fechava o workflow com as anteriores pendentes e o
      // trigger liberava a solicitacao. Reaprovar etapa ja decidida tambem passa.
      if (workflow?.status !== 'pending') {
        toast.error('Este fluxo de aprovação já foi encerrado.');
        return false;
      }
      if (step.status !== 'pending') {
        toast.error('Esta etapa já foi decidida.');
        return false;
      }
      if (step.etapa !== workflow.etapa_atual) {
        toast.error(`Etapa fora de ordem: agora é a vez da etapa ${workflow.etapa_atual}.`);
        logger.error('Aprovacao fora de ordem recusada', {
          stepId, etapa: step.etapa, etapaAtual: workflow.etapa_atual,
        });
        return false;
      }

      // Segregacao de funcao: quem criou a solicitacao nao decide a propria aprovacao.
      if (workflow.solicitacao_id) {
        const { data: solicitacao } = await supabase.from('solicitacoes')
          .select('solicitante_id').eq('id', workflow.solicitacao_id).single();
        if (solicitacao?.solicitante_id && solicitacao.solicitante_id === user?.id) {
          logger.error('Aprovacao recusada por segregacao de funcao', { stepId });
          toast.error('Segregação de funções: a solicitação não pode ser aprovada por quem a criou.');
          // A recusa precisa virar registro: o KPI "Violacoes Bloqueadas" de
          // Workflow & Compliance conta estas tentativas em audit_logs.
          const { error: auditError } = await supabase.from('audit_logs').insert({
            action_type: 'block',
            entity_type: 'configuracao',
            entity_description: 'SoD Violation: tentativa de aprovar a propria solicitacao',
            entity_id: stepId,
            metadata: { origem: 'useApprovalWorkflow', workflow_id: step.workflow_id, solicitacao_id: workflow.solicitacao_id },
            tenant_id: resolverTenantId(tenantId, organizationId),
          });
          if (auditError) logger.error('Recusa por segregacao de funcao nao registrada', { stepId, error: auditError });
          return false;
        }
      }

      // O RLS filtra a linha em silencio: update de 0 linhas volta sem erro. Sem
      // conferir as linhas afetadas o hook anunciava "aprovacao registrada" e a
      // solicitacao ficava parada na etapa (mesmo padrao de useSolicitacoes).
      const { data: stepAtualizado, error: updateError } = await supabase.from('approval_steps').update({
        status: 'approved', aprovador_efetivo_id: user?.id, comentario,
        decidido_em: new Date().toISOString(),
      }).eq('id', stepId).eq('status', 'pending').eq('etapa', workflow.etapa_atual).select('id');
      if (updateError) throw updateError;
      if (!stepAtualizado?.length) {
        logger.error('Aprovacao nao gravada: 0 linhas afetadas (RLS)', { stepId });
        toast.error('Aprovação não gravada: você não tem permissão para aprovar esta etapa.');
        return false;
      }

      const { data: allSteps } = await supabase.from('approval_steps').select('*').eq('workflow_id', step.workflow_id);
      const allOtherSteps = allSteps?.filter(s => s.id !== stepId) || [];
      const aindaPendentes = allOtherSteps.filter(s => s.status === 'pending');
      const allApproved = aindaPendentes.length === 0
        && allOtherSteps.every(s => s.status === 'approved' || s.status === 'skipped');

      if (allApproved) {
        const { data: current } = await supabase.from('approval_workflows').select('status').eq('id', step.workflow_id).single();
        if (current?.status === 'pending') {
          await supabase.from('approval_workflows').update({ status: 'approved', updated_at: new Date().toISOString() }).eq('id', step.workflow_id);
        }
        toast.success('Aprovação finalizada! Solicitação liberada.');
      } else {
        // Concluir so quando nao sobrar nenhuma etapa pendente: a busca para frente
        // escondia as pendentes anteriores e fechava o fluxo antes do fim.
        const nextStep = aindaPendentes
          .filter(s => s.etapa > step.etapa)
          .sort((a, b) => a.etapa - b.etapa)[0];
        if (nextStep) {
          await supabase.from('approval_workflows').update({ etapa_atual: nextStep.etapa, updated_at: new Date().toISOString() }).eq('id', step.workflow_id);
        }
      }

      await supabase.from('approval_history').insert({
        tenant_id: resolverTenantId(tenantId, organizationId),
        workflow_id: step.workflow_id, step_id: stepId, acao: 'approved',
        usuario_id: user?.id, usuario_nome: user?.email, detalhes: { comentario },
      });
      toast.success('Aprovação registrada com sucesso');
      await fetchPendingSteps();
      await fetchPendingWorkflows();
      return true;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      logger.error('Error approving step', { error });
      if (!fromDLQ) {
        pushToDLQ('approve_step', { stepId, comentario, userId: user?.id }, errMsg);
        toast.error('Erro ao aprovar — salvo para reprocessamento');
      }
      return false;
    } finally { setLoading(false); }
  }, [user, fetchPendingSteps, fetchPendingWorkflows, organizationId, tenantId, pushToDLQ]);

  const rejectStep = useCallback(async (stepId: string, comentario: string, fromDLQ = false): Promise<boolean> => {
    try {
      setLoading(true);
      const { data: step, error: stepError } = await supabase.from('approval_steps')
        .select('*, approval_workflows(solicitacao_id)').eq('id', stepId).single();
      if (stepError) throw stepError;

      // Segregacao de funcao, como em approveStep: quem criou tambem nao rejeita.
      const solicitacaoId = step.approval_workflows?.solicitacao_id;
      if (solicitacaoId) {
        const { data: solicitacao } = await supabase.from('solicitacoes')
          .select('solicitante_id').eq('id', solicitacaoId).single();
        if (solicitacao?.solicitante_id && solicitacao.solicitante_id === user?.id) {
          logger.error('Rejeicao recusada por segregacao de funcao', { stepId });
          toast.error('Segregação de funções: a solicitação não pode ser rejeitada por quem a criou.');
          // `await`: o builder do PostgREST so envia a requisicao quando alguem o aguarda.
          await supabase.from('audit_logs').insert({
            action_type: 'block',
            entity_type: 'configuracao',
            entity_description: 'SoD Violation: tentativa de rejeitar a propria solicitacao',
            entity_id: stepId,
            metadata: { origem: 'useApprovalWorkflow', workflow_id: step.workflow_id, solicitacao_id: solicitacaoId },
            tenant_id: resolverTenantId(tenantId, organizationId),
          });
          return false;
        }
      }

      const { data: stepRejeitado, error: rejectUpdateError } = await supabase.from('approval_steps').update({
        status: 'rejected', aprovador_efetivo_id: user?.id, comentario,
        decidido_em: new Date().toISOString(),
      }).eq('id', stepId).select('id');
      if (rejectUpdateError) throw rejectUpdateError;
      if (!stepRejeitado?.length) {
        logger.error('Rejeicao nao gravada: 0 linhas afetadas (RLS)', { stepId });
        toast.error('Rejeição não gravada: você não tem permissão para rejeitar esta etapa.');
        return false;
      }
      await supabase.from('approval_workflows').update({ status: 'rejected', updated_at: new Date().toISOString() }).eq('id', step.workflow_id);
      await supabase.from('approval_steps').update({ status: 'skipped', comentario: 'Workflow rejected at previous step' })
        .eq('workflow_id', step.workflow_id).eq('status', 'pending');
      // O trigger do banco só promove para 'aprovada' quando o workflow é aprovado;
      // sem este update a solicitação ficaria 'pendente' para sempre após uma rejeição.
      const { data: workflow } = await supabase.from('approval_workflows')
        .select('solicitacao_id').eq('id', step.workflow_id).single();
      if (workflow?.solicitacao_id) {
        // Mesma armadilha da etapa: a solicitacao tem RLS propria, entao o update
        // pode casar 0 linhas e voltar sem erro — a etapa ficava 'rejected' e a
        // solicitacao seguia 'pendente' para sempre, sem ninguem saber.
        const { data: solicitacaoRejeitada, error: erroRejeicao } = await supabase.from('solicitacoes')
          .update({ status: 'rejeitada', updated_at: new Date().toISOString() })
          .eq('id', workflow.solicitacao_id)
          .in('status', ['pendente', 'em_cotacao'])
          .select('id');
        if (erroRejeicao) throw erroRejeicao;
        if (!solicitacaoRejeitada?.length) {
          // 0 linhas tambem e o resultado normal quando a solicitacao ja nao esta
          // pendente (ex.: rejeitada antes). So alarmar se o estado final estiver errado.
          const { data: atual } = await supabase.from('solicitacoes')
            .select('status').eq('id', workflow.solicitacao_id).single();
          if (atual?.status !== 'rejeitada') {
            logger.error('Solicitacao nao marcada como rejeitada (RLS)', {
              solicitacaoId: workflow.solicitacao_id, statusAtual: atual?.status,
            });
            toast.error('Etapa rejeitada, mas a solicitação não foi marcada como rejeitada: você não tem permissão para alterar esta solicitação.');
            await fetchPendingSteps();
            await fetchPendingWorkflows();
            return false;
          }
        }
      }
      await supabase.from('approval_history').insert({
        tenant_id: resolverTenantId(tenantId, organizationId),
        workflow_id: step.workflow_id, step_id: stepId, acao: 'rejected',
        usuario_id: user?.id, usuario_nome: user?.email, detalhes: { comentario },
      });
      toast.success('Rejeição registrada');
      await fetchPendingSteps();
      await fetchPendingWorkflows();
      return true;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      logger.error('Error rejecting step', { error });
      if (!fromDLQ) {
        pushToDLQ('reject_step', { stepId, comentario, userId: user?.id }, errMsg);
        toast.error('Erro ao rejeitar — salvo para reprocessamento');
      }
      return false;
    } finally { setLoading(false); }
  }, [user, fetchPendingSteps, fetchPendingWorkflows, organizationId, tenantId, pushToDLQ]);

  // ── Dead-letter queue retry ─────────────────────────────────────────────
  // Re-dispatches a stored DLQ operation through the real action. Uses
  // retryEntry's handler contract so success removes the entry and a failure
  // increments retryCount/backoff (see useWorkflowDLQ).
  const retryDLQEntry = useCallback(async (entryId: string): Promise<boolean> => {
    const entries = dlqEntries;
    const entry = entries.find(e => e.id === entryId);
    if (!entry) return false;

    const handler = async (payload: Record<string, unknown>): Promise<boolean> => {
      switch (entry.type) {
        case 'approve_step': {
          const stepId = String(payload.stepId ?? '');
          return approveStep(stepId, typeof payload.comentario === 'string' ? payload.comentario : undefined, true);
        }
        case 'reject_step': {
          const stepId = String(payload.stepId ?? '');
          return rejectStep(stepId, typeof payload.comentario === 'string' ? payload.comentario : '', true);
        }
        case 'create_workflow': {
          return createWorkflow(String(payload.solicitacaoId ?? ''));
        }
        default:
          return false;
      }
    };

    return retryEntry(entryId, handler);
  }, [dlqEntries, retryEntry, approveStep, rejectStep, createWorkflow]);

  // ── Escalation polling (leitura: quem escala e o cron do servidor) ────────

  /**
   * QA J3-17: este polling de 60s ESCREVIA no banco -- marcava o workflow como
   * 'escalated' com o privilegio do usuario da aba aberta e so depois tentava
   * criar a etapa do novo aprovador. O INSERT da etapa exige admin/coordinator
   * pela policy de `approval_steps`, e o INSERT do historico ia sem
   * `usuario_id`, violando o WITH CHECK: para um comprador comum os dois eram
   * recusados em silencio e o workflow ficava 'escalated' sem nenhuma etapa
   * pendente -- a aprovacao morria ali, sem aparecer para ninguem e sem erro na
   * tela. Rodava em toda aba aberta, para qualquer papel.
   *
   * Quem escala e o cron `approval-escalation-check` (a cada 15 min, edge
   * `check-approval-escalations`), que roda com service_role, cria a etapa nova
   * e desfaz o escalonamento se ela nao nascer. Aqui ficou so a releitura, que
   * era o proposito declarado ("local UX guard"): a tela recebe o que o
   * servidor decidiu, sem decidir nada.
   */
  const checkEscalations = useCallback(async () => {
    if (!organizationId) return;
    await Promise.all([fetchPendingWorkflows(), fetchPendingSteps()]);
  }, [fetchPendingWorkflows, fetchPendingSteps, organizationId]);

  // ── Bootstrap ────────────────────────────────────────────────────────────

  useEffect(() => {
    void Promise.all([
      fetchRulesRef.current(),
      fetchDelegationsRef.current(),
      fetchPendingWorkflows(),
      fetchPendingSteps(),
      fetchAllWorkflows(),
      fetchAllSteps(),
    ]);
  }, [fetchPendingWorkflows, fetchPendingSteps, fetchAllWorkflows, fetchAllSteps]);

  useEffect(() => {
    latestCheckEscalations = checkEscalations;
    escalationRefCount += 1;
    if (escalationRefCount === 1) {
      escalationIntervalId = setInterval(() => {
        void latestCheckEscalations?.();
      }, 60000);
    }
    return () => {
      escalationRefCount = Math.max(0, escalationRefCount - 1);
      if (escalationRefCount === 0) {
        if (escalationIntervalId !== null) {
          clearInterval(escalationIntervalId);
          escalationIntervalId = null;
        }
        latestCheckEscalations = null;
      }
    };
  }, [checkEscalations]);

  return {
    // State
    rules: rulesApi.rules,
    delegations: rulesApi.delegations,
    workflows,
    pendingSteps,
    allWorkflows,
    allSteps,
    allHistory: historyApi.allHistory,
    loading: loading || rulesApi.loading || fetching,
    // QA-100: o erro de leitura do historico vem do hook de historico e precisa
    // chegar junto, senao a lista de decisoes mente sozinha.
    error: fetchError ?? historyApi.erroHistorico,
    // Fetches
    fetchRules: rulesApi.fetchRules,
    fetchDelegations: rulesApi.fetchDelegations,
    fetchPendingWorkflows,
    fetchPendingSteps,
    fetchAllWorkflows,
    fetchAllSteps,
    fetchHistory: historyApi.fetchHistory,
    fetchAllHistory: historyApi.fetchAllHistory,
    // Rule/delegation mutations
    saveRule: rulesApi.saveRule,
    deleteRule: rulesApi.deleteRule,
    saveDelegation: rulesApi.saveDelegation,
    deleteDelegation: rulesApi.deleteDelegation,
    // Workflow actions
    createWorkflow,
    approveStep,
    rejectStep,
    checkEscalations,
    // Dead-letter queue
    workflowDLQ: { dlqEntries, retryableEntries, retryEntry, removeEntry, clearDLQ },
    retryDLQEntry,
  };
};
