import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { abrirCanalPostgres } from '@/lib/realtime';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import type { Database } from '@/integrations/supabase/types';

/**
 * J11-11/J11-28/J11-12: o ciclo de vida do evento de sourcing nao existia.
 * `sourcing_events.status` so era escrito no insert de `RFxCreate`, `sourcing_awards`
 * nao era referenciada em lugar nenhum do app e a sala de leilao lia
 * `licitacao_lances` (FK para `licitacoes`), nunca `auction_bids`.
 *
 * As mutations moram aqui, e nao em `useLicitacoes.ts`, para nao disputar aquele
 * arquivo com os hooks de licitacao (dominio diferente, mesmo arquivo historico).
 */

export type SourcingStatus = Database['public']['Enums']['sourcing_status'];

/** Transicoes aceitas pelo enum `sourcing_status` (draft -> ... -> awarded, cancelamento em qualquer ponto aberto). */
export const TRANSICOES_SOURCING: Record<SourcingStatus, SourcingStatus[]> = {
  draft: ['published', 'cancelled'],
  published: ['in_progress', 'evaluation', 'cancelled'],
  in_progress: ['evaluation', 'cancelled'],
  evaluation: ['awarded', 'cancelled'],
  awarded: [],
  cancelled: [],
};

export function podeTransicionar(de: SourcingStatus, para: SourcingStatus): boolean {
  return (TRANSICOES_SOURCING[de] ?? []).includes(para);
}

export type AuctionBid = Database['public']['Tables']['auction_bids']['Row'] & {
  fornecedor?: { razao_social: string } | null;
};

/**
 * `auction_bids` ainda nao esta na publication `supabase_realtime` (snapshot do banco), entao o
 * canal postgres_changes nunca dispara; ate o DDL entrar a lista se atualiza por polling.
 */
export const AUCTION_BIDS_POLL_MS = 5_000;

export type LanceInput = {
  /** `auction_bids.invitation_id` e NOT NULL: o lance e sempre de um convidado do evento. */
  invitationId: string;
  fornecedorId: string;
  amount: number;
  lotId?: string | null;
};

/**
 * Lances do evento de sourcing: `auction_bids.event_id`.
 * Apenas `valid`/`winning` entram no ranking — `rejected`/`withdrawn` nao sao oferta viva.
 */
