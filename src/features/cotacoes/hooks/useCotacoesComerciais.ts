import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';
import { auditHelpers } from '@/services/auditService';
import type { Database } from '@/integrations/supabase/types';

/**
 * RB-040: cotacao comercial (produto fora do catalogo) e de gravacao. Fica
 * separada de `useCotacoes` porque aquela lista pressupoe solicitacao de
 * material: aqui `solicitacao_id` e NULL e o que identifica o item e
 * `descricao_item` (comercial) ou `tecnica_gravacao` (gravacao).
 */
export type CotacaoComercial = Database['public']['Tables']['cotacoes']['Row'] & {
  fornecedor?: { id: string; razao_social: string; nome_fantasia: string | null } | null;
};

export const TIPOS_COMERCIAIS_DB = ['comercial', 'servico_gravacao'] as const;
export type TipoCotacaoComercialDB = (typeof TIPOS_COMERCIAIS_DB)[number];

export interface CreateCotacaoComercialInput {
  tipo: TipoCotacaoComercialDB;
  fornecedor_id: string;
  quantidade: number;
  valor_unitario: number;
  valor_frete?: number;
  prazo_entrega: number;
  condicao_pagamento?: string;
  validade_proposta?: string;
  observacoes?: string;
  /** Comercial: produto fora do catalogo. */
  descricao_item?: string;
  /** Gravacao: tecnica da gravadora (agrupa o historico). */
  tecnica_gravacao?: string;
}

const SELECT_COMERCIAL = `
  id, numero, tipo, descricao_item, tecnica_gravacao, valor_unitario, quantidade, valor_total,
  valor_frete, prazo_entrega, condicao_pagamento, validade_proposta, observacoes, selecionada,
  status, fornecedor_id, organization_id, created_at, updated_at,
  fornecedor:fornecedores(id, razao_social, nome_fantasia)
`;

/**
 * PostgREST devolve 42703 quando o deploy do front chega antes da migration
 * do RB-040. Devolver vazio com esse aviso impede a tela de mentir "nenhuma
 * cotacao" quando o problema e a coluna nao existir.
 */
export function colunaComercialAusente(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, message } = error as { code?: string; message?: string };
  return code === '42703' || /column .* does not exist/i.test(message ?? '');
}

export function useCotacoesComerciais() {
  const { user, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['cotacoes-comerciais', user?.id, organizationId],
    queryFn: async () => {
      if (!user || !organizationId) return [] as CotacaoComercial[];
      const { data: rows, error: erro } = await supabase
        .from('cotacoes')
        .select(SELECT_COMERCIAL)
        .eq('organization_id', organizationId)
        .in('tipo', [...TIPOS_COMERCIAIS_DB])
        .order('created_at', { ascending: false });
      if (erro) throw erro;
      return (rows ?? []) as unknown as CotacaoComercial[];
    },
    enabled: !!user && !!organizationId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const cotacoes = useMemo(() => data ?? [], [data]);
  const faltaMigration = colunaComercialAusente(error);

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['cotacoes-comerciais'] });
    queryClient.invalidateQueries({ queryKey: ['cotacoes'] });
  }, [queryClient]);

  const createCotacaoComercial = useCallback(async (input: CreateCotacaoComercialInput) => {
    if (!user || !organizationId) {
      toast.error('Você precisa estar logado em uma organização');
      return null;
    }
    const item = input.tipo === 'comercial' ? input.descricao_item : input.tecnica_gravacao;
    if (!(item ?? '').trim()) {
      toast.error(input.tipo === 'comercial'
        ? 'Diga qual produto está sendo cotado.'
        : 'Escolha a técnica de gravação cotada.');
      return null;
    }
    try {
      const { data: numData } = await supabase.rpc('generate_sequential_number', {
        prefix: 'COT', table_name: 'cotacoes',
      });
      const numero = numData || `COT-${Date.now()}`;
      const quantidade = input.quantidade || 1;
      const valorTotal = (input.valor_unitario * quantidade) + (input.valor_frete || 0);

      const { data: criada, error: erro } = await supabase
        .from('cotacoes')
        .insert({
          numero,
          solicitacao_id: null,
          tipo: input.tipo,
          descricao_item: input.tipo === 'comercial' ? (input.descricao_item ?? '').trim() : null,
          tecnica_gravacao: input.tipo === 'servico_gravacao' ? (input.tecnica_gravacao ?? '').trim() : null,
          fornecedor_id: input.fornecedor_id,
          valor_unitario: input.valor_unitario,
          quantidade,
          valor_total: valorTotal,
          valor_frete: input.valor_frete || 0,
          prazo_entrega: input.prazo_entrega,
          validade_proposta: input.validade_proposta,
          condicao_pagamento: input.condicao_pagamento,
          observacoes: input.observacoes,
          organization_id: organizationId,
          tenant_id: organizationId,
        })
        .select()
        .single();
      if (erro) {
        if (colunaComercialAusente(erro)) {
          toast.error('Cotação comercial indisponível: a atualização do banco (RB-040) ainda não foi aplicada.');
        } else {
          toast.error('Erro ao salvar cotação: ' + erro.message);
        }
        logger.error('Erro ao inserir cotação comercial', { error: erro, input });
        return null;
      }

      await auditHelpers.logCreate(
        'cotacao',
        criada.id,
        `Cotação ${criada.numero} (${input.tipo}) criada por ${user.email}`,
        criada,
      );
      toast.success('Cotação salva!');
      invalidate();
      return criada;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao salvar cotação comercial', { error: msg, input });
      toast.error('Erro ao salvar cotação: ' + msg);
      return null;
    }
  }, [user, organizationId, invalidate]);

  const excluirCotacaoComercial = useCallback(async (id: string) => {
    const { data: apagadas, error: erro } = await supabase
      .from('cotacoes')
      .delete()
      .eq('id', id)
      .select('id');
    if (erro) {
      toast.error('Erro ao excluir: ' + erro.message);
      return false;
    }
    if (!apagadas || apagadas.length === 0) {
      toast.error('Nada foi excluído: cotação inexistente ou sem permissão.');
      return false;
    }
    toast.success('Cotação excluída.');
    invalidate();
    return true;
  }, [invalidate]);

  return {
    cotacoes,
    loading: isLoading,
    faltaMigration,
    error: error && !faltaMigration ? error.message : null,
    refetch,
    createCotacaoComercial,
    excluirCotacaoComercial,
  };
}
