import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';

export interface OcorrenciaFornecedor {
  id: string;
  ocorrencia_id: string;
  motivo: string;
  quantidade_divergente: number | null;
  /** Ids do item/pedido/fornecedor no sistema de origem (texto, nao uuid). */
  champions_item_id: string | null;
  champions_pedido_id: string | null;
  singu_fornecedor_id: string | null;
  /** `dados` do evento `ocorrencia.aberta@1` inteiro, como o Estoki mandou. */
  detalhes: Record<string, unknown> | null;
  aberta_em: string;
  resolvida_em: string | null;
  resolucao: string | null;
  desfecho?: DesfechoDaOcorrencia | null;
  /** O desconto que vale: o combinado, só nas peças que são pagas. O banco calcula. */
  valor_abatimento?: number | null;
  /** O que Compras digitou. */
  desconto_combinado?: number | null;
  /** Resolvida pelo aviso do Estoque, sem ninguém de Compras decidir. */
  resolucao_automatica?: boolean;
}

/** Os cinco desfechos do contrato `ocorrencia.resolvida` v1; `desconta` pede o valor. */
export const DESFECHOS = [
  { valor: 'reposicao', rotulo: 'Fornecedor vai repor' },
  { valor: 'abatimento', rotulo: 'Ficamos com desconto', desconta: true },
  { valor: 'conserto_cobrado', rotulo: 'Consertamos e cobramos', desconta: true },
  { valor: 'devolucao', rotulo: 'Peça devolvida' },
  { valor: 'aceito_sem_ajuste', rotulo: 'Aceito como veio' },
] as const;
export type DesfechoDaOcorrencia = (typeof DESFECHOS)[number]['valor'];

export interface ResolucaoDaOcorrencia {
  desfecho: DesfechoDaOcorrencia;
  resolucao: string;
  valorAbatimento?: number;
  /** Só na devolução: as peças já tinham sido reprovadas na triagem (e nunca foram contadas)? */
  jaReprovadas?: boolean;
}

type Resposta<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

// `types.ts` é gerado pelo types-sync.yml e só ganha a tabela e a RPC depois do apply da
// migration 20261215103000 ([27] / RN-34) -- daí os casts, no mesmo padrão do
// useComprovantesFornecedor.
const tabela = () =>
  (supabase as unknown as {
    from(t: 'pedido_ocorrencias'): {
      select(c: string): { eq(c: string, v: string): { order(c: string, o: { ascending: boolean }): Resposta<OcorrenciaFornecedor[]> } };
    };
  }).from('pedido_ocorrencias');

const chamarRpc = (fn: string, args: Record<string, unknown>) =>
  (supabase as unknown as {
    rpc(fn: string, args: Record<string, unknown>): Resposta<{
      repetido: boolean; ocorrencias_abertas: number; parcelas_liberadas: number; saldo_retido_por?: string | null;
      aguarda_aprovacao_de?: number | null; desconto_aplicado?: number | null;
    }>;
  }).rpc(fn, args);

/** Por que o saldo do fabricado segue retido depois de encerrar (`saldo_retido_por` do banco). */
export const MOTIVO_DO_SALDO_RETIDO: Record<string, string> = {
  ocorrencia_aberta: 'há ocorrência aberta com o fornecedor',
  aguarda_estoque_aprovar: 'Compras aceitou peças que o Estoque ainda precisa aprovar numa nova triagem',
  peca_devolvida: 'há peças devolvidas ao fornecedor. Encerre a ordem para pagar só as que ficaram',
  peca_reprovada: 'há peça reprovada na triagem. Ele sai quando a reposição for aprovada',
  quantidade_menor: 'a quantidade aprovada não cobre a ordem',
  conferir_quantidade: 'a ordem tem mais de um item e falta conferir a quantidade de cada um',
  triagem_repetida: 'a soma das triagens passa do que chegou no lote. Confira com o Estoque',
  sem_triagem: 'a triagem ainda não chegou',
  ordem_nao_aprovada: 'a ordem de compra ainda não foi aprovada',
};

const chaveDaConsulta = (pedidoId: string | undefined) => ['pedido-ocorrencias', pedidoId];

/**
 * RN-34: ocorrências de fornecedor abertas pelo Estoki nesta OC (divergência/reprovação no
 * recebimento). Enquanto houver uma aberta, o saldo do fabricado fica retido; encerrar a última
 * libera a parcela quando a triagem foi total.
 */
