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

/** Mesma regra de `portal_enviar_proposta`: aberto, dentro do prazo e sem ser leilao. */
export function recebeRespostaPeloPortal(
  evento: { status: string; type: string; closes_at: string },
  agora = new Date(),
): boolean {
  return (
    ['published', 'in_progress'].includes(evento.status) &&
    evento.type !== 'auction' &&
    new Date(evento.closes_at) > agora
  );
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

export type PropostaItemInput = {
  /** `sourcing_event_lots.id`; `sourcing_response_items` tem UNIQUE (response_id, lot_id). */
  lotId: string;
  quantidade: number;
  /** `preco_unitario` tem CHECK >= 0. */
  precoUnitario: number;
  prazoDias?: number | null;
};

export type RegistrarPropostaInput = {
  /** `sourcing_invitations.id` (NOT NULL em `sourcing_responses.invitation_id`). */
  invitationId: string;
  fornecedorId: string;
  itens: PropostaItemInput[];
  /** Usado so quando o evento nao tem lotes: o total vem informado direto. */
  totalDireto?: number | null;
  observacoes?: string | null;
};

const arredondar2 = (n: number) => Math.round(n * 100) / 100;

/** Total da proposta = soma de preco_unitario x quantidade dos lotes (ou o total direto). */
export function calcularTotalProposta(
  itens: PropostaItemInput[],
  totalDireto?: number | null,
): number {
  if (itens.length === 0) return arredondar2(totalDireto ?? 0);
  return arredondar2(itens.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0));
}

