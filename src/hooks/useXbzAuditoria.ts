import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  CARRINHO_LOG_LIMITE,
  type FiltroCarrinhoLog, type XbzCarrinhoLogRow, type XbzStatusHistoryRow,
} from '@/pages/catalogo-xbz/xbzAuditoria';

/** Linha do tempo de um pedido XBZ, lida de `xbz_pedido_status_history` (somente leitura). */
export const fetchHistoricoStatusXbz = async (pedidoNumero: string): Promise<XbzStatusHistoryRow[]> => {
  const { data, error } = await supabase
    .from('xbz_pedido_status_history')
    .select('id, pedido_numero, campo, valor_anterior, valor_novo, detectado_em')
    .eq('pedido_numero', pedidoNumero)
    .order('detectado_em', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
};

export function useXbzHistoricoStatus(pedidoNumero: string | null) {
  return useQuery({
    queryKey: ['xbz-pedido-status-history', pedidoNumero],
    queryFn: () => fetchHistoricoStatusXbz(pedidoNumero as string),
    enabled: Boolean(pedidoNumero),
    staleTime: 60 * 1000,
  });
}

export interface XbzCarrinhoLogResultado {
  rows: XbzCarrinhoLogRow[];
  nomes: Record<string, string>;
}

/** Auditoria das escritas no portal XBZ, lida de `xbz_carrinho_log` (somente leitura, mais recentes primeiro). */
export const fetchCarrinhoLogXbz = async (filtro: FiltroCarrinhoLog): Promise<XbzCarrinhoLogResultado> => {
  let query = supabase
    .from('xbz_carrinho_log')
    .select('id, user_id, action, payload, response_status, success, error_message, created_at')
    .order('created_at', { ascending: false })
    .limit(CARRINHO_LOG_LIMITE);
  if (filtro.acao !== 'todas') query = query.eq('action', filtro.acao);
  if (filtro.resultado !== 'todos') query = query.eq('success', filtro.resultado === 'sucesso');
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as XbzCarrinhoLogRow[];

  // Nome do usuario e' enfeite: se o perfil nao puder ser lido, a tela mostra o id curto.
  const ids = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))];
  const nomes: Record<string, string> = {};
  if (ids.length > 0) {
    const { data: perfis } = await supabase.from('profiles').select('user_id, full_name, display_name').in('user_id', ids);
    for (const p of perfis ?? []) {
      const nome = p.full_name?.trim() || p.display_name?.trim();
      if (nome) nomes[p.user_id] = nome;
    }
  }
  return { rows, nomes };
};

export function useXbzCarrinhoLog(filtro: FiltroCarrinhoLog) {
  return useQuery({
    queryKey: ['xbz-carrinho-log', filtro.acao, filtro.resultado],
    queryFn: () => fetchCarrinhoLogXbz(filtro),
    staleTime: 60 * 1000,
  });
}
