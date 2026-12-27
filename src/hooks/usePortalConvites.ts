import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Retorno de `portal_convites()` (migration 20270111140000). */
export interface PortalConviteResumo {
  id: string;
  status: "pending" | "viewed" | "declined" | "submitted" | "expired";
  convidado_em: string;
  empresa: string;
  fornecedor: string;
  numero: string;
  titulo: string;
  tipo: "rfi" | "rfp" | "rfq" | "auction";
  evento_status: "draft" | "published" | "in_progress" | "evaluation" | "awarded" | "cancelled";
  encerra_em: string;
}

/** Retorno de `portal_convite(id)`; `null` = não existe ou não é desta conta. */
export interface PortalConviteDetalhe {
  id: string;
  status: PortalConviteResumo["status"];
  convidado_em: string;
  empresa: string;
  fornecedor: string;
  evento: {
    numero: string;
    titulo: string;
    descricao: string | null;
    tipo: PortalConviteResumo["tipo"];
    status: PortalConviteResumo["evento_status"];
    moeda: string;
    inicia_em: string | null;
    encerra_em: string;
  };
  lotes: {
    id: string;
    ordem: number;
    codigo: string | null;
    nome: string;
    descricao: string | null;
    quantidade: number | null;
    unidade: string | null;
    especificacoes: unknown;
  }[];
  perguntas: {
    id: string;
    ordem: number;
    tipo: string;
    pergunta: string;
    ajuda: string | null;
    obrigatoria: boolean;
    opcoes: unknown;
  }[];
  proposta: {
    enviada_em: string;
    total: number | null;
    itens: {
      lot_id: string;
      preco_unitario: number;
      preco_total: number;
      prazo_dias: number | null;
      validade_dias: number | null;
      marca: string | null;
      modelo: string | null;
    }[];
  } | null;
}

type RpcDoPortal = (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;

/**
 * As funções `portal_*` só entram em `types.ts` depois do merge da migration (types-sync).
 * São o único acesso da conta do portal: ela não lê tabela nenhuma.
 */
async function chamar<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase.rpc as unknown as RpcDoPortal)(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const usePortalConvites = () =>
  useQuery({
    queryKey: ["portal-convites"],
    queryFn: () => chamar<PortalConviteResumo[]>("portal_convites"),
  });

export const usePortalConvite = (id: string | undefined) =>
  useQuery({
    queryKey: ["portal-convite", id],
    queryFn: () => chamar<PortalConviteDetalhe | null>("portal_convite", { p_invitation_id: id }),
    enabled: !!id,
  });
