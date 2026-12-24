import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json, TablesInsert } from '@/integrations/supabase/types';
import { toast } from '@/lib/feedbackToast';
import { useAuth } from '@/features/auth';
import type { Desfecho, ItemHomologacao, ResultadoItem } from '@/pages/qualificacao/homologacao';

/** Uma linha do checklist; ausencia de linha = item pendente (a tela salva sob demanda). */
export interface LinhaHomologacao {
  id: string;
  fornecedor_id: string;
  item: ItemHomologacao;
  resultado: ResultadoItem;
  evidencia: string | null;
  observacao: string | null;
  processos: unknown[] | null;
  conferido_por: string | null;
  conferido_em: string | null;
}

export interface HomologacaoFornecedor {
  id: string;
  fornecedor_id: string;
  desfecho: Desfecho;
  observacao: string | null;
  provisorio_limite: number | null;
  provisorio_expira_em: string | null;
  aprovado_por: string | null;
  aprovado_em: string | null;
}

/**
 * RB-020: checklist e desfecho da homologacao do fornecedor. Só `admin` e
 * `coordinator` homologam (RLS `fornecedor_homologacao_aprovador`); compras
 * (incluindo `buyer`) confere os itens. A RLS devolve 0 linhas sem erro quando
 * o papel nao pode escrever, por isso todo update confere `.select('id')`.
 */
export const useHomologacaoFornecedor = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: checklists = [], isLoading: loadingChecklists } = useQuery({
    queryKey: ['homologacao-checklist'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedor_homologacao_checklist')
        .select('*')
        .order('item');
      if (error) throw error;
      return data as unknown as LinhaHomologacao[];
    },
  });

  const { data: homologacoes = [], isLoading: loadingHomologacoes } = useQuery({
    queryKey: ['homologacao-fornecedor'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedor_homologacao')
        .select('*');
      if (error) throw error;
      return data as unknown as HomologacaoFornecedor[];
    },
  });

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['homologacao-checklist'] });
    queryClient.invalidateQueries({ queryKey: ['homologacao-fornecedor'] });
  };

  const salvarItem = useMutation({
    mutationFn: async (entrada: {
      fornecedor_id: string;
      item: ItemHomologacao;
      resultado: ResultadoItem;
      evidencia?: string | null;
      observacao?: string | null;
      processos?: unknown[] | null;
    }) => {
      if (!user) throw new Error('Sessao expirada');
      const { data, error } = await supabase
        .from('fornecedor_homologacao_checklist')
        .upsert(
          {
            fornecedor_id: entrada.fornecedor_id,
            item: entrada.item,
            resultado: entrada.resultado,
            evidencia: entrada.evidencia?.trim() || null,
            observacao: entrada.observacao?.trim() || null,
            processos: (entrada.processos ?? null) as Json,
            conferido_por: user.id,
            conferido_em: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            // `tenant_id` nao vai daqui: o gatilho `fill_tenant_id_from_fornecedor_homologacao`
            // preenche. O tipo gerado do banco o exige (NOT NULL sem default), dai o cast.
          } as TablesInsert<'fornecedor_homologacao_checklist'>,
          { onConflict: 'fornecedor_id,item' },
        )
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissao para conferir o checklist');
      return data;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Item do checklist gravado');
    },
    onError: (e: Error) => toast.error(`Erro ao gravar o checklist: ${e.message}`),
  });

  const homologar = useMutation({
    mutationFn: async (entrada: {
      fornecedor_id: string;
      desfecho: Desfecho;
      observacao?: string | null;
      provisorio_limite?: number | null;
      provisorio_expira_em?: string | null;
    }) => {
      const { data, error } = await supabase.rpc('homologar_fornecedor', {
        p_fornecedor_id: entrada.fornecedor_id,
        p_desfecho: entrada.desfecho,
        p_observacao: entrada.observacao ?? undefined,
        p_provisorio_limite: entrada.provisorio_limite ?? undefined,
        p_provisorio_expira_em: entrada.provisorio_expira_em ?? undefined,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Homologacao registrada');
    },
    onError: (e: Error) => toast.error(`Erro ao homologar: ${e.message}`),
  });

  const linhasDoFornecedor = (fornecedorId: string) =>
    checklists.filter((c) => c.fornecedor_id === fornecedorId);

  const homologacaoDoFornecedor = (fornecedorId: string) =>
    homologacoes.find((h) => h.fornecedor_id === fornecedorId) ?? null;

  return {
    checklists,
    homologacoes,
    loading: loadingChecklists || loadingHomologacoes,
    linhasDoFornecedor,
    homologacaoDoFornecedor,
    salvarItem,
    homologar,
  };
};