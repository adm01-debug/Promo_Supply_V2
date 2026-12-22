/**
 * CRUD do questionário técnico de um RFx (`public.sourcing_event_questions`).
 *
 * A tabela tem RLS de escrita para admin/coordinator/buyer/finance dentro do grupo
 * (`sourcing_event_questions_escrita_ordem`, PERMISSIVE ALL) e a restritiva de
 * empresa por cima (`tenant_isolation_sourcing_event_questions`): não é preciso
 * migration nenhuma para a tela gravar. Até aqui nada no app gravava.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';
import { supabase } from '@/integrations/supabase/client';
import { resolverTenantId } from '@/lib/tenant';
import { linhaParaOBanco, proximaOrdem, type PerguntaEmEdicao } from '@/features/sourcing/questionario';

export interface PerguntaDoRFx {
  id: string;
  event_id: string;
  ordem: number;
  type: string;
  pergunta: string;
  ajuda: string | null;
  obrigatoria: boolean;
  peso: number;
  opcoes: unknown;
  created_at: string;
}

export const chaveDoQuestionario = (eventId: string | null) => ['rfx-questionario', eventId] as const;

export function useQuestionarioRFx(eventId: string | null) {
  const { tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const consulta = useQuery({
    queryKey: chaveDoQuestionario(eventId),
    enabled: !!eventId,
    queryFn: async (): Promise<PerguntaDoRFx[]> => {
      const { data, error } = await supabase
        .from('sourcing_event_questions')
        .select('id, event_id, ordem, type, pergunta, ajuda, obrigatoria, peso, opcoes, created_at')
        .eq('event_id', eventId as string)
        .order('ordem', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as PerguntaDoRFx[];
    },
  });

  const perguntas = consulta.data ?? [];
  const invalidar = () => queryClient.invalidateQueries({ queryKey: chaveDoQuestionario(eventId) });

  const criar = useMutation({
    mutationFn: async (p: PerguntaEmEdicao) => {
      if (!eventId) throw new Error('RFx sem identificador');
      const linha = linhaParaOBanco(p, eventId, resolverTenantId(tenantId, organizationId), proximaOrdem(perguntas));
      const { error } = await supabase
        .from('sourcing_event_questions')
        .insert(linha as never);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, pergunta }: { id: string; pergunta: PerguntaEmEdicao }) => {
      if (!eventId) throw new Error('RFx sem identificador');
      const atual = perguntas.find((q) => q.id === id);
      const linha = linhaParaOBanco(
        pergunta,
        eventId,
        resolverTenantId(tenantId, organizationId),
        atual?.ordem ?? proximaOrdem(perguntas),
      );
      const { error } = await supabase
        .from('sourcing_event_questions')
        .update(linha as never)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sourcing_event_questions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });

  return {
    perguntas,
    carregando: consulta.isLoading,
    erro: consulta.error as Error | null,
    criar,
    atualizar,
    remover,
  };
}