export function useAuctionBids(eventId: string | null) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data: bids = [], isLoading, error } = useQuery<AuctionBid[]>({
    queryKey: ['auction-bids', eventId],
    queryFn: async () => {
      if (!eventId) return [];
      const { data, error: queryError } = await supabase
        .from('auction_bids')
        .select('*, fornecedor:fornecedores(razao_social)')
        .eq('event_id', eventId)
        .in('status', ['valid', 'winning'])
        .order('bid_time', { ascending: false });
      if (queryError) throw queryError;
      return (data ?? []) as AuctionBid[];
    },
    enabled: !!user && !!eventId,
    refetchInterval: AUCTION_BIDS_POLL_MS,
  });

  // Leilao reverso: o lance so vale se for menor que o melhor lance vivo (do mesmo lote).
  // O melhor lance e relido do banco, nao do cache, para nao aceitar lance ja superado.
  const registrarLance = useMutation({
    mutationFn: async (input: LanceInput) => {
      if (!eventId) throw new Error('Evento não identificado');
      if (!user) throw new Error('Login necessário');
      if (!input.invitationId || !input.fornecedorId) throw new Error('Escolha o fornecedor do lance');
      if (!Number.isFinite(input.amount) || !(input.amount > 0)) {
        throw new Error('O lance precisa ser maior que zero');
      }
      const amount = Math.round(input.amount * 100) / 100;
      const lotId = input.lotId ?? null;

      let melhorQuery = supabase
        .from('auction_bids')
        .select('amount')
        .eq('event_id', eventId)
        .in('status', ['valid', 'winning']);
      melhorQuery = lotId ? melhorQuery.eq('lot_id', lotId) : melhorQuery.is('lot_id', null);
      const { data: melhor, error: erroMelhor } = await melhorQuery
        .order('amount', { ascending: true })
        .limit(1);
      if (erroMelhor) throw erroMelhor;
      const melhorValor = (melhor as Array<{ amount: number }> | null)?.[0]?.amount;
      if (melhorValor != null && amount >= melhorValor) {
        throw new Error(
          `O lance precisa ser menor que o melhor lance atual (${melhorValor.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })})`,
        );
      }

      const { data, error: erroInsert } = await supabase
        .from('auction_bids')
        .insert({
          event_id: eventId,
          invitation_id: input.invitationId,
          fornecedor_id: input.fornecedorId,
          lot_id: lotId,
          amount,
          status: 'valid',
          tenant_id: resolverTenantId(tenantId, organizationId),
        })
        .select('id')
        .single();
      if (erroInsert) throw erroInsert;
      return data as { id: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auction-bids', eventId] });
      toast.success('Lance registrado!');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const subscribeToBids = useCallback(() => {
    if (!eventId) return () => {};
    const channel = abrirCanalPostgres(`auction-bids-${eventId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auction_bids', filter: `event_id=eq.${eventId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['auction-bids', eventId] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, queryClient]);

  return { bids, isLoading, error: (error as Error | null) ?? null, subscribeToBids, registrarLance };
}

export type AdjudicacaoInput = {
  /** `sourcing_responses.id` vencedora (NOT NULL em `sourcing_awards.winner_response_id`). */
  responseId: string;
  fornecedorId: string;
  /** `sourcing_awards.valor_adjudicado` tem CHECK > 0. */
  valor: number;
  /** `sourcing_awards.justificativa` e NOT NULL. */
  justificativa: string;
  lotId?: string | null;
  /** `sourcing_awards.saving_estimado` tem CHECK >= 0; negativo vira NULL. */
  savingEstimado?: number | null;
};

export function useSourcingWorkflow(eventId: string | null) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['sourcing-event', eventId] });
    queryClient.invalidateQueries({ queryKey: ['sourcing-events'] });
  }, [queryClient, eventId]);

  const alterarStatus = useMutation({
    mutationFn: async ({ de, para }: { de: SourcingStatus; para: SourcingStatus }) => {
      if (!eventId) throw new Error('Evento não identificado');
      if (!podeTransicionar(de, para)) {
        throw new Error(`Transição de "${de}" para "${para}" não é permitida`);
      }
      // `.eq('status', de)` evita sobrescrever decisao tomada em outra sessao:
      // se ninguem casar, nenhuma linha volta e avisamos em vez de mentir sucesso.
      const { data, error } = await supabase
        .from('sourcing_events')
        .update({ status: para, updated_at: new Date().toISOString() })
        .eq('id', eventId)
        .eq('status', de)
        .select('id, status')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('O status do evento mudou em outra sessão; recarregue a página');
      return data as { id: string; status: SourcingStatus };
    },
    onSuccess: () => {
      invalidate();
      toast.success('Status do evento atualizado!');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const adjudicar = useMutation({
    mutationFn: async (input: AdjudicacaoInput) => {
      if (!eventId) throw new Error('Evento não identificado');
      if (!user) throw new Error('Login necessário');
      const justificativa = input.justificativa.trim();
      if (!justificativa) throw new Error('Justificativa é obrigatória para adjudicar');
      if (!(input.valor > 0)) throw new Error('Valor adjudicado precisa ser maior que zero');

      // Nao ha UNIQUE em sourcing_awards(event_id): a segunda adjudicacao viraria linha duplicada.
      const { data: existente, error: erroExistente } = await supabase
        .from('sourcing_awards')
        .select('id')
        .eq('event_id', eventId)
        .limit(1);
      if (erroExistente) throw erroExistente;
      if (existente && existente.length > 0) {
        throw new Error('Este evento já possui adjudicação registrada');
      }

      const saving =
        input.savingEstimado != null && input.savingEstimado >= 0 ? input.savingEstimado : null;

      const { data: award, error: erroAward } = await supabase
        .from('sourcing_awards')
        .insert({
          event_id: eventId,
          winner_response_id: input.responseId,
          fornecedor_id: input.fornecedorId,
          valor_adjudicado: input.valor,
          saving_estimado: saving,
          justificativa,
          lot_id: input.lotId ?? null,
          approved_by: user.id,
          approved_at: new Date().toISOString(),
          tenant_id: resolverTenantId(tenantId, organizationId),
        })
        .select('id')
        .single();
      if (erroAward) throw erroAward;

      // Status so muda depois que a adjudicacao esta gravada.
      const { error: erroStatus } = await supabase
        .from('sourcing_events')
        .update({ status: 'awarded', updated_at: new Date().toISOString() })
        .eq('id', eventId);
      if (erroStatus) {
        throw new Error(
          `Adjudicação gravada, mas o status do evento não mudou: ${erroStatus.message}`,
        );
      }
      return award as { id: string };
    },
    onSuccess: () => {
      invalidate();
      toast.success('Evento adjudicado!');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  return { alterarStatus, adjudicar };
}
