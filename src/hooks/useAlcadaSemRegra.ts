import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export interface SolicitacaoSemAlcada {
  solicitacaoId: string;
  valor: number;
  categoriaId?: string;
  organizationId: string;
  tenantId: string;
  userId?: string;
  motivo: string;
}

const MOTIVO_MAX = 500;

/**
 * Registra no banco a solicitacao que ficou sem regra de alcada nem gestor de
 * centro de custo. Antes so existia a DLQ no localStorage: quem reprocessava
 * era o navegador que criou a solicitacao, e limpar o navegador apagava o
 * rastro de que aquela compra andou sem aprovacao.
 */
export const useCallbackSemAlcada = () => {
  const registrarSemAlcada = useCallback(async (item: SolicitacaoSemAlcada) => {
    try {
      const { data: existente, error: erroBusca } = await supabase
        .from('approval_workflows')
        .select('id')
        .eq('solicitacao_id', item.solicitacaoId)
        .limit(1);
      if (erroBusca) throw erroBusca;
      if (existente?.length) return;

      const prazoLimite = new Date();
      prazoLimite.setHours(prazoLimite.getHours() + 24);
      const { error, count } = await supabase.from('approval_workflows').insert({
        solicitacao_id: item.solicitacaoId,
        rule_id: null,
        status: 'pending',
        etapa_atual: 1,
        total_etapas: 0,
        valor: item.valor,
        categoria_id: item.categoriaId,
        prazo_limite: prazoLimite.toISOString(),
        organization_id: item.organizationId,
        tenant_id: item.tenantId,
        motivo_sem_alcada: item.motivo.slice(0, MOTIVO_MAX),
        sem_alcada_registrado_por: item.userId ?? null,
      }, { count: 'exact' });
      if (error) throw error;
      // A policy de INSERT de approval_workflows e' de admin/coordinator. Quem
      // cria a solicitacao pode ser buyer: o PostgREST nao devolve erro de RLS
      // nesse caso, devolve zero linhas. Tratar o zero como sucesso esconderia
      // exatamente o registro que esta function existe para garantir.
      if (!count) {
        logger.error('Solicitacao sem alcada nao registrada no banco (RLS de approval_workflows)', {
          solicitacaoId: item.solicitacaoId,
        });
      }
    } catch (error) {
      logger.error('Falha ao registrar solicitacao sem alcada', { error, solicitacaoId: item.solicitacaoId });
    }
  }, []);

  /**
   * Cria as etapas das regras que ficaram pendentes sem aprovador designado
   * (rule_id preenchido, zero etapas). Idempotente: a policy de escrita de
   * `approval_workflows` passou a aceitar admin/coordinator, e e' o caminho de
   * conserto de quem ve a regra na matriz mas continua sem pendencia em
   * /aprovacoes.
   */
  const reprocessarSemAprovador = useCallback(async (
    organizationId: string,
    tenantId: string,
  ): Promise<number> => {
    const { data, error } = await supabase
      .from('approval_workflows')
      .select('id, rule_id, etapas:approval_steps(id), regra:approval_rules!approval_workflows_rule_id_fkey(aprovadores)')
      .eq('organization_id', organizationId)
      .not('rule_id', 'is', null);
    if (error) throw error;

    const pendentes = (data ?? []) as unknown as Array<{
      id: string;
      rule_id: string;
      etapas: Array<{ id: string }>;
      regra: { aprovadores: Array<{ user_id?: string; id?: string; ordem?: number }> } | null;
    }>;

    let criadas = 0;
    for (const wf of pendentes) {
      if (wf.etapas?.length) continue;
      const ids = (wf.regra?.aprovadores ?? [])
        .map(a => a.user_id || a.id || '')
        .filter(Boolean);
      if (!ids.length) continue;

      const prazoLimite = new Date();
      prazoLimite.setHours(prazoLimite.getHours() + 24);
      const { error: erroStep } = await supabase.from('approval_steps').insert(
        ids.map((aprovadorId, indice) => ({
          workflow_id: wf.id,
          etapa: indice + 1,
          aprovador_id: aprovadorId,
          aprovador_efetivo_id: aprovadorId,
          status: 'pending',
          prazo_limite: prazoLimite.toISOString(),
          organization_id: organizationId,
          tenant_id: tenantId,
        })) as never,
      );
      if (erroStep) {
        logger.error('Falha ao criar etapa de workflow existente', { error: erroStep, workflowId: wf.id });
        continue;
      }
      const { error: erroTotal } = await supabase
        .from('approval_workflows')
        .update({ total_etapas: ids.length })
        .eq('id', wf.id);
      if (erroTotal) {
        logger.error('Etapas criadas mas total_etapas nao atualizado', { error: erroTotal, workflowId: wf.id });
        continue;
      }
      criadas += 1;
    }
    return criadas;
  }, []);

  return { registrarSemAlcada, reprocessarSemAprovador };
};

