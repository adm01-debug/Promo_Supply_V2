import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { toast } from "@/lib/feedbackToast";

export interface EstoqueItem {
  id: string;
  produto_id: string;
  localizacao: string;
  quantidade_atual: number;
  estoque_minimo: number | null;
  estoque_maximo: number | null;
  ponto_pedido: number | null;
  ultimo_inventario: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  produto_nome?: string;
  produto_codigo?: string;
}

export interface Movimentacao {
  id: string;
  estoque_id: string;
  tipo: 'entrada' | 'saida' | 'ajuste' | 'transferencia' | 'reserva';
  quantidade: number;
  motivo: string | null;
  referencia_tipo: string | null;
  referencia_id: string | null;
  data_movimentacao: string;
  usuario_id: string;
}

/** Uma linha do extrato. No banco `usuario_id` e `data_movimentacao` sao
 *  nullable (snapshot `docs/contexto/supabase/tables/public/estoque_movimentacoes.md`),
 *  ao contrario do que `Movimentacao` declara para o caminho de insert. */
export type MovimentacaoExtrato = Omit<Movimentacao, 'usuario_id' | 'data_movimentacao'> & {
  usuario_id: string | null;
  data_movimentacao: string | null;
};

/** Extrato de uma linha de estoque. A tabela so recebia INSERT (aqui e em
 *  useDevolucoes.ts:326) e nenhuma tela lia: o saldo aparecia em /estoque sem
 *  responder quem tirou, quando e por que motivo. A policy de SELECT por
 *  organizacao para `authenticated` ja existe; nao houve mudanca de banco. */
export function useMovimentacoesEstoque(estoqueId: string | null) {
  return useQuery({
    queryKey: ["estoque-movimentacoes", estoqueId],
    queryFn: async () => {
      if (!estoqueId) return [];
      const { data, error } = await supabase
        .from("estoque_movimentacoes")
        .select("id, estoque_id, tipo, quantidade, motivo, referencia_tipo, referencia_id, usuario_id, data_movimentacao")
        .eq("estoque_id", estoqueId)
        .order("data_movimentacao", { ascending: false })
        .limit(100);

      if (error) throw error;
      return (data || []) as MovimentacaoExtrato[];
    },
    enabled: !!estoqueId,
    staleTime: 30_000,
  });
}

export function useEstoque() {
  const { organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data: estoque = [], isLoading } = useQuery({
    queryKey: ["estoque", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];
      const { data, error } = await supabase
        .from("estoque")
        .select("id, produto_id, localizacao, quantidade_atual, estoque_minimo, estoque_maximo, ponto_pedido, ultimo_inventario, created_at, updated_at, produtos(nome, codigo)")
        .eq('organization_id', organizationId)
        .order("localizacao");
      
      if (error) throw error;
      
      return (data || []).map((item) => ({
        ...item,
        produto_nome: (item as { produtos?: { nome?: string; codigo?: string } | null }).produtos?.nome,
        produto_codigo: (item as { produtos?: { nome?: string; codigo?: string } | null }).produtos?.codigo,
      })) as EstoqueItem[];
    },
    enabled: !!organizationId,
    staleTime: 60_000,
  });

  const movimentar = useMutation({
    mutationFn: async (mov: Omit<Movimentacao, 'id' | 'data_movimentacao' | 'usuario_id'>) => {
      if (!organizationId) throw new Error("Organization ID missing");

      const { data, error } = await supabase
        .from("estoque_movimentacoes")
        .insert({
          ...mov,
          organization_id: organizationId,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estoque", organizationId] });
      queryClient.invalidateQueries({ queryKey: ["estoque-movimentacoes"] });
      toast.success("Movimentação registrada com sucesso!");
    },
    onError: (err: Error) => toast.error("Erro ao registrar movimentação: " + err.message),
  });

  const criarItemEstoque = useMutation({
    mutationFn: async (item: Partial<EstoqueItem>) => {
      if (!organizationId) throw new Error("Organization ID missing");
      // Strip joined/computed fields before inserting into the DB table
      const { produto_nome: _pn, produto_codigo: _pc, ...itemData } = item;
      const { data, error } = await supabase
        .from("estoque")
        .insert({
          ...itemData,
          organization_id: organizationId,
        } as never)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estoque", organizationId] });
      toast.success("Produto vinculado ao estoque!");
    },
    onError: (err: Error) => toast.error("Erro ao vincular ao estoque: " + err.message),
  });

  return { estoque, isLoading, movimentar, criarItemEstoque };
}
