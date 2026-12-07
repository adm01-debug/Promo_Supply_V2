import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { abrirCanalPostgres } from '@/lib/realtime';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import type { Database } from '@/integrations/supabase/types';

export type Licitacao = Database['public']['Tables']['licitacoes']['Row'] & {
  fornecedor_vencedor?: { razao_social: string } | null;
  propostas_count?: number;
};

export type LicitacaoProposta = Database['public']['Tables']['licitacao_propostas']['Row'] & {
  fornecedor?: { razao_social: string; cnpj: string | null } | null;
};

export type DependentesLicitacao = {
  propostas: number;
  lances: number;
  homologada: boolean;
  temVencedor: boolean;
};

/**
 * Conta o que as FKs ON DELETE CASCADE (`licitacao_propostas`, `licitacao_lances`) levariam
 * junto e se a licitação guarda a escolha do fornecedor. Lança em qualquer erro de leitura
 * (quem chama não pode tratar falha como "zero dependentes").
 */
export async function contarDependentesLicitacao(id: string): Promise<DependentesLicitacao> {
  const [propostas, lances, vencedoras, licitacao] = await Promise.all([
    supabase.from('licitacao_propostas').select('id', { count: 'exact', head: true }).eq('licitacao_id', id),
    supabase.from('licitacao_lances').select('id', { count: 'exact', head: true }).eq('licitacao_id', id),
    supabase.from('licitacao_propostas').select('id', { count: 'exact', head: true }).eq('licitacao_id', id).eq('vencedora', true),
    supabase.from('licitacoes').select('status, fornecedor_vencedor_id').eq('id', id).maybeSingle(),
  ]);
  const erro = propostas.error || lances.error || vencedoras.error || licitacao.error;
  if (erro) throw erro;
  if (propostas.count == null || lances.count == null || vencedoras.count == null || !licitacao.data) {
    throw new Error('não foi possível conferir propostas e lances da licitação');
  }
  return {
    propostas: propostas.count,
    lances: lances.count,
    homologada: licitacao.data.status === 'homologada',
    temVencedor: vencedoras.count > 0 || licitacao.data.fornecedor_vencedor_id != null,
  };
}

/** Texto de recusa quando a licitação guarda a prova da escolha do fornecedor; `null` = pode apagar. */
export function motivoBloqueioExclusao(d: DependentesLicitacao): string | null {
  if (!d.homologada && !d.temVencedor) return null;
  return 'Licitação homologada ou com proposta vencedora não pode ser excluída: ela guarda como o fornecedor foi escolhido. Para encerrar sem apagar, abra a licitação e use "Cancelar".';
}

