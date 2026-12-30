/**
 * Tarefa [28] da coordenacao (mural 14/12 21:25): cobranca de prazo do
 * fornecedor pelo canal do Zapp e aviso de risco ao comprador dono do pedido.
 *
 * Estado medido em 15/12/2026 (nao suposto):
 *   - o contrato de `external-send-message` no Zapp aceita `collaborator`
 *     (resolvido por e-mail no espelho do DP) e `group`; nao existe destinatario
 *     externo, entao fornecedor nao e um alvo que o canal resolva hoje;
 *   - `fornecedores.telefone` esta preenchido em 8 de 1954 cadastros.
 *
 * Por isso a cobranca sai por tres fios, do mais certo ao mais fraco, e o fio
 * que falta vira log e aviso -- nunca falha silenciosa:
 *   1. notificacao ao comprador com prioridade alta, que tambem vai ao WhatsApp
 *      dele pelo fio de `_shared/notifications.ts`;
 *   2. mensagem no grupo de compras (`ZAPP_GRUPO_COMPRAS`), quando configurado;
 *   3. mensagem direta ao telefone do fornecedor, quando houver telefone
 *      entregavel. Sem par no espelho o Zapp devolve `destinatario_nao_resolvido`
 *      e o comprador recebe o aviso de que a cobranca direta nao saiu.
 *
 * A notificacao ao comprador e a trava de idempotencia: o cron roda a cada 30
 * minutos e sem ela o fornecedor receberia a mesma cobranca dezenas de vezes
 * por dia.
 */
import { insertNotification, type NotificationTarget } from "../_shared/notifications.ts";
import {
  enviarParaGrupo,
  enviarPeloZapp,
  telefoneEntregavel,
  type ResultadoZapp,
} from "../_shared/zappMensagens.ts";
import { faixaDoPrazo, limitesPorEmpresa, type LimitesPorEmpresa, somarDias } from "./limitesSla.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

/** Intervalo minimo entre duas cobrancas do mesmo pedido. */
export const JANELA_COBRANCA_HORAS = 48;

/** Proposito do grupo de trabalho que cobra prazo (`ZAPP_GRUPO_COMPRAS`). */
export const GRUPO_COMPRAS = "COMPRAS";

/** Status em que a bola esta com o fornecedor. */
export const STATUS_DO_FORNECEDOR = ["aprovado", "enviado", "em_transito"] as const;

const DIA_MS = 86_400_000;

export interface FornecedorDoPedido {
  razao_social?: string | null;
  nome_fantasia?: string | null;
  telefone?: string | null;
}

export interface PedidoEmRisco {
  id: string;
  numero: string;
  data_previsao: string;
  status: string;
  comprador_id: string | null;
  tenant_id: string | null;
  fornecedor: FornecedorDoPedido | null;
}

