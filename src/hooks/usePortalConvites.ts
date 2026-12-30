import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";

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
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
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

/** `lot_id` fica de fora no processo sem lotes (lote único: `preco_unitario` é o total). */
export interface ItemDaProposta {
  lot_id?: string;
  preco_unitario: number;
  prazo_dias?: number;
  validade_dias?: number | null;
}

export interface EnvioDaProposta {
  itens: ItemDaProposta[];
  /** `{ id da pergunta: valor }`. */
  respostas: Record<string, string | number | string[]>;
  observacoes: string;
}

/** A recusa da função (P0001) já é uma frase para o fornecedor; o resto não é mostrado cru. */
const mensagemDoPortal = (e: Error & { code?: string }) =>
  e.code === "P0001" ? e.message : "Não foi possível concluir. Verifique a conexão e tente de novo.";

/** Envio e recusa: nos dois casos o convite é relido, inclusive quando a função recusa. */
function useAcaoNoConvite<V>(id: string, acao: (v: V) => Promise<unknown>, sucesso: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acao,
    onSuccess: () => {
      toast.success(sucesso);
    },
    onError: (e: Error) => {
      toast.error(mensagemDoPortal(e));
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["portal-convite", id] }),
        queryClient.invalidateQueries({ queryKey: ["portal-convites"] }),
      ]),
  });
}

export const useEnviarProposta = (id: string) =>
  useAcaoNoConvite(
    id,
    (envio: EnvioDaProposta) =>
      chamar("portal_enviar_proposta", {
        p_invitation_id: id,
        p_itens: envio.itens,
        p_respostas: envio.respostas,
        p_observacoes: envio.observacoes.trim() || null,
        p_termos: true,
      }),
    "Proposta enviada ao comprador.",
  );

export const useRecusarConvite = (id: string) =>
  useAcaoNoConvite(
    id,
    (motivo: string) => chamar("portal_recusar", { p_invitation_id: id, p_motivo: motivo.trim() || null }),
    "Convite recusado.",
  );
