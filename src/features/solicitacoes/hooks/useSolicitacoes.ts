import { useCallback, useMemo } from 'react';
import { logger } from '@/lib/logger';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { toast } from '@/lib/feedbackToast';
import { auditHelpers } from '@/services/auditService';
import { useApprovalWorkflow } from '@/hooks/useApprovalWorkflow';
import { escapeIlike } from '@/lib/supabaseQuery';
import type { Database } from '@/integrations/supabase/types';
import { CreateSolicitacaoSchema, type CreateSolicitacaoInput } from '../schemas/solicitacao.schemas';
import { useEmpresaFilter } from '@/features/empresas/hooks/useEmpresaFilter';
import { chamarRpcComEmpresas, type RespostaRpc } from '@/lib/rpcEmpresaFilter';
import { decidirSolicitacao, type DecisaoSolicitacao } from '@/features/aprovacoes/decidirSolicitacao';
import { separarLotePorTransicao } from '@/lib/solicitacoesHelpers';
import { TRANSICOES_SOLICITACAO_BANCO } from '@/lib/statusTransitionsBanco';

const SEM_PERMISSAO = 'sem permissão para alterar esta(s) solicitação(ões)';

/** Aprovar e rejeitar não são mudança de status comum: são decisão de alçada. */
const ehDecisaoDeAlcada = (status: string): status is DecisaoSolicitacao =>
  status === 'aprovada' || status === 'rejeitada';

export type CostCenter = Database['public']['Tables']['cost_centers']['Row'] & {
  manager?: { full_name: string | null } | null;
};

/**
 * Grupo de producao do item (MANUAL P18). Valores iguais ao CHECK de
 * `solicitacoes.grupo_producao` (migration `20261221130000`).
 */
export type GrupoProducao =
  | 'pronta_entrega_liso'
  | 'fabricado_liso'
  | 'fabricado_personalizado'
  | 'gravacao_externa';

/**
 * Colunas novas da migration `20261221130000`. Ficam aqui, e nao em
 * `types.ts` (gerado pelo types-sync), para a UI compilar antes de a migration
 * chegar em producao -- o select so as pede quando ela existir.
 */
export type ColunasGrupoProducao = {
  grupo_producao?: GrupoProducao | null;
  grupo_material?: string | null;
  quantidade_compra?: number | null;
};

export type Solicitacao = Database['public']['Tables']['solicitacoes']['Row'] &
  ColunasGrupoProducao & {
  fornecedor?: { razao_social: string; nome_fantasia: string | null; } | null;
  categoria?: { nome: string; } | null;
  organization?: { name: string; } | null;
  cost_center?: { name: string; code: string; } | null;
};

// Using types from schema
export type { CreateSolicitacaoInput };

/**
 * Colunas lidas pela lista. O `SEM_GRUPO` e o mesmo recorte sem as colunas da
 * migration `20261221130000`; serve de rede quando o front sobe antes dela.
 */
const CAMPOS_SOLICITACAO = `
      id, numero, titulo, descricao, tipo, status, prioridade,
      valor_estimado, quantidade, unidade, data_necessidade,
      triagem_motivo,
      origem_sistema, external_ref, champions_pedido_id, champions_item_id, produto_sku,
      departamento, centro_custo, cost_center_id, categoria_id, fornecedor_id,
      vendedor_nome, vendedor_email,
      justificativa, solicitante_id, aprovador_id, organization_id, tenant_id,
      created_at, updated_at,
      fornecedor:fornecedores(razao_social, nome_fantasia),
      categoria:categorias(nome),
      cost_center:cost_centers(name, code)
`;

const SELECT_SOLICITACOES = CAMPOS_SOLICITACAO.replace(
  'departamento,',
  'grupo_producao, grupo_material, quantidade_compra,\n      departamento,',
);

const SELECT_SOLICITACOES_SEM_GRUPO = CAMPOS_SOLICITACAO;

/**
 * PostgREST responde 42703 (coluna inexistente) ou PGRST204 (schema cache
 * desatualizado) quando a coluna ainda nao chegou ao banco.
 */
export function colunaAusente(error: { code?: string; message?: string }): boolean {
  return (error.code === '42703' || error.code === 'PGRST204') &&
    /grupo_producao|grupo_material|quantidade_compra/.test(error.message ?? '');
}

