import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/lib/feedbackToast';
import { useAuth } from '@/features/auth';
import { DESBLOQUEIO, montarBloqueio } from '@/lib/qualificacaoBloqueio';

export const useSupplierQualification = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: requirements = [], isLoading: loadingRequirements } = useQuery({
    queryKey: ['qualification-requirements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('qualification_requirements')
        .select('*')
        .eq('is_active', true)
        .order('category', { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const { data: scores = [], isLoading: loadingScores } = useQuery({
    queryKey: ['qualification-scores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplier_qualification_scores')
        .select('*')
        .order('overall_score', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: documents = [], isLoading: loadingDocuments } = useQuery({
    queryKey: ['supplier-documents'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplier_documents')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['fornecedores-qualification'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, codigo, tipo, status')
        .eq('status', 'ativo')
        .order('razao_social');
      if (error) throw error;
      return data;
    },
  });

  const updateDocumentStatus = useMutation({
    mutationFn: async ({ docId, status, notes }: { docId: string; status: string; notes?: string }) => {
      const { error } = await supabase
        .from('supplier_documents')
        .update({ status, rejection_reason: notes, reviewed_at: new Date().toISOString() })
        .eq('id', docId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['supplier-documents'] });
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success('Status do documento atualizado');
    },
    onError: () => toast.error('Erro ao atualizar documento'),
  });

  // Quem bloqueou: a RLS de `profiles` so devolve nomes alheios para admin; para os
  // demais a leitura volta sem a linha e a tela cai no fallback "outro usuario".
  const bloqueadores = Array.from(
    new Set(scores.map((s) => s.blocked_by).filter((id): id is string => !!id)),
  ).sort();
  const { data: nomesBloqueadores = {} } = useQuery({
    queryKey: ['qualification-blockers', bloqueadores],
    enabled: bloqueadores.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, full_name, display_name, email')
        .in('user_id', bloqueadores);
      if (error) throw error;
      const nomes: Record<string, string> = {};
      for (const p of data ?? []) {
        nomes[p.user_id] = p.display_name || p.full_name || p.email || '';
      }
      return nomes;
    },
  });

  // `.select('id')` confere que a linha foi mesmo alterada: a RLS devolve 0 linhas
  // sem erro quando o papel nao pode escrever, e o toast de sucesso seria mentira.
  const gravarBloqueio = async (scoreId: string, campos: typeof DESBLOQUEIO) => {
    const { data, error } = await supabase
      .from('supplier_qualification_scores')
      .update(campos)
      .eq('id', scoreId)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Sem permissao para alterar o bloqueio');
  };

  const bloquearFornecedor = useMutation({
    mutationFn: async ({ scoreId, motivo }: { scoreId: string; motivo: string }) => {
      if (!user) throw new Error('Sessao expirada');
      await gravarBloqueio(scoreId, montarBloqueio(motivo, user.id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success('Fornecedor bloqueado');
    },
    onError: (e: Error) => toast.error(`Erro ao bloquear fornecedor: ${e.message}`),
  });

  const desbloquearFornecedor = useMutation({
    mutationFn: async ({ scoreId }: { scoreId: string }) => {
      await gravarBloqueio(scoreId, DESBLOQUEIO);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success('Fornecedor desbloqueado');
    },
    onError: (e: Error) => toast.error(`Erro ao desbloquear fornecedor: ${e.message}`),
  });

  return {
    requirements,
    scores,
    documents,
    suppliers,
    loading: loadingRequirements || loadingScores || loadingDocuments,
    updateDocumentStatus,
    nomesBloqueadores,
    bloquearFornecedor,
    desbloquearFornecedor,
  };
};
