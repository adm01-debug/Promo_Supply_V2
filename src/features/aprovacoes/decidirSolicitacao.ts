import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { motivoOrcamento } from '@/lib/motivoOrcamento';

/**
 * QA J3-24: aprovar uma compra em um clique, sem fluxo e sem registro de quem
 * decidiu nem de qual valor foi autorizado.
 *
 * A causa raiz era alcancavel por TRES telas que faziam
 * `update({ status: 'aprovada' })` cru em `solicitacoes`: o painel de urgencia do
 * dashboard, o Kanban (`src/pages/kanban/KanbanWorkflow.tsx`) e a lista de
 * solicitacoes. Corrigir uma delas deixava as outras abertas, entao a regra mora
 * aqui e as telas chamam.
 *
 * Duas decisoes de negocio embutidas, as duas deliberadas:
 *
 * 1. Com fluxo de aprovacao ABERTO, a tela NAO decide: manda para /aprovacoes,
 *    onde a alcada e as etapas valem. Sem fluxo aberto, decide e GRAVA a trilha.
 *    Bloquear sempre quebraria a operacao -- em producao ha 0 regras de alcada e
 *    0 workflows (medido), logo hoje nenhum fluxo nasce e estas telas sao o unico
 *    caminho de aprovacao que existe.
 *
 * 2. A empresa e resolvida ANTES de montar o payload da trilha. `resolverTenantId`
 *    lanca quando a sessao nao tem empresa, e com a chamada dentro do payload a
 *    trilha nem era tentada -- a decisao ficava gravada sem rastro nenhum. Agora a
 *    falta de empresa e avisada, e a decisao segue registrada no log.
 */
export type DecisaoSolicitacao = 'aprovada' | 'rejeitada';

/** O banco recusa com 42501 e mensagem iniciada em `autoaprovacao` quem decide o que criou. */
export const MENSAGEM_AUTOAPROVACAO =
  'Você criou esta solicitação: outro administrador ou coordenador precisa aprovar ou rejeitar.';

export interface ContextoDaDecisao {
  solicitacaoId: string;
  decisao: DecisaoSolicitacao;
  /** Empresa da sessao: `tenantId ?? organizationId`. Sem ela a trilha nao grava. */
  tenantId: string | null | undefined;
  usuarioId?: string | null;
  usuarioNome?: string | null;
  /** De qual tela veio, para a trilha dizer onde foi decidido. */
  origem: string;
  valorEstimado?: number | null;
}

export type ResultadoDaDecisao =
  | { situacao: 'fluxo_aberto' }
  | { situacao: 'sem_permissao' }
  | { situacao: 'erro'; mensagem: string }
  | { situacao: 'decidida'; trilhaGravada: boolean };

/**
 * Status de `approval_workflows` em que o fluxo AINDA espera decisao.
 *
 * `escalated` entra junto com `pending`: o escalonamento cria uma nova etapa
 * pendente para o gestor (`useApprovalWorkflow.ts`, tanto o polling do navegador
 * quanto o botao "Escalar para gerencia") e deixa o fluxo com esse status. Olhar
 * so `pending` fazia a tela decidir por cima de um fluxo escalado -- justamente o
 * caso em que a alcada subiu de nivel porque o prazo estourou.
 */
const STATUS_DE_FLUXO_ABERTO = ['pending', 'escalated'] as const;

/** Existe fluxo de aprovacao aberto para esta solicitacao? */
async function temFluxoAberto(solicitacaoId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('approval_workflows')
    .select('id')
    .eq('solicitacao_id', solicitacaoId)
    .in('status', STATUS_DE_FLUXO_ABERTO)
    .limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}

export async function decidirSolicitacao(ctx: ContextoDaDecisao): Promise<ResultadoDaDecisao> {
  try {
    if (await temFluxoAberto(ctx.solicitacaoId)) return { situacao: 'fluxo_aberto' };

    const decididoEm = new Date().toISOString();
    const { data, error } = await supabase
      .from('solicitacoes')
      .update(
        ctx.decisao === 'aprovada'
          ? { status: ctx.decisao, data_aprovacao: decididoEm }
          : { status: ctx.decisao },
      )
      .eq('id', ctx.solicitacaoId)
      .select('id');

    if (error?.message.startsWith('autoaprovacao')) {
      return { situacao: 'erro', mensagem: MENSAGEM_AUTOAPROVACAO };
    }
    // `guard_solicitacao_escrita` recusa com 42501 quem nao pode alterar a linha.
    if (error && (error as { code?: string }).code === '42501') return { situacao: 'sem_permissao' };
    if (error) return { situacao: 'erro', mensagem: motivoOrcamento(error) ?? error.message };
    // A RLS filtra a linha em silencio (0 linhas, sem erro) quando nao pode alterar.
    if (!data?.length) return { situacao: 'sem_permissao' };

    const tenant = ctx.tenantId ?? null;
    if (!tenant) {
      logger.error('Decisao gravada sem trilha: sessao sem empresa', {
        solicitacaoId: ctx.solicitacaoId,
        decisao: ctx.decisao,
        origem: ctx.origem,
      });
      return { situacao: 'decidida', trilhaGravada: false };
    }

    const { error: erroTrilha } = await supabase.from('approval_history').insert({
      tenant_id: tenant,
      solicitacao_id: ctx.solicitacaoId,
      acao: ctx.decisao === 'aprovada' ? 'approved' : 'rejected',
      usuario_id: ctx.usuarioId ?? null,
      usuario_nome: ctx.usuarioNome ?? null,
      detalhes: { origem: ctx.origem, valor_estimado: ctx.valorEstimado ?? null },
    });
    if (erroTrilha) {
      logger.error('Decisao gravada sem trilha em approval_history', {
        error: erroTrilha,
        solicitacaoId: ctx.solicitacaoId,
        origem: ctx.origem,
      });
      return { situacao: 'decidida', trilhaGravada: false };
    }

    return { situacao: 'decidida', trilhaGravada: true };
  } catch (error) {
    logger.error('Erro inesperado ao decidir solicitacao', { error, solicitacaoId: ctx.solicitacaoId });
    return { situacao: 'erro', mensagem: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
}