export interface SolicitacaoFilters {
  /**
   * Recorte por chave. A tela de cotacao abre UMA solicitacao pelo link
   * (`/cotacao?id=` ou `/cotacao/:id`): sem este filtro ela so achava a linha
   * se ela estivesse na primeira pagina (100 linhas mais recentes).
   */
  id?: string;
  search?: string;
  status?: string;
  tipo?: string;
  prioridade?: string;
  /**
   * Recorte por quem pediu ("Meus Itens"). Antes a tela mandava o valor 'OWN'
   * em `status`, que o mapLegacyStatusToDb convertia em 'pendente' - ou seja,
   * o filtro devolvia as solicitacoes pendentes de qualquer pessoa.
   */
  solicitanteId?: string;
  dateFrom?: string;
  dateTo?: string;
  valorMin?: number;
  valorMax?: number;
  page?: number;
  pageSize?: number;
  empresaIds?: string[] | null;
  /**
   * Fila de triagem (`solicitacoes.triagem_motivo`). O recorte precisa ir ao
   * banco: filtrando na tela, os 284 pedidos antigos sem valor nao apareciam
   * quando estavam fora da pagina aberta.
   */
  triagem?: string;
}

const MOTIVO_DEPENDENTES_SOLICITACAO =
  'Solicitação com cotação ou histórico de aprovação não pode ser excluída: use o status Cancelada para encerrar sem perder o histórico.';

/**
 * cotacoes.solicitacao_id e approval_workflows.solicitacao_id estao em ON DELETE
 * CASCADE e approval_history.solicitacao_id em SET NULL: o DELETE apagava as
 * propostas de fornecedor (com preco) e a trilha de aprovacao, ou deixava o
 * historico orfao. A exclusao so passa quando nao ha nenhum desses filhos.
 */
async function solicitacoesComDependentes(ids: string[]): Promise<Set<string>> {
  const [cotacoes, workflows, historico] = await Promise.all([
    supabase.from('cotacoes').select('solicitacao_id').in('solicitacao_id', ids),
    supabase.from('approval_workflows').select('solicitacao_id').in('solicitacao_id', ids),
    supabase.from('approval_history').select('solicitacao_id').in('solicitacao_id', ids),
  ]);

  const erro = cotacoes.error ?? workflows.error ?? historico.error;
  if (erro) throw erro;

  const bloqueados = new Set<string>();
  for (const resultado of [cotacoes, workflows, historico]) {
    const linhas = (resultado.data ?? []) as Array<{ solicitacao_id: string | null }>;
    for (const linha of linhas) {
      if (linha.solicitacao_id) bloqueados.add(linha.solicitacao_id);
    }
  }
  return bloqueados;
}

/**
 * Chave unica da listagem. O prefetch (`src/hooks/usePrefetch.ts`) precisa montar
 * a MESMA chave do hook, senao grava uma entrada que ninguem le. Foi o que
 * aconteceu quando `empresaIds` entrou na chave e o prefetch ficou para tras.
 */
export function solicitacoesQueryKey(
  userId: string | undefined,
  organizationId: string | null | undefined,
  filters?: SolicitacaoFilters,
) {
  return [
    'solicitacoes', userId, organizationId,
    filters?.id, filters?.status, filters?.tipo, filters?.prioridade, filters?.solicitanteId, filters?.search,
    filters?.dateFrom, filters?.dateTo, filters?.valorMin, filters?.valorMax,
    filters?.page, filters?.pageSize,
    filters?.empresaIds,
    filters?.triagem,
  ] as const;
}

