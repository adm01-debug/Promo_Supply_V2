/**
 * Personalizacao disponivel para um produto: SOMENTE LEITURA do PIM.
 *
 * O catalogo e a forma de personalizar cada brinde nascem no Promo Gifts V4
 * e chegam aqui pela view `v_compras_precos_faixa` (via `external-db-bridge`).
 * Nada de copia local: duas verdades sobre preco de personalizacao e o que o
 * AGENTS.md proibe. Uma linha por faixa de quantidade; agrupamos por
 * (servico, componente, local) para a UI mostrar uma opcao por vez.
 */
import { useQuery } from "@tanstack/react-query";
import { invokeBridgeSelect } from "@/hooks/useCatalogoPim";

/** Uma faixa de quantidade da personalizacao. */
export interface FaixaPrecoPersonalizacao {
  qty_min: number;
  qty_max: number | null;
  /** custo unitario do PIM para a faixa */
  unit_cost: number;
}

/** Uma opcao de personalizacao (servico/componente/local) com suas faixas. */
export interface PersonalizacaoProduto {
  /** chave estavel para listagem: servico|componente|local */
  id: string;
  service_code: string | null;
  component: string | null;
  location: string | null;
  faixas: FaixaPrecoPersonalizacao[];
  handling_cost: number | null;
  table_max_area_cm2: number | null;
  max_stitches: number | null;
  hotspot: string | null;
  currency: string | null;
}

interface LinhaFaixaPim {
  pim_product_id: string;
  qty_min: number;
  qty_max: number | null;
  unit_cost: number;
  service_code: string | null;
  component: string | null;
  location: string | null;
  handling_cost: number | null;
  table_max_area_cm2: number | null;
  max_stitches: number | null;
  hotspot: string | null;
  currency: string | null;
}

/** Nome legivel do servico, para a tela. */
export function rotuloPersonalizacao(p: PersonalizacaoProduto): string {
  const partes = [p.service_code, p.component, p.location].filter(Boolean) as string[];
  if (!partes.length) return "Personalização";
  return partes.join(" · ");
}

function agrupar(linhas: LinhaFaixaPim[]): PersonalizacaoProduto[] {
  const mapa = new Map<string, PersonalizacaoProduto>();
  for (const l of linhas) {
    const id = `${l.service_code ?? ""}|${l.component ?? ""}|${l.location ?? ""}`;
    let atual = mapa.get(id);
    if (!atual) {
      atual = {
        id,
        service_code: l.service_code,
        component: l.component,
        location: l.location,
        faixas: [],
        handling_cost: l.handling_cost,
        table_max_area_cm2: l.table_max_area_cm2,
        max_stitches: l.max_stitches,
        hotspot: l.hotspot,
        currency: l.currency,
      };
      mapa.set(id, atual);
    }
    atual.faixas.push({ qty_min: l.qty_min, qty_max: l.qty_max, unit_cost: l.unit_cost });
  }
  for (const p of mapa.values()) p.faixas.sort((a, b) => a.qty_min - b.qty_min);
  return [...mapa.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

export function usePersonalizacoesDoProduto(pimProductId?: string | null) {
  const { data: personalizacoes = [], isLoading, isError } = useQuery({
    queryKey: ["pim-personalizacoes", pimProductId],
    queryFn: async () => {
      if (!pimProductId) return [];
      const linhas = await invokeBridgeSelect<LinhaFaixaPim>("v_compras_precos_faixa", {
        filters: { pim_product_id: pimProductId },
        limit: 500,
      });
      return agrupar(linhas);
    },
    enabled: Boolean(pimProductId),
    staleTime: 300_000,
  });

  return { personalizacoes, isLoading, isError };
}