import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';

/** Pedido de custo de item fora do catálogo, vindo do orçamento no Gifts (E709). */
export interface PedidoDeCotacao {
  id: string;
  orcamento_numero: string;
  revisao: number;
  descricao: string;
  quantidade: number;
  gravacao: { tecnica?: string | null; local?: string | null; cores?: number | null } | null;
  observacao: string | null;
  foto_ref: string | null;
  responder_ate: string | null;
  criado_em: string;
}

export type RespostaDeCotacao =
  | { resultado: 'sem_fornecedor'; motivo: string }
  | {
    resultado: 'cotado';
    fornecedor_id: string;
    custo_unitario: number;
    quantidade_cotada: number;
    validade_ate: string;
    prazo_entrega_dias_uteis: number;
    frete_incluso: boolean;
    ipi_incluso: boolean;
    gravacao_inclusa: boolean;
  };

type Resposta<T> = PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>;

// `types.ts` é gerado e só ganha a tabela e a função depois da migration 20270112090000:
// daí os casts, no mesmo padrão de usePedidoOcorrencias.
const banco = supabase as unknown as {
  from(t: 'pedidos_de_cotacao'): {
    select(c: string): { eq(c: string, v: string): { order(c: string, o: { ascending: boolean }): Resposta<PedidoDeCotacao[]> } };
  };
  rpc(fn: 'responder_pedido_de_cotacao', args: { p_pedido_id: string; p_resposta: RespostaDeCotacao }):
    Resposta<{ status: string; cotacao_numero: string | null; enviado: boolean }>;
};

/** A tabela ainda não existe neste banco: a função não foi ligada, não é erro. */
const tabelaAusente = (code: string | undefined) => code === '42P01' || code === 'PGRST205';

/** O banco responde "codigo: frase para a pessoa"; a tela mostra só a frase. */
export const fraseDoBanco = (mensagem: string) => mensagem.replace(/^[a-z_]+: /, '');

/** Endereço da foto no Gifts, válido por 2 minutos: pede na hora do clique e não guarda. */
export async function enderecoDaFoto(pedidoId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url: string }>('cotacao-foto', { body: { pedido_id: pedidoId } });
  if (error || !data?.url) {
    const corpo = await (error as { context?: Response } | null)?.context?.json?.().catch(() => null);
    throw new Error(corpo?.error ?? 'Não foi possível abrir a foto. Tente de novo.');
  }
  return data.url;
}

export function usePedidosDeCotacao() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [respondendo, setRespondendo] = useState(false);

  const consulta = useQuery({
    queryKey: ['pedidos-de-cotacao', user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await banco
        .from('pedidos_de_cotacao')
        .select('id, orcamento_numero, revisao, descricao, quantidade, gravacao, observacao, foto_ref, responder_ate, criado_em')
        .eq('status', 'aberto')
        .order('criado_em', { ascending: true });
      if (error && tabelaAusente(error.code)) return [];
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const responder = useCallback(async (pedidoId: string, resposta: RespostaDeCotacao): Promise<boolean> => {
    setRespondendo(true);
    try {
      const { data, error } = await banco.rpc('responder_pedido_de_cotacao', { p_pedido_id: pedidoId, p_resposta: resposta });
      if (error) throw new Error(error.message);
      const feito = resposta.resultado === 'cotado' ? `Cotação ${data?.cotacao_numero ?? ''} salva.` : 'Resposta salva: sem fornecedor.';
      // Sem o destino ligado, a resposta espera na fila: dizer "enviada" seria falso.
      toast.success(data?.enviado ? `${feito} O vendedor já recebe no orçamento.` : `${feito} Vai ao orçamento quando a ligação com o Gifts for ativada.`);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao responder pedido de cotação', { pedidoId, error: msg });
      toast.error(fraseDoBanco(msg));
      return false;
    } finally {
      setRespondendo(false);
      // Também na recusa: o pedido pode ter mudado ou sido cancelado enquanto a tela estava aberta.
      await queryClient.invalidateQueries({ queryKey: ['pedidos-de-cotacao'] });
      await queryClient.invalidateQueries({ queryKey: ['cotacoes-comerciais'] });
    }
  }, [queryClient]);

  return {
    pedidos: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error ? (consulta.error as Error).message : null,
    recarregar: consulta.refetch,
    responder,
    respondendo,
  };
}