export async function fetchSolicitacoesData(userId: string | undefined, organizationId: string | null | undefined, filters?: SolicitacaoFilters) {
  if (!userId || !organizationId) return { data: [], totalCount: 0 };

  const page = filters?.page || 1;
  const pageSize = filters?.pageSize || 100;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const montar = (colunas: string) => {
    let query = supabase
      .from('solicitacoes')
      .select(colunas, { count: 'exact' })
      .order('created_at', { ascending: false })
      .eq('organization_id', organizationId)
      // Etapa E181: arquivada sai da lista padrao, mas continua no banco.
      .is('arquivado_em', null)
      .range(from, to);

    if (filters?.id) query = query.eq('id', filters.id);
    if (filters?.status && filters.status !== 'todas') query = query.eq('status', filters.status);
    if (filters?.tipo && filters.tipo !== 'todos') query = query.eq('tipo', filters.tipo);
    if (filters?.prioridade && filters.prioridade !== 'todas') query = query.eq('prioridade', filters.prioridade);
    if (filters?.solicitanteId) query = query.eq('solicitante_id', filters.solicitanteId);
    if (filters?.search) {
      const s = escapeIlike(filters.search);
        // `departamento` e' o "empresa" do formato legado exibido na tela: sem ele
        // aqui, a busca por empresa passava a ser feita em JS sobre a pagina e
        // escondia os registros das demais paginas.
        query = query.or(`titulo.ilike.%${s}%,numero.ilike.%${s}%,descricao.ilike.%${s}%,departamento.ilike.%${s}%`);
    }
    if (filters?.dateFrom) query = query.gte('data_necessidade', filters.dateFrom);
    if (filters?.dateTo) query = query.lte('data_necessidade', filters.dateTo);
    if (filters?.valorMin !== undefined) query = query.gte('valor_estimado', filters.valorMin);
    if (filters?.valorMax !== undefined) query = query.lte('valor_estimado', filters.valorMax);
    if (filters?.empresaIds) query = query.in('tenant_id', filters.empresaIds);
    if (filters?.triagem) query = query.eq('triagem_motivo', filters.triagem);

    return query;
  };

  let { data, error, count } = await montar(SELECT_SOLICITACOES);
  // A migration do grupo de producao (`20261221130000`) vai pelo caminho da
  // PR e o front pelo deploy automatico: entre um e outro a coluna nao existe
  // e o select inteiro falharia (lista de solicitacoes em branco). Nesse caso
  // pede de novo sem as colunas novas e a tela volta ao comportamento anterior.
  if (error && colunaAusente(error)) {
    ({ data, error, count } = await montar(SELECT_SOLICITACOES_SEM_GRUPO));
  }
  if (error) throw error;
  return { data: (data as unknown as Solicitacao[]) || [], totalCount: count || 0 };
}