export interface Logger {
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export interface ResultadoCobrancaPrazo {
  prazo_pedidos_em_risco: number;
  prazo_cobrancas: number;
  prazo_grupos: number;
  prazo_fornecedores: number;
  prazo_sem_comprador: number;
  prazo_sem_contato: number;
}

export type RegistrarAviso = (
  supabase: Db,
  alvo: NotificationTarget,
  opcoes: { dedupeSince?: string },
) => Promise<{ ok: boolean; skipped?: string }>;

/**
 * Dia civil de Sao Paulo (UTC-3, sem horario de verao desde 2019) de um
 * instante, no formato `AAAA-MM-DD`. A edge roda em UTC: entre 21h e 24h de
 * Sao Paulo `toISOString()` ja esta no dia seguinte e o pedido com previsao
 * para hoje saia como vencido ("venceu ha 1 dia") antes da meia-noite.
 */
export function diaEmSaoPaulo(agora: Date): string {
  return new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Dias inteiros entre hoje (dia civil de Sao Paulo) e a previsao. Negativo =
 * previsao ja venceu.
 */
export function diasAte(dataPrevisao: string, agora: Date): number {
  const alvo = Date.parse(`${dataPrevisao.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(alvo)) return 0;
  const hoje = Date.parse(`${diaEmSaoPaulo(agora)}T00:00:00.000Z`);
  return Math.round((alvo - hoje) / DIA_MS);
}

/** Data de previsao no formato que o fornecedor le. */
export function dataBR(dataPrevisao: string): string {
  const [ano, mes, dia] = dataPrevisao.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Soma dias a uma data `AAAA-MM-DD` sem sair do calendario. */
export function somaDias(dia: string, dias: number): string {
  const alvo = new Date(`${dia}T00:00:00.000Z`);
  alvo.setUTCDate(alvo.getUTCDate() + dias);
  return alvo.toISOString().slice(0, 10);
}

export function prazoEmPalavras(dias: number): string {
  if (dias < 0) return `venceu ha ${Math.abs(dias)} dia${Math.abs(dias) === 1 ? "" : "s"}`;
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanha";
  return `vence em ${dias} dias`;
}

export function nomeDoFornecedor(fornecedor: FornecedorDoPedido | null): string {
  const nome = (fornecedor?.nome_fantasia ?? "").trim() || (fornecedor?.razao_social ?? "").trim();
  return nome === "" ? "fornecedor" : nome;
}

/** Texto que o fornecedor recebe. Curto, com a pergunta que fecha a pendencia. */
export function textoParaFornecedor(pedido: PedidoEmRisco, dias: number): string {
  return [
    `*Promo Brindes — prazo do pedido ${pedido.numero}*`,
    "",
    `Ola, ${nomeDoFornecedor(pedido.fornecedor)}! O pedido ${pedido.numero} esta com previsao de entrega`,
    `para ${dataBR(pedido.data_previsao)} (${prazoEmPalavras(dias)}) e ainda nao temos a confirmacao de envio.`,
    "",
    "Pode responder com a data real de envio ou o novo prazo? Se ja enviou, mande o codigo de rastreamento.",
    "",
    "_Promo Supply — cobranca automatica de prazo._",
  ].join("\n");
}

/** Texto do grupo de trabalho: quem cobra precisa saber de quem e o pedido. */
export function textoParaGrupo(pedido: PedidoEmRisco, dias: number): string {
  return [
    `*Cobranca de prazo — pedido ${pedido.numero}*`,
    "",
    `Fornecedor: ${nomeDoFornecedor(pedido.fornecedor)}`,
    `Previsao: ${dataBR(pedido.data_previsao)} (${prazoEmPalavras(dias)})`,
    `Status do pedido: ${pedido.status}`,
    "",
    "O pedido segue sem confirmacao de envio. O comprador responsavel foi avisado.",
    "",
    "_Promo Supply — cobranca automatica de prazo._",
  ].join("\n");
}

export function mensagemParaComprador(pedido: PedidoEmRisco, dias: number): string {
  return `Pedido ${pedido.numero} de ${nomeDoFornecedor(pedido.fornecedor)}: previsao ${dataBR(pedido.data_previsao)} (${prazoEmPalavras(dias)}) e sem confirmacao de envio. Cobranca de prazo disparada ao fornecedor e ao grupo de compras.`;
}

/**
 * Abre a cobranca de cada pedido em risco, uma vez por janela. Nunca lanca: o
 * cron de SLA nao pode cair porque o canal do Zapp esta fora.
 */
export async function cobrarPrazoDosFornecedores(opcoes: {
  supabase: Db;
  logger: Logger;
  agora?: Date;
  janelaHoras?: number;
  /** Janela de risco por empresa; sem configuracao valem 2 dias. */
  limites?: LimitesPorEmpresa;
  enviarZapp?: typeof enviarPeloZapp;
  enviarGrupo?: typeof enviarParaGrupo;
  registrarAviso?: RegistrarAviso;
}): Promise<ResultadoCobrancaPrazo> {
  const { supabase, logger } = opcoes;
  const agora = opcoes.agora ?? new Date();
  const janelaHoras = opcoes.janelaHoras ?? JANELA_COBRANCA_HORAS;
  const enviarZapp = opcoes.enviarZapp ?? enviarPeloZapp;
  const enviarGrupo = opcoes.enviarGrupo ?? enviarParaGrupo;
  const registrarAviso: RegistrarAviso = opcoes.registrarAviso ?? insertNotification;
  const limites = opcoes.limites ?? limitesPorEmpresa([]);

  const resultado: ResultadoCobrancaPrazo = {
    prazo_pedidos_em_risco: 0,
    prazo_cobrancas: 0,
    prazo_grupos: 0,
    prazo_fornecedores: 0,
    prazo_sem_comprador: 0,
    prazo_sem_contato: 0,
  };

  const { data, error } = await supabase
    .from("pedidos")
    .select("id, numero, data_previsao, status, comprador_id, tenant_id, fornecedor:fornecedores(razao_social, nome_fantasia, telefone)")
    .in("status", [...STATUS_DO_FORNECEDOR])
    .lte("data_previsao", somarDias(agora, limites.maiorAtencao));

  if (error) {
    logger.error("Pedidos em risco de prazo ilegiveis", { error });
    return resultado;
  }

  const pedidos = ((data ?? []) as PedidoEmRisco[]).filter(
    (p) => faixaDoPrazo(p.data_previsao, agora, limites.de(p.tenant_id)) !== null,
  );
  resultado.prazo_pedidos_em_risco = pedidos.length;
  const desde = new Date(agora.getTime() - janelaHoras * 3_600_000).toISOString();
  const dia = diaEmSaoPaulo(agora);

  for (const pedido of pedidos) {
    if (!pedido.comprador_id) {
      // Sem comprador nao ha quem receba a trava de idempotencia: cobrar aqui
      // mandaria a mesma mensagem ao fornecedor a cada 30 minutos.
      resultado.prazo_sem_comprador++;
      logger.warn("Pedido em risco sem comprador: cobranca nao disparada", {
        pedido_id: pedido.id,
        numero: pedido.numero,
      });
      continue;
    }

    const dias = diasAte(pedido.data_previsao, agora);
    const aviso = await registrarAviso(
      supabase,
      {
        user_id: pedido.comprador_id,
        tenant_id: pedido.tenant_id,
        type: "prazo_fornecedor_cobrado",
        title: `Cobranca de prazo: ${pedido.numero}`,
        message: mensagemParaComprador(pedido, dias),
        priority: dias <= 0 ? "critical" : "high",
        data: {
          pedido_id: pedido.id,
          pedido_numero: pedido.numero,
          data_previsao: pedido.data_previsao,
          dias,
          fornecedor: nomeDoFornecedor(pedido.fornecedor),
        },
        action_url: `/pedidos?id=${pedido.id}`,
        action_label: "Ver Pedido",
      },
      { dedupeSince: desde },
    );

    if (!aviso.ok) {
      if (aviso.skipped === "duplicada") {
        logger.info("Cobranca de prazo ja aberta na janela", {
          pedido_id: pedido.id,
          numero: pedido.numero,
          janela_horas: janelaHoras,
        });
      } else {
        logger.warn("Cobranca de prazo nao abriu a notificacao do comprador", {
          pedido_id: pedido.id,
          numero: pedido.numero,
          motivo: aviso.skipped ?? "erro",
        });
      }
      continue;
    }
    resultado.prazo_cobrancas++;

    const grupo = await enviarGrupo(GRUPO_COMPRAS, textoParaGrupo(pedido, dias));
    registrarResultado(logger, "grupo de compras", grupo, {
      pedido_id: pedido.id,
      numero: pedido.numero,
    });
    if (grupo.ok) resultado.prazo_grupos++;

    const telefone = telefoneEntregavel(pedido.fornecedor?.telefone);
    if (telefone === null) {
      resultado.prazo_sem_contato++;
      logger.info("Fornecedor sem telefone entregavel: cobranca direta nao sai", {
        pedido_id: pedido.id,
        numero: pedido.numero,
      });
      continue;
    }

    const envio = await enviarZapp({ telefone }, textoParaFornecedor(pedido, dias), {
      requestId: `prazo-${pedido.id}-${dia}`,
    });
    registrarResultado(logger, "fornecedor", envio, {
      pedido_id: pedido.id,
      numero: pedido.numero,
    });

    if (envio.ok) {
      resultado.prazo_fornecedores++;
      continue;
    }

    // A cobranca direta nao saiu: o comprador precisa saber que a bola voltou
    // para ele em vez de acreditar que o fornecedor foi avisado.
    resultado.prazo_sem_contato++;
    const motivo = envio.motivo ?? envio.aguardando ?? "canal_indisponivel";
    const segundo = await registrarAviso(
      supabase,
      {
        user_id: pedido.comprador_id,
        tenant_id: pedido.tenant_id,
        type: "prazo_fornecedor_sem_canal",
        title: `Cobranca direta nao saiu: ${pedido.numero}`,
        message: `A cobranca direta ao fornecedor ${nomeDoFornecedor(pedido.fornecedor)} do pedido ${pedido.numero} nao saiu (${motivo}). Cobre o prazo por telefone ou e-mail e registre a resposta no pedido.`,
        priority: "high",
        data: {
          pedido_id: pedido.id,
          pedido_numero: pedido.numero,
          motivo,
        },
        action_url: `/pedidos?id=${pedido.id}`,
        action_label: "Ver Pedido",
      },
      { dedupeSince: desde },
    );
    if (!segundo.ok) {
      logger.warn("Aviso de cobranca direta nao saiu tambem na notificacao", {
        pedido_id: pedido.id,
        numero: pedido.numero,
        motivo: segundo.skipped ?? "erro",
      });
    }
  }

  return resultado;
}

/** Log por fio: `aguardando` (canal nao configurado) nao e erro, mas nao pode sumir. */
function registrarResultado(
  logger: Logger,
  fio: string,
  resultado: ResultadoZapp,
  contexto: Record<string, unknown>,
): void {
  if (resultado.ok) {
    logger.info(`Cobranca de prazo entregue no fio ${fio}`, {
      ...contexto,
      entregues: resultado.entregues,
      duplicado: resultado.duplicado,
    });
    return;
  }
  if (resultado.aguardando !== undefined) {
    logger.warn(`Cobranca de prazo aguardando canal no fio ${fio}`, {
      ...contexto,
      aguardando: resultado.aguardando,
    });
    return;
  }
  logger.warn(`Cobranca de prazo nao saiu no fio ${fio}`, {
    ...contexto,
    motivo: resultado.motivo ?? null,
  });
}
