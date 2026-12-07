import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import { logger } from '@/lib/logger';
import type { ProjetoPayload, SavingPayload, ProjetoStatus } from '@/lib/sourcingPipeline';

export const SOURCING_PROJECTS_KEY = ['sourcing-projects'] as const;
export const SAVINGS_TRACKER_KEY = ['savings-tracker'] as const;

export interface SourcingProjectRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  category_id: string | null;
  estimated_spend: number | null;
  target_saving_pct: number | null;
  categorias: { nome: string | null } | null;
}

export interface SavingRow {
  id: string;
  title: string;
  type: string;
  project_id: string | null;
  baseline_value: number;
  negotiated_value: number;
  actual_saving: number | null;
  realized_date: string | null;
  validated_by_finance: boolean | null;
}

/** Escrita nas duas tabelas é admin/coordinator (policies `*_escrita_gestao`). */
export function usePodeGerirPipeline(): boolean {
  const { hasRole } = useAuth();
  return hasRole(['admin', 'coordinator']);
}

export function useSourcingProjects() {
  return useQuery({
    queryKey: SOURCING_PROJECTS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sourcing_projects')
        .select('*, categorias(nome)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as SourcingProjectRow[];
    },
  });
}

export function useSavingsTracker() {
  return useQuery({
    queryKey: SAVINGS_TRACKER_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('savings_tracker')
        .select('*')
        .order('realized_date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as SavingRow[];
    },
  });
}

/** Atualiza tudo o que lê essas tabelas (pipeline, meta do console de lotes, dashboard executivo). */
function useInvalidarPipeline() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [SOURCING_PROJECTS_KEY, SAVINGS_TRACKER_KEY, ['sourcing-projects-meta-saving'], ['exec-savings-tracker']].map(
        (queryKey) => qc.invalidateQueries({ queryKey }),
      ),
    );
}

const falhar = (msg: string) => (e: Error) => {
  logger.error(msg, { error: e });
  toast.error(e.message || msg);
};

function useEscrever<V>(
  executar: (v: V) => Promise<void>,
  sucesso: (v: V) => string,
  erro: string,
) {
  const invalidar = useInvalidarPipeline();
  return useMutation({
    mutationFn: executar,
    onSuccess: (_r, v) => {
      toast.success(sucesso(v));
      void invalidar();
    },
    onError: falhar(erro),
  });
}

/** RLS filtra em silêncio (0 linhas, sem erro): quem escreve confere o retorno. */
const exigirLinha = (data: unknown[] | null, msg: string) => {
  if (!data || data.length === 0) throw new Error(msg);
};

export function useSalvarProjeto() {
  const { organizationId, tenantId } = useAuth();
  return useEscrever<{ id?: string; payload: ProjetoPayload }>(
    async ({ id, payload }) => {
      if (id) {
        const { data, error } = await supabase.from('sourcing_projects').update(payload).eq('id', id).select('id');
        if (error) throw error;
        exigirLinha(data, 'Sem permissão para alterar este projeto');
        return;
      }
      const { error } = await supabase
        .from('sourcing_projects')
        .insert({ ...payload, tenant_id: resolverTenantId(tenantId, organizationId) });
      if (error) throw error;
    },
    (v) => (v.id ? 'Projeto atualizado' : 'Projeto de sourcing criado'),
    'Erro ao salvar projeto',
  );
}

/** "Arquivar" = status `cancelled` (sai dos KPIs de projetos ativos); reativar volta para `backlog`. */
export function useAlterarStatusProjeto() {
  return useEscrever<{ id: string; status: ProjetoStatus }>(
    async ({ id, status }) => {
      const { data, error } = await supabase.from('sourcing_projects').update({ status }).eq('id', id).select('id');
      if (error) throw error;
      exigirLinha(data, 'Sem permissão para alterar este projeto');
    },
    (v) => (v.status === 'cancelled' ? 'Projeto arquivado' : 'Projeto reativado'),
    'Erro ao alterar o status do projeto',
  );
}

export function useSalvarSaving() {
  const { organizationId, tenantId } = useAuth();
  return useEscrever<{ id?: string; payload: SavingPayload }>(
    async ({ id, payload }) => {
      if (id) {
        const { data, error } = await supabase.from('savings_tracker').update(payload).eq('id', id).select('id');
        if (error) throw error;
        exigirLinha(data, 'Sem permissão para alterar este saving');
        return;
      }
      const { error } = await supabase
        .from('savings_tracker')
        .insert({ ...payload, tenant_id: resolverTenantId(tenantId, organizationId) });
      if (error) throw error;
    },
    (v) => (v.id ? 'Saving atualizado' : 'Saving registrado'),
    'Erro ao salvar saving',
  );
}

export function useExcluirSaving() {
  return useEscrever<string>(
    async (id) => {
      const { data, error } = await supabase.from('savings_tracker').delete().eq('id', id).select('id');
      if (error) throw error;
      exigirLinha(data, 'Sem permissão para excluir este saving');
    },
    () => 'Saving removido',
    'Erro ao excluir saving',
  );
}
