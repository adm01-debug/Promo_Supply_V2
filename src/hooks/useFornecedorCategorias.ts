import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { diffVinculos } from '@/lib/categoriasCadastro';

/** Ids das categorias que o fornecedor atende (`fornecedor_categorias`). */
export function useFornecedorCategoriaIds(fornecedorId: string | null | undefined) {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['fornecedor-categorias', fornecedorId],
    queryFn: async (): Promise<string[]> => {
      const { data: rows, error } = await supabase
        .from('fornecedor_categorias')
        .select('categoria_id')
        .eq('fornecedor_id', fornecedorId!);
      if (error) throw error;
      return (rows ?? []).map((r) => r.categoria_id);
    },
    enabled: !!user && !!fornecedorId,
    staleTime: 30_000,
  });
  return { categoriaIds: data, loading: !!fornecedorId && isLoading };
}

/**
 * Grava o conjunto de categorias do fornecedor (insert do que entrou, delete do que saiu).
 * Le o estado atual no banco antes do diff, para nao duplicar nem apagar por cache velho.
 * Lanca erro quando o banco recusa (a RLS so deixa admin/coordenador escrever).
 */
export function useSalvarFornecedorCategorias() {
  const { tenantId } = useAuth();
  const queryClient = useQueryClient();

  return useCallback(
    async (fornecedorId: string, categoriaIds: readonly string[]): Promise<void> => {
      if (!tenantId) throw new Error('Sem empresa ativa para gravar as categorias.');

      const { data: atuais, error: erroLeitura } = await supabase
        .from('fornecedor_categorias')
        .select('categoria_id')
        .eq('fornecedor_id', fornecedorId);
      if (erroLeitura) throw erroLeitura;

      const { adicionar, remover } = diffVinculos(
        (atuais ?? []).map((r) => r.categoria_id),
        categoriaIds,
      );

      if (adicionar.length > 0) {
        const { data: criadas, error } = await supabase
          .from('fornecedor_categorias')
          .insert(adicionar.map((categoria_id) => ({ fornecedor_id: fornecedorId, categoria_id, tenant_id: tenantId })))
          .select('id');
        if (error) throw error;
        if (!criadas || criadas.length !== adicionar.length) {
          throw new Error('Sem permissão para vincular categorias (só administrador ou coordenador).');
        }
      }

      if (remover.length > 0) {
        const { data: apagadas, error } = await supabase
          .from('fornecedor_categorias')
          .delete()
          .eq('fornecedor_id', fornecedorId)
          .in('categoria_id', remover)
          .select('id');
        if (error) throw error;
        if (!apagadas || apagadas.length !== remover.length) {
          throw new Error('Sem permissão para desvincular categorias (só administrador ou coordenador).');
        }
      }

      logger.info('Categorias do fornecedor gravadas', { fornecedorId, adicionar: adicionar.length, remover: remover.length });
      queryClient.invalidateQueries({ queryKey: ['fornecedor-categorias'] });
      queryClient.invalidateQueries({ queryKey: ['fornecedores-by-category'] });
    },
    [tenantId, queryClient],
  );
}
