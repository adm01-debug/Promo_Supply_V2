/**
 * Vinculo produto <-> fornecedor: SOMENTE LEITURA em compras.
 *
 * `docs/agentes/catalogo-e-fornecedores.md:19` e a regra do dono: o Promo Gifts
 * V4 (PIM) "escreve tudo de produto" e compras escreve "**nada** de produto".
 * Os itens 4 e 5 da lista "pare" (:82-84) descrevem exatamente o que existia
 * aqui: preco/custo de produto gravado por tela de compras e produto cadastrado
 * na mao. As mutacoes `linkFornecedor` (insert com `preco_custo` e
 * `codigo_no_fornecedor`) e `removeLink` (delete) foram removidas por isso --
 * `produto_fornecedores` tem 0 linhas em producao, entao nenhum dado e perdido.
 *
 * `produto_fornecedores` esta em extincao (mesmo documento, :77). A leitura fica
 * enquanto a tela existir; o caminho novo e a ponte `external-db-bridge` para as
 * views do PIM.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";

export interface ProdutoFornecedor {
  id: string;
  produto_id: string;
  fornecedor_id: string;
  preco_custo: number | null;
  lead_time_estimado: number | null;
  codigo_no_fornecedor: string | null;
  preferencial: boolean;
  ultima_cotacao_id: string | null;
  // Joined
  fornecedor_nome?: string;
  fornecedor_email?: string;
  fornecedor_rating?: number;
}

export function useProdutoFornecedores(produtoId?: string) {
  const { tenantId } = useAuth();

  const { data: fornecedores = [], isLoading } = useQuery({
    queryKey: ["produto-fornecedores", produtoId, tenantId],
    queryFn: async () => {
      if (!produtoId || !tenantId) return [];
      
      const { data, error } = await supabase
        .from("produto_fornecedores")
        .select(`
          *,
          fornecedores (
            razao_social,
            email,
            avaliacao
          )
        `)
        .eq("produto_id", produtoId)
        .eq("organization_id", tenantId);

      if (error) throw error;
      
      return (data || []).map((pf) => ({
        ...pf,
        fornecedor_nome: (pf as { fornecedores?: { razao_social?: string; email?: string; avaliacao?: number | null } | null }).fornecedores?.razao_social,
        fornecedor_email: (pf as { fornecedores?: { razao_social?: string; email?: string; avaliacao?: number | null } | null }).fornecedores?.email,
        fornecedor_rating: (pf as { fornecedores?: { razao_social?: string; email?: string; avaliacao?: number | null } | null }).fornecedores?.avaliacao,
      })) as ProdutoFornecedor[];
    },
    enabled: !!produtoId && !!tenantId,
  });

  return { fornecedores, isLoading };
}
