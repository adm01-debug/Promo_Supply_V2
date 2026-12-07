import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';

/**
 * Numero(s) do(s) pedido(s) ligado(s) a cada cotacao (`pedidos.cotacao_id`, FK
 * NO ACTION: o banco recusa excluir cotacao com pedido). Uma consulta leve para
 * as cotacoes exibidas; qualquer pedido conta, inclusive cancelado, porque a
 * linha continua apontando para a cotacao.
 */
export function useCotacoesComPedido(cotacaoIds: string[]) {
  const { user, organizationId } = useAuth();
  const ids = useMemo(() => [...new Set(cotacaoIds)].sort(), [cotacaoIds]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['pedidos-por-cotacao', organizationId, ids.join(',')],
    enabled: !!user && !!organizationId && ids.length > 0,
    queryFn: async () => {
      const { data: linhas, error: erro } = await supabase
        .from('pedidos')
        .select('id, numero, cotacao_id')
        .eq('organization_id', organizationId as string)
        .in('cotacao_id', ids);
      if (erro) throw erro;
      const porCotacao: Record<string, string[]> = {};
      for (const p of linhas ?? []) {
        if (!p.cotacao_id) continue;
        (porCotacao[p.cotacao_id] ??= []).push(p.numero ?? p.id);
      }
      return porCotacao;
    },
  });

  return {
    /** `cotacao_id` -> numeros dos pedidos ligados (so as cotacoes que tem pedido). */
    pedidosPorCotacao: data ?? {},
    verificando: isLoading,
    erroVerificacao: error ? 'Não foi possível verificar se há pedido ligado à cotação: recarregue a tela.' : null,
  };
}
