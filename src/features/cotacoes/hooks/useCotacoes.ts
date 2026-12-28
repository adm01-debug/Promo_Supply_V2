import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { motivoOrcamento } from '@/lib/motivoOrcamento';
import { toast } from '@/lib/feedbackToast';
import { auditHelpers } from '@/services/auditService';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import type { Json, Database } from '@/integrations/supabase/types';

export type Cotacao = Database['public']['Tables']['cotacoes']['Row'] & {
  fornecedor?: { id: string; razao_social: string; nome_fantasia: string | null; } | null;
  solicitacao?: { id: string; numero: string; titulo: string; status?: string; produto_id?: string | null; } | null;
  last_follow_up_at?: string | null;
  follow_up_status?: string | null;
};

export interface CreateCotacaoInput {
  solicitacao_id?: string;
  fornecedor_id?: string;
  valor_unitario: number;
  quantidade?: number;
  valor_frete?: number;
  desconto_percentual?: number;
  prazo_entrega?: number;
  validade_proposta?: string;
  condicao_pagamento?: string;
  observacoes?: string;
}

export interface CotacaoFilters {
  solicitacao_id?: string;
  fornecedor_id?: string;
  status?: string;
  /**
   * Opt-in. Com `page`, a consulta pagina no servidor (`.range` + `count`) e
   * `totalCount` passa a valer; sem `page`, a lista completa continua vindo,
   * como `Cotacao.tsx` e `GerarOrdem.tsx` esperam.
   */
  page?: number;
  pageSize?: number;
}

/**
 * `pedidos.cotacao_id` e FK NO ACTION para `cotacoes`: excluir cotacao que ja
 * virou pedido volta 23503 com o texto cru do Postgres. Rede de seguranca da
 * tela, que ja desabilita Excluir quando enxerga o pedido.
 */
export function mensagemExclusaoCotacaoComPedido(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const { code, message, details } = error as { code?: string; message?: string; details?: string };
  if (code !== '23503') return null;
  const texto = `${message ?? ''} ${details ?? ''}`;
  if (!texto.includes('pedidos')) return null;
  return 'Esta cotação não pode ser excluída porque já existe pedido ligado a ela: o preço está congelado no pedido. Cancele ou trate o pedido antes.';
}

async function fetchCotacoesData(userId: string | undefined, organizationId: string | null | undefined, filters?: CotacaoFilters) {
  if (!userId || !organizationId) return { data: [] as Cotacao[], totalCount: 0 };

  const paginar = typeof filters?.page === 'number';
  const pageSize = filters?.pageSize ?? 20;
  const from = ((filters?.page ?? 1) - 1) * pageSize;

  let query = supabase
    .from('cotacoes')
    .select(`
      id, numero, status, solicitacao_id, fornecedor_id,
      valor_unitario, quantidade, valor_total, valor_frete, desconto_percentual,
      prazo_entrega, validade_proposta, condicao_pagamento, observacoes,
      selecionada, justificativa_selecao, score_total, score_preco, score_prazo, score_qualidade,
      currency, moeda, taxa_conversao,
      organization_id, tenant_id, created_at, updated_at,
      last_follow_up_at, follow_up_status,
      fornecedor:fornecedores(id, razao_social, nome_fantasia),
      solicitacao:solicitacoes(id, numero, titulo, status, produto_id)
    `, paginar ? { count: 'exact' } : {})
    .order('score_total', { ascending: false })
    .eq('organization_id', organizationId);

  if (filters?.solicitacao_id) query = query.eq('solicitacao_id', filters.solicitacao_id);
  if (filters?.fornecedor_id) query = query.eq('fornecedor_id', filters.fornecedor_id);
  if (filters?.status && filters.status !== 'todos') query = query.eq('status', filters.status);
  if (paginar) query = query.range(from, from + pageSize - 1);

  const { data, count, error } = await query;
  if (error) throw error;
  const rows = (data as Cotacao[]) || [];
  return { data: rows, totalCount: count ?? rows.length };
}

