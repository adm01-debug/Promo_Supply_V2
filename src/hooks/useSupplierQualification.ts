import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/lib/feedbackToast';
import { useAuth } from '@/features/auth';
import { DESBLOQUEIO, montarBloqueio } from '@/lib/qualificacaoBloqueio';
import { getStorageTenantId, privateStoragePath, resolveStoredFileUrl } from '@/lib/storageFiles';
import { caminhoDoDocumento } from '@/pages/qualificacao/documentoQualificacao';
import type { paraOBanco } from '@/pages/qualificacao/requisitoQualificacao';

/** O que `paraOBanco` entrega: o payload de insert/update do requisito. */
type PayloadRequisito = ReturnType<typeof paraOBanco>;

export const useSupplierQualification = () => {
  const queryClient = useQueryClient();
  const { user, tenantId } = useAuth();

  // Traz ativos E inativos numa consulta so: `requirements` segue sendo so os
  // ativos (e o que a nota conta e o que o envio de documento oferece), e a aba
  // de cadastro usa `todosRequisitos` para poder mostrar e reativar o que foi
  // desativado -- antes o desativado sumia da tela e nao havia como voltar.
  const { data: todosRequisitos = [], isLoading: loadingRequirements } = useQuery({
    queryKey: ['qualification-requirements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('qualification_requirements')
        .select('*')
        .order('category', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
  const requirements = todosRequisitos.filter((r) => r.is_active);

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

  /**
   * Cadastro do requisito. `.select('id')` confere que a linha entrou: a RLS
   * `Admin and coordinator can manage requirements` devolve 0 linhas sem erro
   * para quem nao pode escrever, e o toast de sucesso seria mentira.
   */
  const salvarRequisito = useMutation({
    mutationFn: async ({ id, campos }: { id?: string; campos: PayloadRequisito }) => {
      if (id) {
        const { data, error } = await supabase
          .from('qualification_requirements')
          .update({ ...campos, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select('id');
        if (error) throw error;
        if (!data || data.length === 0) throw new Error('Sem permissao para alterar requisito');
        return;
      }
      const { data, error } = await supabase
        .from('qualification_requirements')
        .insert(campos)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissao para cadastrar requisito');
    },
    onSuccess: (_resultado, variaveis) => {
      queryClient.invalidateQueries({ queryKey: ['qualification-requirements'] });
      // A nota de todo fornecedor depende do catalogo de requisitos: mudar o
      // catalogo muda o denominador, entao o placar em tela fica velho.
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success(variaveis.id ? 'Requisito atualizado' : 'Requisito cadastrado');
    },
    onError: (e: Error) => toast.error(`Erro ao salvar requisito: ${e.message}`),
  });

  /**
   * Desativa ou reativa. Nunca apaga: `supplier_documents.requirement_id` tem
   * `ON DELETE CASCADE`, entao excluir o requisito levaria junto todo o
   * historico de documentos enviados para ele.
   */
  const alternarRequisito = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { data, error } = await supabase
        .from('qualification_requirements')
        .update({ is_active: ativo, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissao para alterar requisito');
    },
    onSuccess: (_resultado, variaveis) => {
      queryClient.invalidateQueries({ queryKey: ['qualification-requirements'] });
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success(variaveis.ativo ? 'Requisito reativado' : 'Requisito desativado');
    },
    onError: (e: Error) => toast.error(`Erro ao alterar requisito: ${e.message}`),
  });

  const updateDocumentStatus = useMutation({
    mutationFn: async ({ docId, status, notes }: { docId: string; status: string; notes?: string }) => {
      if (!user) throw new Error('Sessao expirada');
      // `rejection_reason` so faz sentido na recusa: aprovar depois de recusar
      // tem de limpar o motivo antigo, senao o historico mostra os dois.
      const motivo = status === 'rejected' ? (notes?.trim() ?? '') : null;
      if (status === 'rejected' && !motivo) throw new Error('A recusa precisa de motivo');
      // `.select('id')` confere que a linha mudou: a RLS devolve 0 linhas sem erro
      // quando o papel nao pode escrever, e o toast de sucesso seria mentira.
      const { data, error } = await supabase
        .from('supplier_documents')
        .update({
          status,
          rejection_reason: motivo,
          reviewed_at: new Date().toISOString(),
          // Antes nunca gravado: nao havia como saber quem deu o parecer.
          reviewed_by: user.id,
        })
        .eq('id', docId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissao para dar parecer neste documento');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['supplier-documents'] });
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success('Status do documento atualizado');
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar documento: ${e.message}`),
  });

  /**
   * Envia o documento e grava a linha. O arquivo vai para o bucket privado
   * `documentos` em `{tenant}/{uid}/qualificacao/{fornecedor}/{requisito}/...`,
   * caminho exigido por `storage_tenant_dono_insert`; a coluna `file_url` guarda
   * o CAMINHO, e quem abre gera URL assinada (`resolveStoredFileUrl`).
   *
   * Se o insert falhar depois do upload, o arquivo e apagado: linha orfa no
   * storage nao aparece em tela nenhuma e ninguem limpa depois.
   */
  const enviarDocumento = useMutation({
    mutationFn: async (envio: {
      fornecedorId: string;
      requirementId: string;
      arquivo: File;
      emissao: string;
      validade: string;
    }) => {
      if (!user) throw new Error('Sessao expirada');
      const tenantDoUpload = await getStorageTenantId(user.id, tenantId);
      if (!tenantDoUpload) {
        throw new Error('Seu cadastro nao tem empresa definida; o arquivo nao pode ser enviado');
      }

      const caminho = privateStoragePath(
        tenantDoUpload,
        user.id,
        ...caminhoDoDocumento(envio.fornecedorId, envio.requirementId, envio.arquivo.name, Date.now()),
      );

      const { error: erroUpload } = await supabase.storage
        .from('documentos')
        .upload(caminho, envio.arquivo, { contentType: envio.arquivo.type || undefined });
      if (erroUpload) throw new Error(`Falha ao enviar o arquivo: ${erroUpload.message}`);

      const { data, error } = await supabase
        .from('supplier_documents')
        .insert({
          fornecedor_id: envio.fornecedorId,
          requirement_id: envio.requirementId,
          file_name: envio.arquivo.name,
          file_url: caminho,
          file_size: envio.arquivo.size,
          file_type: envio.arquivo.type || null,
          issue_date: envio.emissao || null,
          expiry_date: envio.validade || null,
          status: 'pending',
          uploaded_by: user.id,
          tenant_id: tenantDoUpload,
        })
        .select('id');

      if (error || !data || data.length === 0) {
        await supabase.storage.from('documentos').remove([caminho]);
        throw new Error(
          error ? `Arquivo enviado, mas o registro falhou: ${error.message}` : 'Sem permissao para cadastrar documento',
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['supplier-documents'] });
      queryClient.invalidateQueries({ queryKey: ['qualification-scores'] });
      toast.success('Documento enviado para analise');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  /** URL assinada do documento. `file_url` antigo pode ser URL publica: os dois formatos abrem. */
  const abrirDocumento = async (fileUrl: string): Promise<string> =>
    resolveStoredFileUrl('documentos', fileUrl);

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
    todosRequisitos,
    salvarRequisito,
    alternarRequisito,
    scores,
    documents,
    suppliers,
    loading: loadingRequirements || loadingScores || loadingDocuments,
    updateDocumentStatus,
    enviarDocumento,
    abrirDocumento,
    nomesBloqueadores,
    bloquearFornecedor,
    desbloquearFornecedor,
  };
};
