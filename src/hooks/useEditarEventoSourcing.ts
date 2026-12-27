import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/lib/feedbackToast';
import type { Database } from '@/integrations/supabase/types';

type Tabelas = Database['public']['Tables'];

export type EventoEdicao = {
  evento: Pick<
    Tabelas['sourcing_events']['Row'],
    'id' | 'title' | 'description' | 'closes_at' | 'evaluation_deadline' | 'status' | 'tenant_id'
  >;
  lotes: Tabelas['sourcing_event_lots']['Row'][];
  criterios: Tabelas['sourcing_event_criteria']['Row'][];
  temProposta: boolean;
};

/** `id: null` = linha nova, ainda nao gravada. */
export type LoteEditado = {
  id: string | null;
  nome: string;
  descricao: string | null;
  quantidade: number;
  preco_referencia: number | null;
};

export type CriterioEditado = {
  id: string | null;
  nome: string;
  peso: number;
  config: Tabelas['sourcing_event_criteria']['Row']['config'];
};

export type EdicaoInput = {
  title: string;
  description: string | null;
  /** So vai quando o prazo mudou. */
  closes_at?: string;
  lotes: LoteEditado[];
  criterios: CriterioEditado[];
};

const ABERTOS = ['draft', 'published', 'in_progress', 'evaluation'] as const;

export const AVISO_COM_PROPOSTA =
  'Este evento já recebeu proposta ou lance e não pode mais ser editado.';

/** Proposta = linha em `sourcing_responses` ou lance em `auction_bids`. */
async function temProposta(eventId: string) {
  const [respostas, lances] = await Promise.all([
    supabase.from('sourcing_responses').select('id').eq('event_id', eventId).limit(1),
    supabase.from('auction_bids').select('id').eq('event_id', eventId).limit(1),
  ]);
  if (respostas.error) throw respostas.error;
  if (lances.error) throw lances.error;
  return (respostas.data?.length ?? 0) > 0 || (lances.data?.length ?? 0) > 0;
}

export function useEditarEventoSourcing(eventId: string) {
  const queryClient = useQueryClient();

  // Leitura propria (e nao o cache do detalhe): la, falha ao ler lotes/criterios vira lista vazia.
  const consulta = useQuery<EventoEdicao>({
    queryKey: ['sourcing-event-edicao', eventId],
    queryFn: async () => {
      const [evento, lotes, criterios, comProposta] = await Promise.all([
        supabase
          .from('sourcing_events')
          .select('id, title, description, closes_at, evaluation_deadline, status, tenant_id')
          .eq('id', eventId)
          .single(),
        supabase.from('sourcing_event_lots').select('*').eq('event_id', eventId).order('created_at'),
        supabase
          .from('sourcing_event_criteria')
          .select('*')
          .eq('event_id', eventId)
          .order('created_at'),
        temProposta(eventId),
      ]);
      if (evento.error) throw evento.error;
      if (lotes.error) throw lotes.error;
      if (criterios.error) throw criterios.error;
      return {
        evento: evento.data,
        lotes: lotes.data ?? [],
        criterios: criterios.data ?? [],
        temProposta: comProposta,
      };
    },
    gcTime: 0,
    // Releitura com o formulario aberto trocaria a base da comparacao e apagaria lote alheio.
    staleTime: Infinity,
  });

  const salvar = useMutation({
    mutationFn: async ({ input, original }: { input: EdicaoInput; original: EventoEdicao }) => {
      // Relido na hora de gravar: a proposta pode ter chegado com o formulario aberto.
      if (await temProposta(eventId)) throw new Error(AVISO_COM_PROPOSTA);

      const { data, error } = await supabase
        .from('sourcing_events')
        .update({
          title: input.title,
          description: input.description,
          ...(input.closes_at ? { closes_at: input.closes_at } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', eventId)
        .in('status', ABERTOS)
        .select('id');
      if (error) throw error;
      // RLS ou status terminal devolvem 0 linhas e nenhum erro.
      if (!data?.length) throw new Error('Nada foi salvo: o evento foi encerrado ou você não tem permissão');

      // Nao ha transacao no cliente: daqui em diante, falha significa gravacao parcial.
      try {
        await gravarLotes(original, input.lotes);
        await gravarCriterios(original, input.criterios);
      } catch (causa) {
        throw new GravacaoParcial((causa as { message?: string }).message ?? String(causa));
      }
    },
    onSuccess: () => toast.success('Evento atualizado!'),
    onError: (err: Error) => toast.error('Erro: ' + err.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['sourcing-event', eventId] });
      queryClient.invalidateQueries({ queryKey: ['sourcing-events'] });
    },
  });

  return { consulta, salvar };
}

export class GravacaoParcial extends Error {
  constructor(causa: string) {
    super(
      `O evento foi salvo só em parte (${causa}). Abra a edição de novo e confira lotes e critérios.`,
    );
  }
}

function exigirLinhas(linhas: unknown[] | null, esperado: number) {
  if ((linhas?.length ?? 0) !== esperado) throw new Error('o banco recusou a alteração');
}

/** So regrava a linha que o usuario mudou de fato. */
const mudou = (novo: Record<string, unknown>, antigo: Record<string, unknown>) =>
  Object.keys(novo).some((k) => JSON.stringify(novo[k]) !== JSON.stringify(antigo[k]));

async function gravarLotes({ evento, lotes }: EventoEdicao, editados: LoteEditado[]) {
  const novos = editados.filter((l) => !l.id);
  if (novos.length) {
    const { error } = await supabase.from('sourcing_event_lots').insert(
      novos.map(({ id: _id, ...campos }) => ({
        ...campos,
        event_id: evento.id,
        tenant_id: evento.tenant_id,
      })),
    );
    if (error) throw error;
  }
  for (const { id, ...campos } of editados) {
    const antigo = lotes.find((l) => l.id === id);
    if (!id || !antigo || !mudou(campos, antigo)) continue;
    const { data, error } = await supabase
      .from('sourcing_event_lots')
      .update(campos)
      .eq('id', id)
      .select('id');
    if (error) throw error;
    exigirLinhas(data, 1);
  }
  const removidos = lotes.map((l) => l.id).filter((id) => !editados.some((e) => e.id === id));
  if (removidos.length) {
    const { data, error } = await supabase
      .from('sourcing_event_lots')
      .delete()
      .in('id', removidos)
      .select('id');
    if (error) throw error;
    exigirLinhas(data, removidos.length);
  }
}

async function gravarCriterios({ evento, criterios }: EventoEdicao, editados: CriterioEditado[]) {
  const novos = editados.filter((c) => !c.id);
  if (novos.length) {
    const { error } = await supabase.from('sourcing_event_criteria').insert(
      novos.map(({ id: _id, ...campos }) => ({
        ...campos,
        event_id: evento.id,
        tenant_id: evento.tenant_id,
      })),
    );
    if (error) throw error;
  }
  for (const { id, ...campos } of editados) {
    const antigo = criterios.find((c) => c.id === id);
    if (!id || !antigo || !mudou(campos, antigo)) continue;
    const { data, error } = await supabase
      .from('sourcing_event_criteria')
      .update(campos)
      .eq('id', id)
      .select('id');
    if (error) throw error;
    exigirLinhas(data, 1);
  }
  const removidos = criterios.map((c) => c.id).filter((id) => !editados.some((e) => e.id === id));
  if (removidos.length) {
    const { data, error } = await supabase
      .from('sourcing_event_criteria')
      .delete()
      .in('id', removidos)
      .select('id');
    if (error) throw error;
    exigirLinhas(data, removidos.length);
  }
}
