import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';
import type { TipoCompra } from '@/lib/pedidoPagamento';

export type TipoColeta = 'interna' | 'externa';

export interface LiberarColetaInput {
  pedidoId: string;
  tipoCompra: TipoCompra;
  tipoColeta: TipoColeta;
  volumes: number;
  pesoKg: number;
  /** yyyy-MM-dd; vazio = já pode ser coletado. */
  disponivelAPartirDe?: string;
}

export interface RespostaColeta {
  evento_id: string;
  ja_autorizada: boolean;
  destinos: string[];
}

/**
 * RB-083: Compras libera a coleta de uma OC. A RPC `autorizar_coleta_pedido`
 * grava quem liberou e publica `compra.coleta_autorizada`; o banco é a
 * autoridade das travas (OC emitida, importadora só com pagamento integral).
 */
export function useLiberarColeta() {
  const queryClient = useQueryClient();
  const [enviando, setEnviando] = useState(false);

  const liberar = useCallback(async (input: LiberarColetaInput): Promise<RespostaColeta | null> => {
    setEnviando(true);
    try {
      // `types.ts` é gerado e só ganha a RPC depois da migration 20261221224500.
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string, args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>)('autorizar_coleta_pedido', {
        p_pedido_id: input.pedidoId,
        p_tipo_compra: input.tipoCompra,
        p_tipo_coleta: input.tipoColeta,
        p_volumes: input.volumes,
        p_peso_kg: input.pesoKg,
        p_disponivel_a_partir_de: input.disponivelAPartirDe || null,
      });
      if (error) throw new Error(error.message);
      const resposta = data as RespostaColeta;
      if (!resposta.destinos.includes('loggi')) {
        // O Loggi ainda não recebe: dizer isso, senão ninguém vai buscar.
        toast.warning('Coleta liberada, mas o Loggi ainda não recebe este aviso. Combine a coleta com a Logística.');
      } else if (resposta.ja_autorizada) {
        toast.info('Esta coleta já estava liberada. Nada foi duplicado.');
      } else {
        toast.success('Coleta liberada. A Logística vai receber o pedido no Loggi.');
      }
      queryClient.invalidateQueries({ queryKey: ['pedido-coleta', input.pedidoId] });
      return resposta;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao liberar a coleta', { pedidoId: input.pedidoId, error: msg });
      toast.error('Coleta não liberada: ' + msg);
      return null;
    } finally {
      setEnviando(false);
    }
  }, [queryClient]);

  return { liberar, enviando };
}
