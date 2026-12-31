import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Compras que ficaram sem aprovador (faltava a regra, ou quem decide). O banco registra o
 * fluxo vazio quando a solicitacao entra; aqui a gestao pede para ele tentar de novo.
 */
export const useCallbackSemAlcada = () => {
  /** Quantas solicitacoes da empresa ganharam aprovador agora. */
  const reprocessarSemAprovador = useCallback(async (): Promise<number> => {
    const { data, error } = await supabase.rpc('alcada_reprocessar', {});
    if (error) throw error;
    return data ?? 0;
  }, []);

  return { reprocessarSemAprovador };
};