export function useLicitacoes() {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  // HK-11: `tenantId` vem do RPC `current_tenant_id()`, que em produção só devolve
  // alguma coisa quando o JWT traz o claim `tenant_id` — e nada no repositório cria
  // esse claim. Com ele ausente a consulta ficava muda (`return []` + `enabled: false`):
  // lista vazia para sempre, sem loading e sem erro. O resto do app já cai para
  // `organizationId` (`useDevolucoes.ts:66`, `RecompraInteligente.tsx:17`,
  // `ERPConnections.tsx:77`); aqui alinhamos ao mesmo fallback.
  const effectiveTenantId = tenantId ?? organizationId;

  const { data: licitacoes = [], isLoading } = useQuery({
    queryKey: ['licitacoes', user?.id, tenantId, organizationId],
    queryFn: async () => {
      if (!effectiveTenantId) return [];
      const { data, error } = await supabase
        .from('licitacoes')
        // J11-17: a lista enumerava colunas à mão e havia deixado de fora `titulo`,
        // `descricao`, `is_live`, `lance_minimo_decremento` e `current_best_bid`, lidas em
        // Licitacoes.tsx:40,146,155 e ReverseAuctionRoom.tsx:48,49,84 — `l.titulo` vinha
        // `undefined` e `.toLowerCase()` quebrava a tela na busca. O `as Licitacao[]`
        // escondia a falta do typecheck; com a linha completa o cast sai e coluna que
        // falte volta a ser erro de compilação.
        .select('*, fornecedor_vencedor:fornecedores!licitacoes_fornecedor_vencedor_id_fkey(razao_social)')
        .eq('tenant_id', effectiveTenantId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user && !!effectiveTenantId,
    staleTime: 60_000,
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['licitacoes'] });
  }, [queryClient]);

  const createLicitacao = useCallback(async (input: Partial<Licitacao>) => {
    if (!user || !effectiveTenantId) { toast.error('Sua sessão não está vinculada a nenhuma empresa'); return null; }
    try {
      const { data: numData } = await supabase.rpc('generate_sequential_number', { prefix: 'LIC', table_name: 'licitacoes' });
      const numero = numData || `LIC-${Date.now()}`;
      
      // Strip joined/computed fields before inserting into the DB table
      const { fornecedor_vencedor: _fv, propostas_count: _pc, ...inputData } = input;
      const { data, error } = await supabase
        .from('licitacoes')
        .insert({
          ...inputData,
          numero,
          created_by: user.id,
          responsavel_id: user.id,
          tenant_id: effectiveTenantId,
          organization_id: organizationId || effectiveTenantId
        } as never)
        .select()
        .single();
      
      if (error) throw error;
      toast.success(`Licitação ${numero} criada!`);
      invalidate();
      return data;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'desconhecido'));
      return null;
    }
  }, [user, effectiveTenantId, invalidate, organizationId]);

  const updateLicitacao = useCallback(async (id: string, updates: Database['public']['Tables']['licitacoes']['Update']) => {
    try {
      const { error } = await supabase.from('licitacoes').update(updates).eq('id', id);
      if (error) throw error;
      toast.success('Licitação atualizada!');
      invalidate();
      return true;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'desconhecido'));
      return false;
    }
  }, [invalidate]);

  const deleteLicitacao = useCallback(async (id: string) => {
    try {
      // Trava de UI (não há trigger BEFORE DELETE no banco): reconta na hora de apagar e
      // FALHA FECHADO — erro na contagem recusa a exclusão em vez de assumir "zero".
      const dependentes = await contarDependentesLicitacao(id);
      const bloqueio = motivoBloqueioExclusao(dependentes);
      if (bloqueio) {
        toast.error(bloqueio);
        return false;
      }
      const { data, error } = await supabase.from('licitacoes').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        toast.error('Nenhuma licitação foi excluída (sem permissão ou já removida).');
        invalidate();
        return false;
      }
      toast.success('Licitação excluída!');
      invalidate();
      return true;
    } catch (err: unknown) {
      // PostgrestError não é `Error`: sem ler `.message` o motivo do banco virava "desconhecido".
      const motivo = (err as { message?: unknown } | null)?.message;
      toast.error('Erro: ' + (typeof motivo === 'string' && motivo ? motivo : 'desconhecido'));
      return false;
    }
  }, [invalidate]);

  return { licitacoes, isLoading, createLicitacao, updateLicitacao, deleteLicitacao, invalidate };
}

// J11-24: status em que a licitação não aceita mais proposta. Vocabulário de
// `statusConfig` em src/pages/licitacoes/LicitacaoDetailDialog.tsx:22-30 (a coluna
// `licitacoes.status` é `text` sem CHECK no banco).
const STATUS_SEM_NOVA_PROPOSTA = ['encerrada', 'homologada', 'cancelada', 'deserta'];