export function useSolicitacoes(filters?: SolicitacaoFilters) {
  const { user, organizationId, tenantId } = useAuth();
  const queryClient = useQueryClient();
  const { createWorkflow } = useApprovalWorkflow();

  const queryKey = useMemo(
    () => solicitacoesQueryKey(user?.id, organizationId, filters),
    [user?.id, organizationId, filters],
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchSolicitacoesData(user?.id, organizationId, filters),
    enabled: !!user && !!organizationId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const solicitacoes = useMemo(() => data?.data ?? [], [data]);
  const totalCount = data?.totalCount || 0;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
  }, [queryClient]);

  const createSolicitacao = useCallback(async (input: CreateSolicitacaoInput) => {
    if (!user || !organizationId) { toast.error('Você precisa estar logado em uma organização'); return null; }
    
    const validated = CreateSolicitacaoSchema.safeParse(input);
    if (!validated.success) {
      const errorMsg = validated.error.issues[0]?.message || 'Dados inválidos';
      toast.error(errorMsg);
      return null;
    }

    try {
      logger.info('Criando nova solicitação', { titulo: input.titulo, tipo: input.tipo });

      // Validação de orçamento
      if (input.cost_center_id && input.valor_estimado) {
        const { data: availability, error: budgetError } = await supabase.rpc('check_budget_availability', {
          p_cost_center_id: input.cost_center_id,
          p_valor: input.valor_estimado
        });
        
        if (budgetError) {
          logger.error('Erro ao verificar orçamento', { error: budgetError, costCenterId: input.cost_center_id });
        } else if (availability) {
          const budget = availability as { available: boolean; has_budget?: boolean; message?: string };
          if (budget.has_budget === false) {
            // Centro sem orçamento cadastrado: não há restrição orçamentária a violar.
            logger.info('Centro de custo sem orçamento cadastrado; solicitação segue sem trava orçamentária', {
              costCenterId: input.cost_center_id
            });
          } else if (!budget.available) {
            logger.warn('Saldo insuficiente no centro de custo', {
              costCenterId: input.cost_center_id,
              valor: input.valor_estimado
            });
            toast.error(budget.message || 'Saldo insuficiente no centro de custo.');
            if (input.prioridade !== 'urgente') {
              return null;
            }
            toast.info('Solicitação urgente: ignorando restrição orçamentária temporariamente.');
          }
        }
      }

      const { data: numData } = await supabase.rpc('generate_sequential_number', { prefix: 'SOL', table_name: 'solicitacoes' });
      const numero = numData || `SOL-${Date.now()}`;
      
      const { data: solData, error: solError } = await supabase
        .from('solicitacoes')
        .insert({
          numero, 
          titulo: validated.data.titulo, 
          descricao: validated.data.descricao, 
          tipo: validated.data.tipo,
          prioridade: validated.data.prioridade,
          valor_estimado: validated.data.valor_estimado,
          quantidade: validated.data.quantidade, 
          unidade: validated.data.unidade,
          data_necessidade: validated.data.data_necessidade, 
          departamento: validated.data.departamento,
          centro_custo: validated.data.centro_custo, 
          cost_center_id: validated.data.cost_center_id,
          justificativa: validated.data.justificativa,
          categoria_id: validated.data.categoria_id, 
          solicitante_id: user.id,
          tenant_id: organizationId,
          organization_id: organizationId,
        })
        .select().single();
      
      if (solError) {
        logger.error('Erro ao inserir solicitação no banco', { error: solError });
        // Trava de orcamento no banco (migration 20261205120000): o trigger recusa
        // com P0001 e a mensagem ja explica o saldo. Sem isto o usuario leria o
        // texto cru do Postgres.
        const motivoOrcamento = /orcamento_insuficiente:\s*(.+)/i.exec(solError.message ?? '');
        if (motivoOrcamento) {
          toast.error(motivoOrcamento[1]);
          return null;
        }
        throw solError;
      }

      // Iniciar Workflow de Aprovação se houver valor ou centro de custo.
      // O trigger auto_approve_low_value_solicitacao pode devolver a solicitação já como
      // 'aprovada' (hoje por um limite fixo no banco); criar o workflow nesse caso deixa uma
      // aprovação pendente que ninguém consegue concluir, porque
      // auto_transition_solicitacao_on_workflow_approved só age em 'pendente'/'em_cotacao'.
      const autoAprovada = solData?.status === 'aprovada';
      if (solData && (input.valor_estimado || input.cost_center_id) && !autoAprovada) {
        await createWorkflow(solData.id, input.valor_estimado || 0, input.categoria_id || undefined);
      }

      // QA-073/074: o log de auditoria vivia DENTRO do `if` do workflow, entao
      // solicitacao sem valor e sem centro de custo era criada sem deixar
      // registro nenhum na auditoria. Criacao sempre e' auditada.
      if (solData) {
        await auditHelpers.logCreate(
          'solicitacao',
          solData.id,
          `Solicitação ${solData.numero} criada por ${user.email}`,
          solData
        );
      }

      logger.info('Solicitação criada com sucesso', { id: solData?.id, numero: solData?.numero });
      toast.success(
        autoAprovada
          ? 'Solicitação criada e aprovada automaticamente (valor abaixo do limite de alçada).'
          : 'Solicitação criada e enviada para aprovação!',
      );
      invalidate();
      return solData;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao criar solicitação', { error: msg });
      toast.error('Erro ao criar solicitação: ' + msg);
      return null;
    }
  }, [user, organizationId, invalidate, createWorkflow]);

  const updateSolicitacao = useCallback(async (id: string, updates: Database['public']['Tables']['solicitacoes']['Update']) => {
    try {
      const { data, error } = await supabase.from('solicitacoes').update(updates).eq('id', id).select('id');
      if (error) throw error;
      // RLS filtra a linha em silêncio (0 linhas, sem erro) quando o usuário não pode alterá-la.
      if (!data?.length) throw new Error(SEM_PERMISSAO);
      toast.success('Solicitação atualizada!');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      toast.error('Erro ao atualizar: ' + msg);
      return false;
    }
  }, [invalidate]);

  const updateStatus = useCallback(async (id: string, newStatus: Solicitacao['status']) => {
    const sol = solicitacoes.find(s => s.id === id);
    if (sol) {
      const allowed = TRANSICOES_SOLICITACAO_BANCO[sol.status];
      if (allowed && !allowed.includes(newStatus)) {
        toast.error(`Transição inválida: ${sol.status} → ${newStatus}`);
        return false;
      }
    }
    // QA J3-24: aprovar e rejeitar são decisões de alçada. Esta tela gravava
    // `{ status }` cru, sem conferir fluxo de aprovação aberto e sem nenhum
    // registro de quem decidiu nem de qual valor foi autorizado. A regra mora em
    // `decidirSolicitacao` porque o mesmo furo existia em três telas.
    if (ehDecisaoDeAlcada(newStatus)) {
      const r = await decidirSolicitacao({
        solicitacaoId: id,
        decisao: newStatus,
        tenantId: tenantId ?? organizationId,
        usuarioId: user?.id,
        usuarioNome: user?.email,
        origem: 'lista-solicitacoes',
        valorEstimado: sol?.valor_estimado ?? null,
      });
      if (r.situacao === 'fluxo_aberto') {
        toast.error('Esta solicitação tem fluxo de aprovação aberto: decida pelas etapas em Aprovações.');
        return false;
      }
      if (r.situacao === 'sem_permissao') { toast.error('Erro ao atualizar: ' + SEM_PERMISSAO); return false; }
      if (r.situacao === 'erro') { toast.error('Erro ao atualizar: ' + r.mensagem); return false; }
      if (r.trilhaGravada) toast.success('Solicitação atualizada!');
      else toast.warning('Decisão registrada, mas a trilha de auditoria não foi gravada.');
      invalidate();
      return true;
    }
    return updateSolicitacao(id, { status: newStatus });
  }, [solicitacoes, updateSolicitacao, tenantId, organizationId, user, invalidate]);

  const deleteSolicitacao = useCallback(async (id: string) => {
    let bloqueados: Set<string>;
    try {
      bloqueados = await solicitacoesComDependentes([id]);
    } catch {
      toast.error('Não foi possível conferir o histórico da solicitação. Exclusão cancelada.');
      return false;
    }
    if (bloqueados.has(id)) {
      toast.error(MOTIVO_DEPENDENTES_SOLICITACAO);
      return false;
    }
    try {
      const { data, error } = await supabase.from('solicitacoes').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error(SEM_PERMISSAO);
      toast.success('Solicitação excluída!');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      toast.error('Erro ao excluir: ' + msg);
      return false;
    }
  }, [invalidate]);

  /**
   * Arquiva solicitacoes em vez de apaga-las (etapa E181). Solicitacao e o
   * inicio do rastro de uma compra: apagada, o pedido emitido fica sem origem
   * e a aprovacao sem registro. Arquivar tira da lista sem perder nada.
   */
  const bulkArquivar = useCallback(async (ids: string[]) => {
    try {
      const { data, error } = await supabase
        .from('solicitacoes')
        .update({ arquivado_em: new Date().toISOString() } as unknown as never)
        .in('id', ids)
        .is('arquivado_em', null)
        .select('id');
      if (error) throw error;
      const arquivadas = data?.length ?? 0;
      if (arquivadas > 0) invalidate();
      if (arquivadas === 0) {
        toast.error(`Nenhuma solicitacao foi arquivada: ${SEM_PERMISSAO}.`);
        return false;
      }
      if (arquivadas < ids.length) {
        toast.warning(`${arquivadas} de ${ids.length} solicitacao(oes) arquivada(s). As demais ja estavam arquivadas ou fora do seu alcance.`);
        return false;
      }
      toast.success(`${arquivadas} solicitacao(oes) arquivada(s)!`);
      return true;
    } catch (err: unknown) {
      const msg = (err as { message?: string } | null)?.message || 'Erro desconhecido';
      toast.error('Erro ao arquivar: ' + msg);
      return false;
    }
  }, [invalidate]);
  const bulkDelete = useCallback(async (ids: string[]) => {
    let bloqueados: Set<string>;
    try {
      bloqueados = await solicitacoesComDependentes(ids);
    } catch {
      toast.error('Não foi possível conferir o histórico das solicitações. Exclusão cancelada.');
      return false;
    }
    const liberados = ids.filter((id) => !bloqueados.has(id));
    if (liberados.length === 0) {
      toast.error(MOTIVO_DEPENDENTES_SOLICITACAO);
      return false;
    }
    try {
      const { data, error } = await supabase.from('solicitacoes').delete().in('id', liberados).select('id');
      if (error) throw error;
      const excluidos = data?.length ?? 0;
      if (excluidos > 0) invalidate();
      if (excluidos < ids.length) {
        toast.warning(`${excluidos} de ${ids.length} solicitação(ões) excluída(s). ${MOTIVO_DEPENDENTES_SOLICITACAO}`);
        return false;
      }
      toast.success(`${excluidos} de ${ids.length} solicitação(ões) excluída(s)!`);
      return true;
    } catch (err: unknown) {
      const msg = (err as { message?: string } | null)?.message || 'Erro desconhecido';
      toast.error('Erro ao excluir: ' + msg);
      return false;
    }
  }, [invalidate]);

  // Devolve os ids que mudaram. O aviso de sucesso (com o "Desfazer") é de quem
  // chama; daqui sai só o que não mudou e por quê.
  const bulkUpdateStatus = useCallback(async (ids: string[], newStatus: Solicitacao['status']) => {
    // QA J3-24: a ação em lote gravava `{ status }` cru em N linhas de uma vez --
    // N compras autorizadas num clique, sem fluxo e sem nenhum registro de quem
    // decidiu. Decisão de alçada vai item por item pela mesma regra das outras
    // telas; o resumo diz quantas passaram e por que as demais não.
    if (ehDecisaoDeAlcada(newStatus)) {
      // Mesma matriz da acao individual: o que o trigger recusaria nem sai daqui.
      const aDecidir = ids.filter((id) => {
        const atual = solicitacoes.find((s) => s.id === id)?.status;
        const permitidos = atual ? TRANSICOES_SOLICITACAO_BANCO[atual] : undefined;
        return !permitidos || permitidos.includes(newStatus);
      });
      const invalidas = ids.length - aDecidir.length;
      const resultados = await Promise.all(
        aDecidir.map(async (id) => ({
          id,
          r: await decidirSolicitacao({
            solicitacaoId: id,
            decisao: newStatus,
            tenantId: tenantId ?? organizationId,
            usuarioId: user?.id,
            usuarioNome: user?.email,
            origem: 'lista-solicitacoes-lote',
            valorEstimado: solicitacoes.find((s) => s.id === id)?.valor_estimado ?? null,
          }),
        })),
      );
      const decididas = resultados.filter((x) => x.r.situacao === 'decidida');
      const comFluxo = resultados.filter((x) => x.r.situacao === 'fluxo_aberto').length;
      const semPermissao = resultados.filter((x) => x.r.situacao === 'sem_permissao').length;
      const comErro = resultados.filter((x) => x.r.situacao === 'erro').length;
      const semTrilha = decididas.filter((x) => x.r.situacao === 'decidida' && !x.r.trilhaGravada).length;

      const motivos: string[] = [];
      if (comFluxo > 0) motivos.push(`${comFluxo} com fluxo de aprovação aberto (decida em Aprovações)`);
      if (semPermissao > 0) motivos.push(`${semPermissao} sem permissão`);
      if (comErro > 0) motivos.push(`${comErro} com erro`);
      if (invalidas > 0) motivos.push(`${invalidas} com transição inválida a partir do status atual`);

      const avisos: string[] = [];
      if (motivos.length > 0) {
        avisos.push(`${ids.length - decididas.length} de ${ids.length} solicitação(ões) não atualizada(s): ${motivos.join('; ')}.`);
      }
      if (semTrilha > 0) avisos.push(`${semTrilha} decisão(ões) sem trilha de auditoria gravada.`);
      if (decididas.length === 0) toast.error(avisos.join(' '));
      else if (avisos.length > 0) toast.warning(avisos.join(' '));

      if (decididas.length > 0) invalidate();
      return decididas.length > 0 && decididas.map((x) => x.id);
    }
    // E051: o lote gravava qualquer status em qualquer linha -- dava para "concluir"
    // uma solicitacao que nunca foi aprovada ou reabrir uma cancelada. A selecao
    // passa pelo MESMO mapa de transicao da acao individual e o que nao pode mudar
    // e' recusado antes do update.
    const alvos = ids
      .map((id) => solicitacoes.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => !!s);
    const { aceitos, recusadosCount } = separarLotePorTransicao(alvos, newStatus);
    if (aceitos.length === 0) {
      toast.error(
        recusadosCount > 0
          ? `Nenhuma das ${recusadosCount} solicitação(ões) pode ir para "${newStatus}" a partir do status atual.`
          : 'Nenhuma solicitação encontrada para atualizar.',
      );
      return false;
    }
    try {
      const { data, error } = await supabase.from('solicitacoes').update({ status: newStatus }).in('id', aceitos.map((s) => s.id)).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error(SEM_PERMISSAO);
      if (data.length < ids.length) {
        const motivos: string[] = [];
        if (recusadosCount > 0) motivos.push(`${recusadosCount} com transição inválida a partir do status atual`);
        if (data.length < aceitos.length) motivos.push(`${aceitos.length - data.length} sem permissão`);
        toast.warning(`${ids.length - data.length} de ${ids.length} solicitação(ões) não atualizada(s): ${motivos.join('; ')}.`);
      }
      invalidate();
      return data.map((linha) => linha.id);
    } catch (err: unknown) {
      const msg = (err as { message?: string } | null)?.message || 'Erro desconhecido';
      toast.error('Erro ao atualizar: ' + msg);
      return false;
    }
  }, [invalidate, solicitacoes, tenantId, organizationId, user]);

  const duplicateSolicitacao = useCallback(async (id: string) => {
    const original = solicitacoes.find(s => s.id === id);
    if (!original) { toast.error('Solicitação não encontrada'); return null; }
    return createSolicitacao({
      titulo: `${original.titulo} (Cópia)`,
      descricao: original.descricao || undefined,
      tipo: original.tipo,
      prioridade: original.prioridade as CreateSolicitacaoInput['prioridade'],
      valor_estimado: original.valor_estimado || undefined,
      quantidade: original.quantidade,
      unidade: original.unidade || 'un',
      departamento: original.departamento || undefined,
      centro_custo: original.centro_custo || undefined,
      justificativa: original.justificativa || undefined,
      categoria_id: original.categoria_id || undefined,
    });
  }, [solicitacoes, createSolicitacao]);

  const { data: costCenters = [], isLoading: loadingCostCenters } = useQuery({
    queryKey: ['cost-centers', organizationId],
    queryFn: async () => {
      if (!organizationId) return [] as CostCenter[];
      // RLS already scopes by tenant/group; explicit columns trim payload.
      const { data, error } = await supabase
        .from('cost_centers')
        .select(`
          id, name, code, tenant_id, manager_id, parent_id, is_active,
          department, approval_threshold, total_budget, committed_amount, used_amount,
          created_at, updated_at,
          manager:profiles(full_name)
        `)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return (data || []) as unknown as CostCenter[];
    },
    enabled: !!organizationId,
    staleTime: 300_000,
  });

  return {
    solicitacoes, totalCount, loading: isLoading, error: error?.message || null,
    costCenters, loadingCostCenters,
    refetch, createSolicitacao, updateSolicitacao, updateStatus,
    deleteSolicitacao, bulkArquivar, bulkDelete, bulkUpdateStatus, duplicateSolicitacao,
  };
}

