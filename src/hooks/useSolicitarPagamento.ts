import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';
import { validarParcelas, type ParcelaPedida, type PrioridadePagamento } from '@/lib/pedidoPagamento';

export interface SolicitarPagamentoInput {
  pedidoId: string;
  parcelas: ParcelaPedida[];
  prioridade: PrioridadePagamento;
  costCenterId?: string | null;
  bancoPagador?: string | null;
  formaPagamento?: 'boleto' | 'pix' | 'transferencia' | 'cartao' | 'cheque' | null;
}

export interface RespostaSolicitacao {
  evento_id: string;
  ja_solicitado: boolean;
  parcelas: Array<{ parcela: number; valor: number; gatilho: string; numero: string }>;
}

/**
 * RB-008: Compras pede o pagamento de uma OC ao Finance. A RPC
 * `solicitar_pagamento_pedido` grava uma parcela por linha em `pagamentos`
 * (status pendente) e publica `pagamento.solicitado` na outbox do kit
 * (`outbox`/`outbox_entregas`, entregue assinado ao Finance pela edge
 * `eventos-despachante`). O Supply não aprova nem paga.
 */
export function useSolicitarPagamento() {
  const queryClient = useQueryClient();
  const [enviando, setEnviando] = useState(false);

  const solicitar = useCallback(async (input: SolicitarPagamentoInput): Promise<RespostaSolicitacao | null> => {
    const erro = validarParcelas(input.parcelas);
    if (erro) {
      toast.error(erro);
      return null;
    }
    setEnviando(true);
    try {
      // `types.ts` é gerado pelo types-sync.yml e só ganha a RPC depois do
      // apply da migration 20261207010000 -- daí o cast.
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string, args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>)('solicitar_pagamento_pedido', {
        p_pedido_id: input.pedidoId,
        p_parcelas: input.parcelas.map((p) => ({
          percentual: p.percentual,
          gatilho: p.gatilho,
          ...(p.vencimento ? { vencimento: p.vencimento } : {}),
        })),
        p_prioridade: input.prioridade,
        p_cost_center_id: input.costCenterId || null,
        p_banco_pagador: input.bancoPagador?.trim() || null,
        p_forma_pagamento: input.formaPagamento || null,
      });
      if (error) throw new Error(error.message);
      const resposta = data as RespostaSolicitacao;
      if (resposta?.ja_solicitado) {
        toast.info('Este pedido já foi enviado ao Financeiro. Nada foi duplicado.');
      } else {
        toast.success(`Pagamento pedido ao Financeiro (${resposta?.parcelas?.length ?? 0} parcela(s)).`);
      }
      queryClient.invalidateQueries({ queryKey: ['pagamentos'] });
      return resposta;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao pedir pagamento ao Financeiro', { pedidoId: input.pedidoId, error: msg });
      toast.error('Pagamento não pedido: ' + msg);
      return null;
    } finally {
      setEnviando(false);
    }
  }, [queryClient]);

  return { solicitar, enviando };
}
