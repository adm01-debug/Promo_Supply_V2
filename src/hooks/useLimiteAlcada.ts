/**
 * Limite efetivo da aprovacao automatica, lido das mesmas fontes que o gatilho
 * do banco (`auto_approve_low_value_solicitacao`, migration
 * 20261128200000).
 *
 * A tela de nova solicitacao dizia "Fast Track: aprovacao automatica
 * habilitada" sempre que o valor ficava abaixo de R$ 1.000, com o numero escrito
 * no componente. O gatilho, desde a etapa 114, usa o MENOR entre:
 *
 *   1. `min(approval_rules.valor_min)` das regras ativas do tenant/organizacao;
 *   2. `cost_centers.approval_threshold` do centro de custo da solicitacao;
 *   3. R$ 1.000, so' quando nenhum dos dois esta' configurado.
 *
 * Com a Matriz de Alcada configurada abaixo de mil, a tela prometia aprovacao
 * automatica para um valor que o banco mandaria para a escada de aprovacao.
 * A formula aqui e' a mesma do gatilho, de proposito: se divergir, o teste de
 * paridade (`useLimiteAlcada.test.ts`) acusa.
 */
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const LIMITE_LEGADO = 1000;

export interface FontesDoLimite {
  /** Menor `valor_min` entre as regras ativas; null = nenhuma regra ativa. */
  pisoDaMatriz: number | null;
  /** `approval_threshold` do centro de custo; null ou <= 0 = nao configurado. */
  limiteDoCentroDeCusto: number | null;
}

export interface LimiteAlcada extends FontesDoLimite {
  /** Valor abaixo do qual o banco aprova sozinho. */
  limite: number;
  /** De onde veio o limite que venceu. */
  origem: "matriz" | "centro-de-custo" | "legado";
}

/**
 * Reproduz o `least(...)` do gatilho. Exportada para o teste comparar com o SQL
 * sem precisar de banco.
 */
export function calcularLimiteAlcada({ pisoDaMatriz, limiteDoCentroDeCusto }: FontesDoLimite): LimiteAlcada {
  const centroValido =
    limiteDoCentroDeCusto !== null && Number.isFinite(limiteDoCentroDeCusto) && limiteDoCentroDeCusto > 0
      ? limiteDoCentroDeCusto
      : null;

  const candidatos: { valor: number; origem: LimiteAlcada["origem"] }[] = [];
  if (pisoDaMatriz !== null && Number.isFinite(pisoDaMatriz)) {
    candidatos.push({ valor: pisoDaMatriz, origem: "matriz" });
  }
  if (centroValido !== null) {
    candidatos.push({ valor: centroValido, origem: "centro-de-custo" });
  }
  if (candidatos.length === 0) candidatos.push({ valor: LIMITE_LEGADO, origem: "legado" });

  const vencedor = candidatos.reduce((menor, atual) => (atual.valor < menor.valor ? atual : menor));
  return {
    pisoDaMatriz,
    limiteDoCentroDeCusto: centroValido,
    limite: vencedor.valor,
    origem: vencedor.origem,
  };
}

export function useLimiteAlcada(
  organizationId: string | null | undefined,
  centroDeCustoId: string | null | undefined,
) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["limite-alcada", organizationId, centroDeCustoId ?? null],
    enabled: !!organizationId,
    staleTime: 300_000,
    queryFn: async (): Promise<LimiteAlcada> => {
      const { data: regras, error: erroRegras } = await supabase
        .from("approval_rules")
        .select("valor_min")
        .eq("ativo", true)
        .eq("organization_id", organizationId!)
        .order("valor_min", { ascending: true })
        .limit(1);
      if (erroRegras) throw erroRegras;

      const pisoDaMatriz = regras?.[0]?.valor_min ?? null;

      let limiteDoCentroDeCusto: number | null = null;
      if (centroDeCustoId) {
        const { data: centro, error: erroCentro } = await supabase
          .from("cost_centers")
          .select("approval_threshold")
          .eq("id", centroDeCustoId)
          .maybeSingle();
        if (erroCentro) throw erroCentro;
        limiteDoCentroDeCusto = centro?.approval_threshold ?? null;
      }

      return calcularLimiteAlcada({ pisoDaMatriz, limiteDoCentroDeCusto });
    },
  });

  return { limite: data ?? null, loading: isLoading, erro: error, refetch };
}