// Hook for KPIs optimized with RPC
export function useSolicitacoesKPIs() {
  // QA-014: o seletor de empresa do topo precisa recortar tambem os cartoes
  // de indicador, nao so a lista. `queryKeyPart` entra na chave para a troca
  // de empresa nao servir o numero da anterior do cache.
  const { empresaIds, queryKeyPart } = useEmpresaFilter();
  const { user, organizationId } = useAuth();
  
  const { data: kpis = { total: 0, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 }, isLoading } = useQuery({
    // Chave dentro do namespace `solicitacoes`: as mutações e o realtime invalidam o
    // prefixo `['solicitacoes']` e o match do TanStack é posicional — um namespace irmão
    // (`solicitacoes-kpis`) ficaria fora do alcance e os cartões nunca atualizariam.
    queryKey: ['solicitacoes', 'kpis', user?.id, organizationId, queryKeyPart],
    queryFn: async () => {
      if (!organizationId) return { total: 0, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 };
      
      // QA-014: o seletor de empresa precisa recortar o KPI, nao so a lista.
      // `types.ts` e gerado pelo types-sync.yml e so ganha `p_empresa_ids`
      // depois do apply da migration 20261201220000 -- dai o cast; o helper
      // cuida da janela entre o deploy do front e o apply.
      const { data, error } = await chamarRpcComEmpresas<unknown, { p_organization_id: string }>(
        (p) => supabase.rpc('get_solicitacoes_kpis', p as never) as unknown as Promise<RespostaRpc<unknown>>,
        { p_organization_id: organizationId },
        empresaIds,
      );
      
      if (error) {
        logger.error('Error fetching Solicitacoes KPIs via RPC', { error });
        throw error;
      }

      return data as {
        total: number;
        pendentes: number;
        emCotacao: number;
        aprovadas: number;
        concluidas: number;
        valorTotal: number;
      };
    },
    enabled: !!user && !!organizationId,
    staleTime: 60_000,
  });

  return { kpis, loading: isLoading };
}