export function usePedidoOcorrencias(pedidoId: string | undefined) {
  const queryClient = useQueryClient();
  const [encerrando, setEncerrando] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: chaveDaConsulta(pedidoId),
    enabled: !!pedidoId,
    queryFn: async () => {
      const { data, error } = await tabela()
        .select(
          'id, ocorrencia_id, motivo, quantidade_divergente, champions_item_id, champions_pedido_id, ' +
            'singu_fornecedor_id, detalhes, aberta_em, resolvida_em, resolucao, desfecho, valor_abatimento, ' +
            'desconto_combinado, resolucao_automatica',
        )
        .eq('pedido_id', pedidoId as string)
        .order('aberta_em', { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const encerrar = useCallback(async (ocorrenciaId: string, { desfecho, resolucao, valorAbatimento, jaReprovadas }: ResolucaoDaOcorrencia) => {
    setEncerrando(ocorrenciaId);
    try {
      const { data, error } = await chamarRpc('fechar_ocorrencia_fornecedor', {
        p_ocorrencia_id: ocorrenciaId,
        p_resolucao: resolucao.trim() || null,
        p_desfecho: desfecho,
        p_valor_abatimento: valorAbatimento ?? null,
        p_ja_reprovadas: jaReprovadas ?? null,
      });
      if (error) throw new Error(error.message);
      if (data?.repetido) toast.info('Esta ocorrência já estava encerrada. Nada foi alterado.');
      else if (valorAbatimento && data?.desconto_aplicado != null && data.desconto_aplicado < valorAbatimento)
        toast.info(`O desconto foi registrado, mas vale ${data.desconto_aplicado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}: a ordem já foi encerrada, e peça que o Estoque não aprovou já não é paga.`);
      else if (data?.aguarda_aprovacao_de)
        toast.info(`${valorAbatimento ? 'O desconto foi combinado' : 'O aceite foi registrado'}; falta o Estoque aprovar as ${data.aguarda_aprovacao_de} peças. Ele recebe o pedido de nova triagem sozinho.`);
      else if ((data?.parcelas_liberadas ?? 0) > 0) toast.success('Ocorrência encerrada: o saldo retido foi liberado para o pagamento.');
      else if ((data?.ocorrencias_abertas ?? 0) > 0) toast.success('Ocorrência encerrada. Ainda há outra aberta nesta OC, então o saldo segue retido.');
      else if (data?.saldo_retido_por && MOTIVO_DO_SALDO_RETIDO[data.saldo_retido_por])
        toast.info(`Ocorrência encerrada. Se houver saldo do fabricado, ele segue retido: ${MOTIVO_DO_SALDO_RETIDO[data.saldo_retido_por]}.`);
      else toast.success('Ocorrência encerrada.');
      await queryClient.invalidateQueries({ queryKey: chaveDaConsulta(pedidoId) });
      await queryClient.invalidateQueries({ queryKey: ['situacao-da-compra', pedidoId] });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao encerrar ocorrência do fornecedor', { ocorrenciaId, error: msg });
      // O banco manda "codigo: frase para a pessoa".
      toast.error('Não foi possível encerrar a ocorrência: ' + msg.replace(/^[a-z_]+: /, ''));
    } finally {
      setEncerrando(null);
    }
  }, [queryClient, pedidoId]);

  const tirarDesconto = useCallback(async (ocorrenciaId: string, motivo: string) => {
    setEncerrando(ocorrenciaId);
    try {
      const { error } = await chamarRpc('tirar_desconto_da_ocorrencia', { p_ocorrencia_id: ocorrenciaId, p_motivo: motivo.trim() });
      if (error) throw new Error(error.message);
      toast.success('Desconto tirado. O que falta pagar foi recalculado.');
      await queryClient.invalidateQueries({ queryKey: chaveDaConsulta(pedidoId) });
      await queryClient.invalidateQueries({ queryKey: ['situacao-da-compra', pedidoId] });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Falha ao tirar o desconto da ocorrência', { ocorrenciaId, error: msg });
      toast.error('Não foi possível tirar o desconto: ' + msg.replace(/^[a-z_]+: /, ''));
    } finally {
      setEncerrando(null);
    }
  }, [queryClient, pedidoId]);

  return { ...consulta, encerrar, encerrando, tirarDesconto };
}