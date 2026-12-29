import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** O que Compras mandou e o Financeiro não aceitou (`compra.aviso_recusado`). */
export interface AvisoRecusado {
  aviso_id: string;
  aviso_tipo: string;
  /** Frase pronta do Financeiro: o que aconteceu e o que fazer. */
  texto: string;
  recusado_em: string;
}

// `types.ts` só ganha a tabela depois do apply da 20270112150000, como em usePedidoOcorrencias.
const tabela = () =>
  (supabase as unknown as {
    from(t: 'pedido_avisos_recusados'): {
      select(c: string): {
        eq(c: string, v: string): {
          is(c: string, v: null): {
            order(c: string, o: { ascending: boolean }): PromiseLike<{ data: AvisoRecusado[] | null; error: { message: string } | null }>;
          };
        };
      };
    };
  }).from('pedido_avisos_recusados');

/** Só as recusas ainda abertas desta ordem. */
export function useAvisosRecusados(pedidoId: string | undefined) {
  return useQuery({
    queryKey: ['avisos-recusados', pedidoId],
    enabled: !!pedidoId,
    queryFn: async () => {
      const { data, error } = await tabela()
        .select('aviso_id, aviso_tipo, texto, recusado_em')
        .eq('pedido_id', pedidoId as string)
        .is('resolvido_em', null)
        .order('recusado_em', { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}