export function useCotacoes(filters?: CotacaoFilters) {
  const { user, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = useMemo(() => [
    'cotacoes', user?.id, organizationId, filters?.solicitacao_id, filters?.fornecedor_id, filters?.status,
    filters?.page, filters?.pageSize,
  ], [user?.id, organizationId, filters]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchCotacoesData(user?.id, organizationId, filters),
    enabled: !!user && !!organizationId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const cotacoes = useMemo(() => data?.data ?? [], [data]);
  const totalCount = data?.totalCount ?? 0;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['cotacoes'] });
  }, [queryClient]);

  const createCotacao = useCallback(async (input: CreateCotacaoInput) => {
    if (!user || !organizationId) { toast.error('Você precisa estar logado em uma organização'); return null; }
    try {
      logger.info('Adicionando nova cotação', { solicitacaoId: input.solicitacao_id, fornecedorId: input.fornecedor_id });
      const { data: numData } = await supabase.rpc('generate_sequential_number', { prefix: 'COT', table_name: 'cotacoes' });
      const numero = numData || `COT-${Date.now()}`;
      const quantidade = input.quantidade || 1;
      const valorTotal = (input.valor_unitario * quantidade) + (input.valor_frete || 0);

      const { data, error } = await supabase
        .from('cotacoes')
        .insert({
          numero, solicitacao_id: input.solicitacao_id, fornecedor_id: input.fornecedor_id,
          valor_unitario: input.valor_unitario, quantidade, valor_total: valorTotal,
          valor_frete: input.valor_frete || 0, desconto_percentual: input.desconto_percentual || 0,
          prazo_entrega: input.prazo_entrega || 7, validade_proposta: input.validade_proposta,
          condicao_pagamento: input.condicao_pagamento, observacoes: input.observacoes,
          organization_id: organizationId,
          tenant_id: organizationId,
        })
        .select().single();
      if (error) {
        logger.error('Erro ao inserir cotação no banco', { error, input });
        throw error;
      }
      
      // Audit Log
      await auditHelpers.logCreate(
        'cotacao', 
        data.id, 
        `Cotação ${data.numero} criada por ${user.email}`,
        data
      );

      logger.info('Cotação criada com sucesso', { id: data.id, numero: data.numero });

      toast.success('Cotação adicionada com sucesso!');
      invalidate();
      return data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao adicionar cotação', { error: msg, input });
      toast.error('Erro ao adicionar cotação: ' + msg);
      return null;
    }
  }, [user, invalidate, organizationId]);

  const updateCotacao = useCallback(async (id: string, updates: Database['public']['Tables']['cotacoes']['Update']) => {
    try {
      const { data: afetadas, error } = await supabase
        .from('cotacoes')
        .update(updates)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      // O RLS filtra a linha em silencio: 0 linhas e nenhum erro. Sem esta
      // conferencia o toast de sucesso aparecia com o banco intacto.
      if (!afetadas || afetadas.length === 0) {
        logger.error('Cotacao nao gravada: 0 linhas afetadas', { cotacaoId: id });
        toast.error('Nada foi gravado: cotação inexistente ou sem permissão.');
        return false;
      }
      toast.success('Cotação atualizada!');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      toast.error('Erro ao atualizar: ' + msg);
      return false;
    }
  }, [invalidate]);

  const selectCotacao = useCallback(async (id: string, justificativa?: string) => {
    try {
      const cotacao = cotacoes.find(c => c.id === id);
      // O cron check-expiry-alerts marca 'expirada' quando a validade vence e o
      // banco nao deixa sair desse status: aprovar o preco vencido falharia no
      // trigger depois de desmarcar a vencedora anterior.
      if (cotacao?.status === 'expirada') {
        toast.error('Cotação expirada: renove a validade com o fornecedor antes de selecionar.');
        return false;
      }
      logger.info('Selecionando cotação vencedora', { cotacaoId: id, solicitacaoId: cotacao?.solicitacao_id });
      // Uma transacao so no banco (migration 20261231140000). Antes eram dois
      // UPDATE soltos - desmarcar as outras e marcar a nova: quando o primeiro
      // falhava, o segundo marcava assim mesmo e a solicitacao ficava com duas
      // vencedoras (9 solicitacoes em producao em 23/12/2026). `types.ts` e
      // gerado e so ganha esta RPC depois do merge da migration.
      const { error } = await (supabase.rpc as unknown as (
        fn: string, args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>)(
        'selecionar_cotacao_vencedora',
        { p_cotacao_id: id, p_justificativa: justificativa || null },
      );
      if (error) {
        logger.error('Erro ao selecionar cotação vencedora', { error, cotacaoId: id });
        // P0002 (no_data_found) e 42501: a RLS escondeu a linha ou negou a
        // escrita. Sao os casos em que o update antigo devolvia 0 linhas.
        if (error.code === 'P0002' || error.code === '42501') {
          toast.error('Nada foi gravado: cotação inexistente ou sem permissão.');
          return false;
        }
        throw new Error(error.message);
      }

      // Audit Log
      await auditHelpers.logApprove(
        'cotacao',
        id,
        `Cotação selecionada como vencedora para solicitação ${cotacao?.solicitacao?.numero}`,
        { cotacao_id: id, justificativa }
      );

      // O banco so promove a solicitacao a 'aprovada' quando nao existe workflow
      // de alcada pendente (migration _fix_cotacao_nao_aprova_solicitacao). Rele
      // o status para nao anunciar uma aprovacao que o workflow ainda nao deu.
      let solicitacaoAprovada = true;
      if (cotacao?.solicitacao_id) {
        try {
          const { data: sol } = await supabase
            .from('solicitacoes')
            .select('status')
            .eq('id', cotacao.solicitacao_id)
            .maybeSingle();
          solicitacaoAprovada = !sol || ['aprovada', 'em_andamento', 'concluida'].includes(sol.status);
        } catch {
          // Releitura e informativa: sem ela a mensagem volta a ser a antiga.
        }
      }

      logger.info('Fornecedor selecionado com sucesso', { cotacaoId: id, solicitacaoAprovada });
      // Cotacao com workflow de alcada pendente nao aprova a solicitacao.
      toast.success(solicitacaoAprovada
        ? 'Fornecedor selecionado!'
        : 'Fornecedor selecionado. A solicitação aguarda aprovação.');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao selecionar cotação', { error: msg, cotacaoId: id });
      // A selecao aprova a solicitacao: sem saldo o banco desfaz tudo.
      const semSaldo = motivoOrcamento(err);
      toast.error(semSaldo ? `Fornecedor não selecionado: ${semSaldo}` : 'Erro ao selecionar: ' + msg);
      return false;
    }
  }, [cotacoes, invalidate]);

  /**
   * Recusa a proposta. `validate_cotacao_status_transition` so admite
   * 'pendente'/'analisando' -> 'rejeitada', e de 'rejeitada' o unico destino e
   * 'pendente': por isso a tela bloqueia o botao fora desses estados em vez de
   * deixar o trigger estourar.
   */
  const rejectCotacao = useCallback(async (id: string, motivo: string) => {
    const texto = motivo.trim();
    if (!texto) {
      toast.error('Informe o motivo da recusa: ele fica no histórico da compra.');
      return false;
    }
    try {
      const cotacao = cotacoes.find(c => c.id === id);
      logger.info('Recusando cotação', { cotacaoId: id, solicitacaoId: cotacao?.solicitacao_id });
      const { data: recusadas, error } = await supabase.from('cotacoes').update({
        status: 'rejeitada',
        selecionada: false,
        justificativa_selecao: texto,
      }).eq('id', id).select('id');
      if (error) {
        logger.error('Erro ao recusar cotação', { error, cotacaoId: id });
        throw error;
      }
      if (!recusadas || recusadas.length === 0) {
        logger.error('Cotacao nao recusada: 0 linhas afetadas', { cotacaoId: id });
        toast.error('Nada foi gravado: cotação inexistente ou sem permissão.');
        return false;
      }
      await auditHelpers.logReject(
        'cotacao',
        id,
        `Cotação recusada na solicitação ${cotacao?.solicitacao?.numero ?? 's/n'}`,
        { cotacao_id: id, motivo: texto },
      );
      toast.success('Proposta recusada. O motivo ficou no histórico.');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao recusar cotação', { error: msg, cotacaoId: id });
      toast.error('Erro ao recusar: ' + msg);
      return false;
    }
  }, [cotacoes, invalidate]);

  /**
   * Marca a proposta como 'analisando'. `validate_cotacao_status_transition` so
   * admite 'pendente' -> 'analisando', e nao ha volta para 'pendente': por isso
   * a tela confirma antes e bloqueia o botao fora de 'pendente'.
   *
   * Este status existia no CHECK, no trigger, no indice `idx_cotacoes_dashboard`
   * e no badge da barra lateral (`STATUS_COTACAO_PENDENTE`), mas nenhuma tela
   * conseguia grava-lo: a cotacao em estudo ficava indistinguivel da intocada.
   */
  const marcarEmAnalise = useCallback(async (id: string) => {
    try {
      const cotacao = cotacoes.find(c => c.id === id);
      logger.info('Marcando cotação em análise', { cotacaoId: id, solicitacaoId: cotacao?.solicitacao_id });
      const { data: marcadas, error } = await supabase.from('cotacoes').update({
        status: 'analisando',
      }).eq('id', id).select('id');
      if (error) {
        logger.error('Erro ao marcar cotação em análise', { error, cotacaoId: id });
        throw error;
      }
      if (!marcadas || marcadas.length === 0) {
        logger.error('Cotacao nao marcada em analise: 0 linhas afetadas', { cotacaoId: id });
        toast.error('Nada foi gravado: cotação inexistente ou sem permissão.');
        return false;
      }
      await auditHelpers.logUpdate(
        'cotacao',
        id,
        `Cotação entrou em análise na solicitação ${cotacao?.solicitacao?.numero ?? 's/n'}`,
        { status: 'pendente' },
        { status: 'analisando' },
      );
      toast.success('Proposta marcada como em análise.');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao marcar cotação em análise', { error: msg, cotacaoId: id });
      toast.error('Erro ao marcar em análise: ' + msg);
      return false;
    }
  }, [cotacoes, invalidate]);

  /** Volta a cotacao recusada para 'pendente' — a unica saida que o trigger admite. */
  const reopenCotacao = useCallback(async (id: string) => {
    try {
      logger.info('Reabrindo cotação recusada', { cotacaoId: id });
      const { data: reabertas, error } = await supabase.from('cotacoes').update({
        status: 'pendente',
      }).eq('id', id).select('id');
      if (error) {
        logger.error('Erro ao reabrir cotação', { error, cotacaoId: id });
        throw error;
      }
      if (!reabertas || reabertas.length === 0) {
        logger.error('Cotacao nao reaberta: 0 linhas afetadas', { cotacaoId: id });
        toast.error('Nada foi gravado: cotação inexistente ou sem permissão.');
        return false;
      }
      await auditHelpers.logUpdate(
        'cotacao',
        id,
        'Cotação recusada voltou para pendente',
        { status: 'rejeitada' },
        { status: 'pendente' },
      );
      toast.success('Cotação reaberta: voltou para a comparação.');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao reabrir cotação', { error: msg, cotacaoId: id });
      toast.error('Erro ao reabrir: ' + msg);
      return false;
    }
  }, [invalidate]);

  const deleteCotacao = useCallback(async (id: string) => {
    try {
      const { data: excluidas, error } = await supabase.from('cotacoes').delete().eq('id', id).select('id');
      if (error) {
        logger.error('Erro ao excluir cotação', { error, cotacaoId: id });
        throw error;
      }
      if (!excluidas || excluidas.length === 0) {
        logger.error('Cotacao nao excluida: 0 linhas afetadas', { cotacaoId: id });
        toast.error('Nada foi excluído: cotação inexistente ou sem permissão.');
        return false;
      }
      logger.info('Cotação excluída com sucesso', { cotacaoId: id });
      toast.success('Cotação excluída!');
      invalidate();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao excluir cotação', { error: msg, cotacaoId: id });
      toast.error(mensagemExclusaoCotacaoComPedido(err) ?? 'Erro ao excluir: ' + msg);
      return false;
    }
  }, [invalidate]);

  useRealtimeSubscription({
    tables: ['cotacoes'],
    queryKeysToInvalidate: [['cotacoes']],
    enabled: !!user,
  });

  return {
    cotacoes, totalCount, loading: isLoading, error: error?.message || null,
    refetch, createCotacao, updateCotacao, selectCotacao, rejectCotacao, reopenCotacao, marcarEmAnalise, deleteCotacao,
  };
}
