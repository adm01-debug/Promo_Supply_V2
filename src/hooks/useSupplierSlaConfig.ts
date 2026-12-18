import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert } from '@/integrations/supabase/types';
import { useAuth } from '@/features/auth';
import type { SupplierSlaConfig } from '@/lib/supplierSlaRules';

// Tipo da coluna tirado do types.ts: o gerado pelo banco diz Json, a edição manual da main diz SupplierSlaConfigJson.
// Pelo tipo da própria tabela o código compila com os dois e o types-sync não quebra.
type ColunaSla = TablesInsert<'notification_preferences'>['supplier_sla_config'];

/**
 * Le e grava as regras de SLA por fornecedor em notification_preferences
 * (RLS por user_id, ja usada pelas preferencias de notificacao).
 */
export const useSupplierSlaConfig = () => {
  const { user } = useAuth();
  const [config, setConfig] = useState<SupplierSlaConfig>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setConfig({});
      return;
    }
    setIsLoading(true);
    supabase
      .from('notification_preferences')
      .select('supplier_sla_config')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) setError(err.message);
        const stored = data?.supplier_sla_config;
        const valid = stored && typeof stored === 'object' && !Array.isArray(stored);
        setConfig(valid ? (stored as unknown as SupplierSlaConfig) : {});
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const saveConfig = useCallback(
    async (next: SupplierSlaConfig) => {
      if (!user?.id) {
        setError('Sessao expirada: entre novamente para salvar as regras.');
        return false;
      }
      setError(null);
      const { error: err } = await supabase
        .from('notification_preferences')
        .upsert({ user_id: user.id, supplier_sla_config: next as unknown as ColunaSla }, { onConflict: 'user_id' });
      if (err) {
        setError(err.message);
        return false;
      }
      setConfig(next);
      return true;
    },
    [user?.id]
  );

  return { config, saveConfig, isLoading, error };
};