export function useLicitacaoPropostas(licitacaoId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: propostas = [], isLoading } = useQuery({
    queryKey: ['licitacao-propostas', licitacaoId],
    queryFn: async () => {
      if (!licitacaoId) return [];
      const { data, error } = await supabase
        .from('licitacao_propostas')
        .select('*, fornecedor:fornecedores(razao_social, cnpj)')
        .eq('licitacao_id', licitacaoId)
        .order('score_total', { ascending: false });
      if (error) throw error;
      return (data || []) as LicitacaoProposta[];
    },
    enabled: !!user && !!licitacaoId,
    staleTime: 30_000,
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['licitacao-propostas', licitacaoId] });
  }, [queryClient, licitacaoId]);

  const addProposta = useCallback(async (input: Partial<LicitacaoProposta>) => {
    if (!licitacaoId) return null;
    try {
      // J11-24: nada barrava proposta em licitação encerrada/cancelada, e a violação do
      // UNIQUE (licitacao_id, fornecedor_id) chegava crua ao usuário no toast
      // ("duplicate key value violates unique constraint...").
      const { data: licitacao, error: erroLicitacao } = await supabase
        .from('licitacoes')
        .select('status, data_encerramento')
        .eq('id', licitacaoId)
        .maybeSingle();
      if (erroLicitacao) throw erroLicitacao;
      if (!licitacao) {
        toast.error('Licitação não encontrada');
        return null;
      }
      if (STATUS_SEM_NOVA_PROPOSTA.includes(licitacao.status)) {
        toast.error('Licitação já encerrada: não aceita novas propostas');
        return null;
      }
      if (licitacao.data_encerramento && new Date(licitacao.data_encerramento).getTime() <= Date.now()) {
        toast.error('Prazo de envio encerrado: esta licitação não aceita novas propostas');
        return null;
      }

      // Strip joined/computed fields before inserting into the DB table
      const { fornecedor: _f, ...inputData } = input;
      const { data, error } = await supabase
        .from('licitacao_propostas')
        .insert({ ...inputData, licitacao_id: licitacaoId } as never)
        .select()
        .single();
      if (error) {
        if ((error as { code?: string }).code === '23505') {
          toast.error('Este fornecedor já tem proposta registrada nesta licitação');
          return null;
        }
        throw error;
      }
      toast.success('Proposta registrada!');
      invalidate();
      return data;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'desconhecido'));
      return null;
    }
  }, [licitacaoId, invalidate]);

  // Grava a nota tecnica e o total recalculado (preco ja gravado + tecnica, pelo tipo da licitacao).
  const avaliarProposta = useCallback(async (propostaId: string, scoreTecnico: number, scoreTotal: number) => {
    const { error } = await supabase
      .from('licitacao_propostas')
      .update({ score_tecnico: scoreTecnico, score_total: scoreTotal })
      .eq('id', propostaId);
    if (error) {
      toast.error('Erro ao salvar avaliação: ' + error.message);
      return false;
    }
    toast.success('Avaliação técnica salva');
    invalidate();
    return true;
  }, [invalidate]);

  const selectWinner = useCallback(async (propostaId: string, fornecedorId: string, valor: number) => {
    if (!licitacaoId) return false;
    try {
      // J11-23: são três updates sem transação e nenhum tinha o `error` checado. Se o
      // reset falhasse (RLS/rede) a licitação ficava com mais de uma proposta
      // `vencedora = true`. Guardamos o estado anterior para desfazer o que já gravou,
      // como em src/pages/recebimento/RecebimentoOffline.tsx:202-233.
      const { data: anteriores, error: erroEstado } = await supabase
        .from('licitacao_propostas')
        .select('id, vencedora, status')
        .eq('licitacao_id', licitacaoId);
      if (erroEstado) throw erroEstado;
      const alteradas = ((anteriores || []) as Array<{ id: string; vencedora: boolean | null; status: string }>)
        .filter(p => p.vencedora === true || p.id === propostaId);
      const desfazer = async () => {
        for (const anterior of alteradas) {
          await supabase
            .from('licitacao_propostas')
            .update({ vencedora: anterior.vencedora, status: anterior.status })
            .eq('id', anterior.id);
        }
        invalidate();
      };

      // Mark winner
      const { error: erroReset } = await supabase.from('licitacao_propostas').update({ vencedora: false }).eq('licitacao_id', licitacaoId);
      if (erroReset) throw new Error(`homologação não aplicada, nada foi alterado (${erroReset.message})`);
      const { error: erroVencedora } = await supabase.from('licitacao_propostas').update({ vencedora: true, status: 'vencedora' }).eq('id', propostaId);
      if (erroVencedora) {
        await desfazer();
        throw new Error(`homologação não aplicada, as propostas foram restauradas (${erroVencedora.message})`);
      }
      // Update licitação
      const { error: erroHomologacao } = await supabase.from('licitacoes').update({
        fornecedor_vencedor_id: fornecedorId,
        valor_vencedor: valor,
        status: 'homologada',
      }).eq('id', licitacaoId);
      if (erroHomologacao) {
        await desfazer();
        throw new Error(`homologação não aplicada, as propostas foram restauradas (${erroHomologacao.message})`);
      }
      toast.success('Vencedor homologado!');
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['licitacoes'] });
      return true;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'desconhecido'));
      return false;
    }
  }, [licitacaoId, invalidate, queryClient]);

  return { propostas, isLoading, addProposta, avaliarProposta, selectWinner, invalidate };
}

