/**
 * Tecnicas de personalizacao disponiveis para um produto: SOMENTE LEITURA.
 *
 * O catalogo e a forma de personalizar cada brinde nascem no Promo Gifts V4
 * (decisao de 06/12/2026). O Supply mantem `produto_personalizacoes` como copia,
 * reabastecida pela rotina `sincronizar-produtos-gifts`, e a compra apenas le:
 * e o preco de personalizacao que entra no custo do pedido.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PersonalizacaoProduto {
  id: string;
  gifts_technique_id: string | null;
  tecnica_codigo: string | null;
  tecnica_nome: string;
  preco_base: number | null;
  preco_por_cor: number | null;
  preco_por_posicao: number | null;
  preco_por_unidade: number | null;
  max_cores: number | null;
  posicoes_disponiveis: unknown;
  prazo_producao_dias: number | null;
  recomendada: boolean;
}

export function usePersonalizacoesDoProduto(produtoId?: string | null) {
  const { data: personalizacoes = [], isLoading } = useQuery({
    queryKey: ["produto-personalizacoes", produtoId],
    queryFn: async () => {
      if (!produtoId) return [];
      const { data, error } = await supabase
        .from("produto_personalizacoes")
        .select(`
          id, gifts_technique_id, tecnica_codigo, tecnica_nome,
          preco_base, preco_por_cor, preco_por_posicao, preco_por_unidade,
          max_cores, posicoes_disponiveis, prazo_producao_dias, recomendada
        `)
        .eq("produto_id", produtoId)
        .order("recomendada", { ascending: false })
        .order("tecnica_nome");
      if (error) throw error;
      return (data ?? []) as PersonalizacaoProduto[];
    },
    enabled: Boolean(produtoId),
    staleTime: 300_000,
  });

  return { personalizacoes, isLoading };
}