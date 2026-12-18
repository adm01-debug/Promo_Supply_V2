import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import type { ApprovalHistory } from './approvalWorkflowTypes';
import { LIMITE_HISTORICO_APROVACOES } from '@/pages/aprovacoes/aprovacoesData';

export const useApprovalHistory = () => {
  const [allHistory, setAllHistory] = useState<ApprovalHistory[]>([]);
  // QA-100: sem isto, falha de leitura virava lista vazia e a tela dizia
  // "Nenhuma decisao de aprovacao registrada ate agora".
  const [erroHistorico, setErroHistorico] = useState<string | null>(null);

  const fetchHistory = useCallback(async (workflowId: string): Promise<ApprovalHistory[]> => {
    try {
      const { data, error } = await supabase.from('approval_history').select('*')
        .eq('workflow_id', workflowId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []) as ApprovalHistory[];
    } catch (error) { logger.error('Error fetching history', { error }); return []; }
  }, []);

  const fetchAllHistory = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('approval_history').select('*')
        .order('created_at', { ascending: false })
        .limit(LIMITE_HISTORICO_APROVACOES);
      if (error) throw error;
      setAllHistory((data || []) as ApprovalHistory[]);
      setErroHistorico(null);
    } catch (error) {
      logger.error('Error fetching all history', { error });
      setErroHistorico(
        error instanceof Error ? error.message : 'Falha ao ler o histórico de aprovações',
      );
    }
  }, []);

  return { allHistory, setAllHistory, fetchHistory, fetchAllHistory, erroHistorico };
};