type SourcingEventRow = Database['public']['Tables']['sourcing_events']['Row'];
type SourcingEventInsert = Database['public']['Tables']['sourcing_events']['Insert'];

export type SourcingEvent = SourcingEventRow & {
  category?: { nome: string } | null;
  lots?: Database['public']['Tables']['sourcing_event_lots']['Row'][];
  questions?: Database['public']['Tables']['sourcing_event_questions']['Row'][];
  criteria?: Database['public']['Tables']['sourcing_event_criteria']['Row'][];
  invitations?: (Database['public']['Tables']['sourcing_invitations']['Row'] & { fornecedor?: { razao_social: string } | null })[];
  responses?: (Database['public']['Tables']['sourcing_responses']['Row'] & { fornecedor?: { razao_social: string } | null })[];
};

export function useSourcingEvents() {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  // J11-25: a chave fixa `['sourcing-events']` sem filtro de empresa entregava o cache
  // da empresa anterior ao trocar de empresa no mesmo navegador. Mesmo padrão de
  // `useLicitacoes` acima: empresa na chave, fallback para `organizationId` e filtro no select.
  const effectiveTenantId = tenantId ?? organizationId;

  const { data: events = [], isLoading, error, refetch } = useQuery<SourcingEvent[]>({
    queryKey: ['sourcing-events', user?.id, tenantId, organizationId],
    queryFn: async () => {
      if (!effectiveTenantId) return [];
      const { data, error } = await supabase
        .from('sourcing_events')
        .select('*, category:categorias(nome)')
        .eq('tenant_id', effectiveTenantId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as SourcingEvent[];
    },
    enabled: !!user && !!effectiveTenantId,
  });

  const createEvent = useMutation({
    mutationFn: async (event: Partial<SourcingEventInsert>) => {
        if (!user) throw new Error('Login necessário');
        // numero e' NOT NULL e UNIQUE global em sourcing_events, e owner_id e' NOT NULL:
        // nada no banco preenche os dois (unico trigger e' a_fill_tenant_id).
        const { data: numData } = await supabase.rpc('generate_sequential_number', { prefix: 'SRC', table_name: 'sourcing_events' });
        const numero = numData || `SRC-${Date.now()}`;
      const payload: SourcingEventInsert = {
        ...event,
          numero,
          owner_id: user.id,
        organization_id: organizationId || tenantId || '',
        tenant_id: tenantId || organizationId || '',
      } as SourcingEventInsert;
      const { data, error } = await supabase.from('sourcing_events').insert(payload).select().single();
      if (error) throw error;
      return data as SourcingEvent;
    },
    // O sucesso NAO e anunciado aqui. Criar o RFx sao quatro INSERTs (evento, lotes,
    // criterios, convites) e so o primeiro passa por esta mutation: quando um dos
    // outros falha, o wizard desfaz o evento e avisa que nada foi criado. Com o toast
    // aqui, o usuario lia "Evento de sourcing criado!" e em seguida "nada foi criado".
    // Quem conhece o resultado inteiro e o wizard (src/pages/sourcing/RFxCreate.tsx);
    // e ele quem fala.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sourcing-events'] });
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message)
  });

  // `error` sai no retorno porque a tela de lista mostrava "Nenhum evento encontrado"
  // quando a LEITURA falhava (rede, RLS, timeout): falha virava base vazia, e o
  // comprador ia procurar um evento que podia existir.
  return { events, isLoading, error: error as Error | null, refetch, createEvent };
}

