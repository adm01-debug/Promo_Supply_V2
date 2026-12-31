import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';

export interface LimitesSlaDaEmpresa {
  warning_days: number;
  critical_days: number;
}

type Falha = { message: string } | null;

// `types.ts` é gerado pelo types-sync.yml e só ganha a tabela depois do apply da
// migration 20270111130000 -- daí o cast.
const tabela = () =>
  (supabase as unknown as {
    from(t: 'sla_config'): {
      select(c: string): {
        eq(c: string, v: string): { maybeSingle(): PromiseLike<{ data: LimitesSlaDaEmpresa | null; error: Falha }> };
      };
      upsert(v: LimitesSlaDaEmpresa & { tenant_id: string }, o: { onConflict: string }): PromiseLike<{ error: Falha }>;
      delete(): { eq(c: string, v: string): PromiseLike<{ error: Falha }> };
    };
  }).from('sla_config');

/**
 * Limites de SLA de pedido da empresa (`sla_config`), os mesmos que a edge check-sla-alerts usa.
 * `limites === null` = a empresa ainda não salvou nenhum.
 */
export const useSlaConfig = () => {
  const { user, tenantId, organizationId, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const empresa = tenantId ?? organizationId;
  const chave = ['sla-config', empresa];

  const consulta = useQuery({
    queryKey: chave,
    enabled: !!user && !!empresa,
    queryFn: async () => {
      const { data, error } = await tabela()
        .select('warning_days, critical_days')
        .eq('tenant_id', empresa as string)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

  const salvar = async (limites: LimitesSlaDaEmpresa) => {
    const { error } = await tabela().upsert(
      { tenant_id: resolverTenantId(tenantId, organizationId), ...limites },
      { onConflict: 'tenant_id' },
    );
    if (error) throw new Error(error.message);
    queryClient.setQueryData(chave, limites);
  };

  const restaurarPadrao = async () => {
    const { error } = await tabela().delete().eq('tenant_id', resolverTenantId(tenantId, organizationId));
    if (error) throw new Error(error.message);
    queryClient.setQueryData(chave, null);
  };

  return {
    limites: consulta.data,
    carregado: consulta.isSuccess,
    isLoading: consulta.isLoading,
    isError: consulta.isError,
    recarregar: consulta.refetch,
    salvar,
    restaurarPadrao,
    podeEditar: hasRole(['admin', 'coordinator']),
  };
};
