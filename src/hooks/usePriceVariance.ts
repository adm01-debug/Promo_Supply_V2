import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';

export interface PriceVarianceItem {
  item: string;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  variance: number;
  quotes: number;
}

interface CotacaoLinha {
  valor_unitario: number | string | null;
  solicitacao: { produto: { nome: string | null } | null } | null;
}

const num = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Variacao real de preco por produto: min/max/medio das cotacoes registradas.
 * Antes o card do dashboard executivo mostrava uma lista fixa de SKUs com
 * percentuais inventados.
 */
export function calcularVariacao(linhas: CotacaoLinha[]): PriceVarianceItem[] {
  const porProduto = new Map<string, number[]>();
  for (const linha of linhas) {
    const nome = linha.solicitacao?.produto?.nome?.trim();
    const preco = num(linha.valor_unitario);
    if (!nome || preco === null) continue;
    const lista = porProduto.get(nome) ?? [];
    lista.push(preco);
    porProduto.set(nome, lista);
  }

  return [...porProduto.entries()]
    .filter(([, precos]) => precos.length > 1)
    .map(([item, precos]) => {
      const minPrice = Math.min(...precos);
      const maxPrice = Math.max(...precos);
      const avgPrice = precos.reduce((soma, p) => soma + p, 0) / precos.length;
      return {
        item,
        minPrice,
        maxPrice,
        avgPrice,
        variance: Number((((maxPrice - minPrice) / minPrice) * 100).toFixed(1)),
        quotes: precos.length,
      };
    })
    .sort((a, b) => b.variance - a.variance)
    .slice(0, 6);
}

export function usePriceVariance(limite = 500) {
  const { tenantId, organizationId } = useAuth();
  let tenant: string | null = null;
  try {
    tenant = resolverTenantId(tenantId, organizationId);
  } catch {
    tenant = null;
  }

  return useQuery({
    queryKey: ['price-variance', tenant],
    enabled: !!tenant,
    staleTime: 1000 * 60 * 5,
    queryFn: async (): Promise<PriceVarianceItem[]> => {
      if (!tenant) return [];
      const { data, error } = await supabase
        .from('cotacoes')
        .select('valor_unitario, solicitacao:solicitacoes(produto:produtos(nome))')
        .eq('tenant_id', tenant)
        .eq('selecionada', true)
        .not('valor_unitario', 'is', null)
        .order('created_at', { ascending: false })
        .limit(limite);

      if (error) return [];
      return calcularVariacao((data ?? []) as unknown as CotacaoLinha[]);
    },
  });
}
