import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';

export type EnvioComprovante = 'aguardando_arquivo' | 'pendente_envio' | 'enviado';

export interface ComprovanteFornecedor {
  id: string;
  parcela: number;
  total_parcelas: number;
  /** O que o Financeiro pagou de fato nesta parcela. */
  valor: number;
  /** O que a OC pediu nesta parcela; pode ser maior que `valor` (pagamento a menor). */
  valor_solicitado: number;
  data_pagamento: string;
  envio_status: EnvioComprovante;
  enviado_em: string | null;
  arquivo_caminho: string | null;
  arquivo_erro: string | null;
}

type Resposta<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

// `types.ts` é gerado pelo types-sync.yml e só ganha a tabela e a RPC depois do apply da
// migration 20261210200000 (RB-013) -- daí os casts, no mesmo padrão do useSolicitarPagamento.
const tabela = () =>
  (supabase as unknown as {
    from(t: 'comprovantes_fornecedor'): {
      select(c: string): { eq(c: string, v: string): { order(c: string): Resposta<ComprovanteFornecedor[]> } };
    };
  }).from('comprovantes_fornecedor');

const chamarRpc = (fn: string, args: Record<string, unknown>) =>
  (supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): Resposta<{ ja_enviado: boolean }> }).rpc(fn, args);

const chaveDaConsulta = (pedidoId: string | undefined) => ['comprovantes-fornecedor', pedidoId];

/**
 * RB-013: comprovantes de pagamento da OC, devolvidos pelo Finance (`pagamento.efetuado`).
 * Compras envia ao fornecedor pelo Zapp, uma vez só, e marca aqui; o banco não deixa marcar
 * 2x nem desfazer.
 */
export function useComprovantesFornecedor(pedidoId: string | undefined) {
  const queryClient = useQueryClient();
  const [marcando, setMarcando] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: chaveDaConsulta(pedidoId),
    enabled: !!pedidoId,
    queryFn: async () => {
      const { data, error } = await tabela()
        .select('id, parcela, total_parcelas, valor, valor_solicitado, data_pagamento, envio_status, enviado_em, arquivo_caminho, arquivo_erro')
        .eq('pedido_id', pedidoId as string)
        .order('parcela');
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const marcarEnviado = useCallback(async (comprovanteId: string) => {
    setMarcando(comprovanteId);
    try {
      const { data, error } = await chamarRpc('marcar_comprovante_enviado', { p_comprovante_id: comprovanteId });
      if (error) throw new Error(error.message);
      if (data?.ja_enviado) toast.info('Este comprovante já estava marcado como enviado. Nada foi alterado.');
      else toast.success('Comprovante marcado como enviado ao fornecedor.');
      await queryClient.invalidateQueries({ queryKey: chaveDaConsulta(pedidoId) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao marcar comprovante como enviado', { comprovanteId, error: msg });
      toast.error('Não foi possível marcar como enviado: ' + msg);
    } finally {
      setMarcando(null);
    }
  }, [queryClient, pedidoId]);

  return { ...consulta, marcarEnviado, marcando };
}
