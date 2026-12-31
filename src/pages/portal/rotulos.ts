import type { PortalConviteResumo } from "@/hooks/usePortalConvites";

export const TIPO_PROCESSO: Record<PortalConviteResumo["tipo"], string> = {
  rfi: "Pedido de informação (RFI)",
  rfp: "Pedido de proposta (RFP)",
  rfq: "Pedido de cotação (RFQ)",
  auction: "Leilão",
};

export const SITUACAO_PROCESSO: Record<PortalConviteResumo["evento_status"], string> = {
  draft: "Rascunho",
  published: "Aberto",
  in_progress: "Aberto",
  evaluation: "Em avaliação",
  awarded: "Encerrado com vencedor",
  cancelled: "Cancelado",
};

/** O prazo só importa enquanto o processo está aberto. */
export const prazoEncerrado = (encerraEm: string, agora = new Date()) => new Date(encerraEm) <= agora;
