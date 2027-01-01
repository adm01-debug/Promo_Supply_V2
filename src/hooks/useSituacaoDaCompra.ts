import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';

/** `situacao_da_compra` (20270111180000): a mesma conta que segura ou solta o saldo no banco. */
export interface SituacaoDaCompra {
  quantidade_total: number | null;
  quantidade_aprovada: number;
  triagens: number;
  saldo_retido_por: string | null;
  encerrada_em: string | null;
  encerramento_motivo: string | null;
  quantidade_final: number | null;
  valor_devido: number | null;
  pode_encerrar: boolean;
  /** Há peça que o Estoque não aprovou: ao devolver, alguém diz se são essas. */
  ha_pecas_nao_aprovadas: boolean;
  /** Peças reprovadas que Compras aceitou e o Estoque ainda não aprovou. */
  aguarda_aprovacao_de?: number;
}

interface Encerramento {
  quantidade_total: number;
  quantidade_final: number;
  valor_a_recuperar: number;
}

// `types.ts` só ganha as RPCs depois do apply da migration, como em usePedidoOcorrencias.
const rpc = <T,>(fn: string, args: Record<string, unknown>) =>
  (supabase as unknown as {
    rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: T | null; error: { message: string } | null }>;
  }).rpc(fn, args);

export function useSituacaoDaCompra(pedidoId: string | undefined) {
  const queryClient = useQueryClient();
  const [encerrando, setEncerrando] = useState(false);
  const consulta = useQuery({
    queryKey: ['situacao-da-compra', pedidoId],
    enabled: !!pedidoId,
    queryFn: async () => {
      const { data, error } = await rpc<SituacaoDaCompra>('situacao_da_compra', { p_pedido_id: pedidoId });
      if (error) throw new Error(error.message);
      return data;
    },
  });

  /** Devolve true quando encerrou. Quantidade e valor saem do banco: aqui só vai o motivo. */
  const encerrar = useCallback(async (motivo: string) => {
    setEncerrando(true);
    try {
      const { data, error } = await rpc<Encerramento>('encerrar_compra', { p_pedido_id: pedidoId, p_motivo: motivo.trim() });
      if (error) throw new Error(error.message);
      toast.success(`Ordem encerrada com ${data?.quantidade_final} de ${data?.quantidade_total} peças.`);
      if ((data?.valor_a_recuperar ?? 0) > 0) {
        toast.warning('O fornecedor já recebeu mais do que o devido. Veja o valor nos alertas e combine a devolução ou o crédito.');
      }
      await Promise.all(
        [['situacao-da-compra', pedidoId], ['pedidos']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao encerrar a compra', { pedidoId, error: msg });
      // O banco manda "codigo: frase para a pessoa".
      toast.error('Não foi possível encerrar a ordem: ' + msg.replace(/^[a-z_]+: /, ''));
      return false;
    } finally {
      setEncerrando(false);
    }
  }, [queryClient, pedidoId]);

  return { ...consulta, encerrar, encerrando };
}
