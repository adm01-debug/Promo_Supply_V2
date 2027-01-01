/**
 * Etapa E181: exportacao de dado de negocio so por pedido registrado.
 *
 * Baixar a planilha de pedidos, solicitacoes, pagamentos ou trilha de auditoria
 * num clique tirava o dado do sistema sem dono, sem prazo e sem quem responda
 * depois (planilha de pagamento em maos erradas nao tem volta). O botao registra
 * o PEDIDO com o motivo; a trilha de auditoria guarda quem pediu, sobre qual
 * recorte e para que. Nenhum arquivo e gerado por aqui.
 */
import { auditHelpers } from '@/services/auditService';
import { toast } from '@/hooks/use-toast';
import type { AuditEntityType } from '@/services/auditService';

export interface PedidoDeExportacao {
  /** O que a pessoa estava vendo: pedidos, solicitacoes, pagamentos, auditoria. */
  origem: string;
  entidade: AuditEntityType;
  /** Quantas linhas estavam no recorte no momento do pedido. */
  quantidade: number;
  motivo: string;
  /** Filtros que estavam aplicados, para o pedido poder ser reproduzido. */
  filtros?: Record<string, unknown> | null;
}

export async function registrarPedidoDeExportacao({
  origem,
  entidade,
  quantidade,
  motivo,
  filtros,
}: PedidoDeExportacao): Promise<void> {
  const justificativa = motivo.trim();
  await auditHelpers.logExport(
    entidade,
    `Pedido de exportacao de ${quantidade} registro(s) de ${origem}: ${justificativa}`,
    { origem, quantidade, justificativa, filtro: filtros ?? null },
  );
  toast({
    title: 'Pedido de exportacao registrado',
    description: 'O pedido esta na trilha de auditoria; o arquivo nao e gerado na tela.',
  });
}

/** O botao so libera o pedido com um motivo escrito (minimo util para quem le depois). */
export const MOTIVO_MINIMO = 5;