export function useSourcingEventDetails(eventId: string | null) {
  const { user } = useAuth();

  const { data: event, isLoading: loadingEvent } = useQuery<SourcingEvent | null>({
    queryKey: ['sourcing-event', eventId],
    queryFn: async () => {
      if (!eventId) return null;
      const { data, error } = await supabase
        .from('sourcing_events')
        .select('*')
        .eq('id', eventId)
        .single();
      if (error) throw error;
      if (!data) return null;

      // Fetch related child rows separately to avoid nested embed FK issues
      const eventIdValue = (data as { id: string }).id;
      const [categoryRes, lotsRes, questionsRes, criteriaRes, invitationsRes, responsesRes] = await Promise.all([
        (data as { category_id?: string | null }).category_id
          ? supabase.from('categorias').select('id, nome').eq('id', (data as { category_id: string }).category_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase.from('sourcing_event_lots').select('*').eq('event_id', eventIdValue),
        supabase.from('sourcing_event_questions').select('*').eq('event_id', eventIdValue),
        supabase.from('sourcing_event_criteria').select('*').eq('event_id', eventIdValue),
        supabase.from('sourcing_invitations').select('*').eq('event_id', eventIdValue),
        supabase.from('sourcing_responses').select('*').eq('event_id', eventIdValue),
      ]);

      // Collect fornecedor ids from invitations + responses
      const fornecedorIds = [
        ...new Set([
          ...((invitationsRes.data ?? []) as Array<{ fornecedor_id?: string | null }>)
            .map(i => i.fornecedor_id).filter(Boolean),
          ...((responsesRes.data ?? []) as Array<{ fornecedor_id?: string | null }>)
            .map(r => r.fornecedor_id).filter(Boolean),
        ]),
      ] as string[];

      const fornecedoresRes = fornecedorIds.length
        ? await supabase.from('fornecedores').select('id, razao_social').in('id', fornecedorIds)
        : { data: [] as Array<{ id: string; razao_social: string }>, error: null };

      const fornecedoresMap = new Map((fornecedoresRes.data || []).map(f => [f.id, f]));

      return {
        ...(data as Record<string, unknown>),
        category: categoryRes.data,
        lots: lotsRes.data ?? [],
        questions: questionsRes.data ?? [],
        criteria: criteriaRes.data ?? [],
        invitations: ((invitationsRes.data ?? []) as Array<Record<string, unknown>>).map(inv => ({
          ...inv,
          fornecedor: (inv as { fornecedor_id?: string | null }).fornecedor_id
            ? fornecedoresMap.get((inv as { fornecedor_id: string }).fornecedor_id) ?? null
            : null,
        })),
        responses: ((responsesRes.data ?? []) as Array<Record<string, unknown>>).map(resp => ({
          ...resp,
          fornecedor: (resp as { fornecedor_id?: string | null }).fornecedor_id
            ? fornecedoresMap.get((resp as { fornecedor_id: string }).fornecedor_id) ?? null
            : null,
        })),
      } as SourcingEvent;
    },
    enabled: !!user && !!eventId,
  });

  return { event, loadingEvent };
}

export function useLicitacaoLances(licitacaoId: string | null) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data: lances = [], isLoading } = useQuery({
    queryKey: ['licitacao-lances', licitacaoId],
    queryFn: async () => {
      if (!licitacaoId) return [];
      const { data, error } = await supabase
        .from('licitacao_lances')
        .select('*, fornecedor:fornecedores(razao_social)')
        .eq('licitacao_id', licitacaoId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user && !!licitacaoId,
  });

  const placeBid = useCallback(async (valor: number, fornecedorId: string) => {
    if (!licitacaoId) return false;
    try {
      const { error } = await supabase.from('licitacao_lances').insert({
        tenant_id: resolverTenantId(tenantId, organizationId),
        licitacao_id: licitacaoId,
        fornecedor_id: fornecedorId,
        valor_lance: valor
      });
      if (error) throw error;
      toast.success('Lance enviado!');
      queryClient.invalidateQueries({ queryKey: ['licitacao-lances', licitacaoId] });
      queryClient.invalidateQueries({ queryKey: ['licitacoes'] });
      return true;
    } catch (err: unknown) {
      toast.error('Erro ao enviar lance: ' + (err instanceof Error ? err.message : 'Erro desconhecido'));
      return false;
    }
  }, [licitacaoId, queryClient, tenantId, organizationId]);

  // Subscribe to real-time bids
  const subscribeToBids = useCallback(() => {
    if (!licitacaoId) return () => {};
    const channel = abrirCanalPostgres(`licitacao-bids-${licitacaoId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'licitacao_lances', filter: `licitacao_id=eq.${licitacaoId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['licitacao-lances', licitacaoId] });
          queryClient.invalidateQueries({ queryKey: ['licitacoes'] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [licitacaoId, queryClient]);

  return { lances, isLoading, placeBid, subscribeToBids };
}