export function useSourcingWorkflow(eventId: string | null) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['sourcing-event', eventId] });
    queryClient.invalidateQueries({ queryKey: ['sourcing-events'] });
    queryClient.invalidateQueries({ queryKey: ['sourcing-response-items'] });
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

  // Lado do fornecedor: nada no app gravava sourcing_responses (so SELECT), entao a
  // adjudicacao nunca tinha o que escolher. O comprador registra aqui a proposta
  // recebida (e-mail, telefone, portal externo) em nome do convidado.
  const registrarProposta = useMutation({
    mutationFn: async (input: RegistrarPropostaInput) => {
      if (!eventId) throw new Error('Evento não identificado');
      if (!user) throw new Error('Login necessário');
      const total = calcularTotalProposta(input.itens, input.totalDireto);
      if (!(total > 0)) throw new Error('Informe o valor da proposta (maior que zero)');
      if (input.itens.some((i) => !(i.precoUnitario >= 0) || !(i.quantidade > 0))) {
        throw new Error('Preço unitário e quantidade precisam ser válidos');
      }
      const tenant = resolverTenantId(tenantId, organizationId);

      // UNIQUE (event_id, fornecedor_id): a segunda proposta do mesmo fornecedor falharia
      // com erro de constraint; avisamos antes, em portugues.
      const { data: existente, error: erroExistente } = await supabase
        .from('sourcing_responses')
        .select('id')
        .eq('event_id', eventId)
        .eq('fornecedor_id', input.fornecedorId)
        .limit(1);
      if (erroExistente) throw erroExistente;
      if (existente && existente.length > 0) {
        throw new Error('Este fornecedor já tem proposta registrada neste evento');
      }

      const agora = new Date().toISOString();
      const { data: resposta, error: erroResposta } = await supabase
        .from('sourcing_responses')
        .insert({
          event_id: eventId,
          invitation_id: input.invitationId,
          fornecedor_id: input.fornecedorId,
          total_preco: total,
          observacoes: input.observacoes?.trim() || null,
          submitted_at: agora,
          tenant_id: tenant,
        })
        .select('id')
        .single();
      if (erroResposta) throw erroResposta;
      const responseId = (resposta as { id: string }).id;

      if (input.itens.length > 0) {
        const { error: erroItens } = await supabase.from('sourcing_response_items').insert(
          input.itens.map((i) => ({
            response_id: responseId,
            lot_id: i.lotId,
            preco_unitario: arredondar2(i.precoUnitario),
            preco_total: arredondar2(i.precoUnitario * i.quantidade),
            prazo_dias: i.prazoDias ?? null,
            tenant_id: tenant,
          })),
        );
        if (erroItens) {
          // Sem os itens a proposta fica sem detalhe: desfaz o cabecalho para nao deixar
          // uma resposta "fantasma" que o comprador poderia adjudicar.
          await supabase.from('sourcing_responses').delete().eq('id', responseId);
          throw erroItens;
        }
      }

      const { error: erroConvite } = await supabase
        .from('sourcing_invitations')
        .update({ status: 'submitted' })
        .eq('id', input.invitationId);
      if (erroConvite) {
        throw new Error(
          `Proposta gravada, mas o convite não foi marcado como respondido: ${erroConvite.message}`,
        );
      }
      return { id: responseId, total };
    },
    onSuccess: () => {
      invalidate();
      toast.success('Proposta registrada!');
    },
    onError: (err: Error) => {
      invalidate();
      toast.error('Erro: ' + err.message);
    },
  });

  // `sourcing_invitations` so sabia INSERT (na criacao do evento, RFxCreate). Para
  // tirar um convidado adicionado por engano, antes so dava DELETE direto no banco.
  // So remove quem ainda nao respondeu: depois de 'submitted' o convite sustenta a
  // proposta (`sourcing_responses.invitation_id`, NOT NULL) e remover quebraria o
  // historico que a adjudicacao depende.
  const removerConvite = useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string; razaoSocial: string }) => {
      if (!eventId) throw new Error('Evento não identificado');
      const { data, error } = await supabase
        .from('sourcing_invitations')
        .delete()
        .eq('id', invitationId)
        .eq('event_id', eventId)
        .in('status', ['pending', 'viewed'])
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Este convite já tem resposta ou mudou de estado; recarregue a página');
      }
      return { id: invitationId };
    },
    onSuccess: (_d, { razaoSocial }) => {
      invalidate();
      toast.success(`Convite de ${razaoSocial} removido.`);
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  // `sourcing_invitations` so sabia INSERT na criacao do evento (RFxCreate). Depois
  // de publicado nao dava para convidar mais ninguem pela tela - so UPDATE direto no
  // banco. UNIQUE (event_id, fornecedor_id) e' quem garante que convidar duas vezes o
  // mesmo fornecedor falha com erro claro, nao linha duplicada.
  const convidarFornecedor = useMutation({
    mutationFn: async ({ fornecedorId, email }: { fornecedorId: string; email: string; razaoSocial: string }) => {
      if (!eventId) throw new Error('Evento não identificado');
      const { error } = await supabase.from('sourcing_invitations').insert({
        event_id: eventId,
        tenant_id: resolverTenantId(tenantId, organizationId),
        fornecedor_id: fornecedorId,
        email_contato: email,
        token: crypto.randomUUID(),
      });
      if (error) throw error;
    },
    onSuccess: (_d, { razaoSocial }) => {
      invalidate();
      toast.success(`${razaoSocial} convidado!`);
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  // Quem recusa pelo portal le "fale com o comprador": e' aqui que o comprador reabre.
  const reabrirConvite = useMutation({
    mutationFn: async (input: { invitationId: string; viewedAt: string | null; razaoSocial: string }) => {
      if (!eventId) throw new Error('Evento não identificado');
      // Relido do banco: o processo pode ter encerrado depois que a tela carregou.
      const { data: evento, error: erroEvento } = await supabase
        .from('sourcing_events')
        .select('status, type, closes_at')
        .eq('id', eventId)
        .maybeSingle();
      if (erroEvento) throw erroEvento;
      if (!evento || !recebeRespostaPeloPortal(evento)) {
        throw new Error('Este processo não está mais recebendo respostas');
      }
      const { data, error } = await supabase
        .from('sourcing_invitations')
        .update({
          status: input.viewedAt ? 'viewed' : 'pending',
          declined_at: null,
          declined_reason: null,
        })
        .eq('id', input.invitationId)
        .eq('event_id', eventId)
        .eq('status', 'declined')
        .select('id');
      if (error) throw error;
      // 0 linhas sem erro = outra sessao ja reabriu, ou o RLS nao deixa este papel gravar.
      if (!data || data.length === 0) {
        throw new Error('O convite não foi reaberto: ele mudou de estado ou seu perfil não permite');
      }
    },
    onSuccess: (_d, { razaoSocial }) => {
      invalidate();
      toast.success(`Convite de ${razaoSocial} reaberto.`);
    },
    onError: (err: Error) => {
      invalidate();
      toast.error('Erro: ' + err.message);
    },
  });

  return { alterarStatus, adjudicar, registrarProposta, removerConvite, convidarFornecedor, reabrirConvite };
}

export type ResponseItem = Database['public']['Tables']['sourcing_response_items']['Row'];

/** Preco e prazo por lote das propostas do evento (`sourcing_response_items`). */
export function useSourcingResponseItems(responseIds: string[]) {
  const { user } = useAuth();
  return useQuery<ResponseItem[]>({
    queryKey: ['sourcing-response-items', responseIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sourcing_response_items')
        .select('*')
        .in('response_id', responseIds);
      if (error) throw error;
      return (data ?? []) as ResponseItem[];
    },
    enabled: !!user && responseIds.length > 0,
  });
}

export type FornecedorConvidavel = {
  id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  email: string | null;
};

/** Mesma fonte que RFxCreate usa no passo de convite (categoria filtra quando o evento tem uma). */
export function useFornecedoresParaConvite(categoryId: string | null) {
  return useQuery<FornecedorConvidavel[]>({
    queryKey: ['fornecedores-by-category', categoryId],
    queryFn: async () => {
      let query = supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, email')
        // Mesmo filtro de RFxCreate: so fornecedor 'ativo' entra na lista de convite.
        .eq('status', 'ativo');
      if (categoryId) {
        const { data: catSuppliers } = await supabase
          .from('fornecedor_categorias')
          .select('fornecedor_id')
          .eq('categoria_id', categoryId);
        if (catSuppliers && catSuppliers.length > 0) {
          query = query.in('id', catSuppliers.map((c) => c.fornecedor_id as string));
        }
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as FornecedorConvidavel[];
    },
  });
}
