import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import { logger } from '@/lib/logger';
import type { EstrategiaPayload } from '@/lib/kraljic';

export const KRALJIC_QUERY_KEY = ['kraljic-matrix-data'] as const;
export const CATEGORIAS_ATIVAS_QUERY_KEY = ['categorias-ativas'] as const;

export interface CategoryStrategyRow {
  id: string;
  categoria_id: string | null;
  kraljic_quadrant: string | null;
  spend_impact: string | null;
  risk_level: string | null;
  strategy_description: string | null;
  categorias: { nome: string | null } | { nome: string | null }[] | null;
}

/** Escrita de `category_strategies` é admin/coordinator (policy `category_strategies_escrita_admin_coord`). */
export function usePodeEditarEstrategias(): boolean {
  const { hasRole } = useAuth();
  return hasRole(['admin', 'coordinator']);
}

export function useCategoryStrategies() {
  return useQuery({
    queryKey: KRALJIC_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('category_strategies')
        .select('id, categoria_id, kraljic_quadrant, spend_impact, risk_level, strategy_description, categorias(nome)');
      if (error) throw error;
      return (data ?? []) as unknown as CategoryStrategyRow[];
    },
  });
}

export function useCategoriasAtivas(habilitado: boolean) {
  return useQuery({
    queryKey: CATEGORIAS_ATIVAS_QUERY_KEY,
    enabled: habilitado,
    queryFn: async () => {
      const { data, error } = await supabase.from('categorias').select('id, nome').eq('ativo', true).order('nome');
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string }[];
    },
  });
}

export function useSalvarEstrategia() {
  const qc = useQueryClient();
  const { organizationId, tenantId } = useAuth();
  return useMutation({
    mutationFn: async ({ id, payload }: { id?: string; payload: EstrategiaPayload }) => {
      const dados = { ...payload, last_review_at: new Date().toISOString() };
      if (id) {
        // RLS filtra em silêncio (0 linhas, sem erro): conferir o retorno.
        const { data, error } = await supabase.from('category_strategies').update(dados).eq('id', id).select('id');
        if (error) throw error;
        if (!data || data.length === 0) throw new Error('Sem permissão para alterar esta estratégia');
        return;
      }
      if (!organizationId) throw new Error('Sua sessão não está vinculada a nenhuma empresa');
      const { error } = await supabase.from('category_strategies').insert({
        ...dados,
        organization_id: organizationId,
        tenant_id: resolverTenantId(tenantId, organizationId),
      });
      if (error) throw error;
    },
    onSuccess: (_r, v) => {
      toast.success(v.id ? 'Estratégia atualizada' : 'Estratégia cadastrada');
      void qc.invalidateQueries({ queryKey: KRALJIC_QUERY_KEY });
    },
    onError: (e: Error) => {
      logger.error('Erro ao salvar estratégia de categoria', { error: e });
      toast.error(e.message || 'Erro ao salvar estratégia');
    },
  });
}

export function useExcluirEstrategia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('category_strategies').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para excluir esta estratégia');
    },
    onSuccess: () => {
      toast.success('Estratégia removida da matriz');
      void qc.invalidateQueries({ queryKey: KRALJIC_QUERY_KEY });
    },
    onError: (e: Error) => {
      logger.error('Erro ao excluir estratégia de categoria', { error: e });
      toast.error(e.message || 'Erro ao excluir estratégia');
    },
  });
}
