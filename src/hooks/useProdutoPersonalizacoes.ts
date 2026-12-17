import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ProdutoPersonalizacao {
  id: string;
  tecnica_codigo: string | null;
  tecnica_nome: string;
  preco_base: number | null;
  preco_por_cor: number | null;
  preco_por_posicao: number | null;
  preco_por_unidade: number | null;
  max_cores: number | null;
  max_area: unknown;
  posicoes_disponiveis: unknown;
  prazo_producao_dias: number | null;
  recomendada: boolean;
  sincronizado_em: string;
}

/**
 * Técnicas de gravação do produto, espelhadas do PIM (Promo Gifts V4) pelo cron
 * `sincronizar-produtos-gifts`. Somente leitura: cadastro e preço de personalização
 * nascem no PIM (`docs/agentes/catalogo-e-fornecedores.md`).
 */
export function useProdutoPersonalizacoes(produtoId: string | undefined) {
  return useQuery({
    queryKey: ['produto-personalizacoes', produtoId],
    enabled: !!produtoId,
    staleTime: 300_000,
    queryFn: async (): Promise<ProdutoPersonalizacao[]> => {
      const { data, error } = await supabase
        .from('produto_personalizacoes')
        .select(
          'id, tecnica_codigo, tecnica_nome, preco_base, preco_por_cor, preco_por_posicao, preco_por_unidade, max_cores, max_area, posicoes_disponiveis, prazo_producao_dias, recomendada, sincronizado_em',
        )
        .eq('produto_id', produtoId as string)
        .order('recomendada', { ascending: false })
        .order('tecnica_nome');
      if (error) throw new Error(error.message);
      return (data ?? []) as ProdutoPersonalizacao[];
    },
  });
}
