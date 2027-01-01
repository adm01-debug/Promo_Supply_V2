/**
 * Pedido e cancelamento na XBZ (etapa E630).
 *
 * `GerarPedidos` nao tem chave de idempotencia do lado da XBZ: repetir a chamada
 * compra de novo. A trava aqui e no banco, por (tenant, solicitacao), reservada
 * ANTES da chamada externa -- duplo clique, retry de rede, duas pessoas juntas ou
 * chamadas em paralelo caem na mesma reserva e so uma chega a XBZ.
 *
 * Cancelamento e outra regra: a XBZ responde texto (nao diz que cancelou), e o
 * espelho `xbz_pedidos` passa a mostrar `id_status = 0` ("PEDIDO CANCELADO",
 * DOCS/INTEGRACOES/XBZ.md 4.2) na proxima `xbz-sync-pedidos`. Por isso o estado
 * "cancelado" so vem do status do fornecedor; erro, demora ou resposta vazia
 * viram "a confirmar" e nunca cancelam nada.
 *
 * `conferirAlcada`, `gerarPedidosComTrava` e `cancelarComStatus` recebem o cliente
 * e a chamada externa por parametro para o ensaio poder trocar a XBZ simulada.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  bloqueioGerarPedidos,
  DEDUP_INCERTO_SEGUNDOS,
  type TentativaGerarPedidos,
} from "./xbz_carrinho.ts";

/** Acoes da trava: uma reserva por (tenant, acao, chave). */
export type AcaoTrava = "gerarPedidos" | "cancelarPedido";

export interface ReservaCompra {
  /** A reserva criada (ou a que ja existia) e minha. */
  dona: boolean;
  criadaAgora: boolean;
  /** Motivo da recusa; `null` = pode seguir. */
  motivo: string | null;
  /** A XBZ pode ter recebido o pedido: resultado a confirmar, nunca reenviar sozinho. */
  resultadoAConfirmar: boolean;
}

/**
 * Compra so vai ao fornecedor com aprovacao de alcada registrada. A verdade e a
 * tabela `approval_workflows`: `solicitacao_id` = solicitacao, `status` = approved.
 * Ela NAO tem `tenant_id`; a empresa vem do vinculo do usuario (`user_tenants`, o
 * mesmo de `xbz_auth.authenticate`), entao a chamada confere que o tenant pedido e'
 * o do usuario antes de aceitar a alcada.
 */
export async function conferirAlcada(
  admin: SupabaseClient,
  tenantId: string,
  solicitacaoId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const { data: vinculo, error: erroVinculo } = await admin
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (erroVinculo) return { ok: false, motivo: `Falha ao conferir a alcada: ${erroVinculo.message}` };
  if (!vinculo) return { ok: false, motivo: "A compra nao e' da empresa deste usuario." };

  const { data, error } = await admin
    .from("approval_workflows")
    .select("status")
    .eq("solicitacao_id", solicitacaoId)
    .eq("status", "approved")
    .limit(1);
  if (error) return { ok: false, motivo: `Falha ao conferir a alcada: ${error.message}` };
  if (!data || data.length === 0) {
    return {
      ok: false,
      motivo: "A compra ainda nao tem aprovacao de alcada registrada. Pedido ao fornecedor fica bloqueado.",
    };
  }
  return { ok: true };
}

/** `SolicitacaoJaGeradaError`: a mesma compra ja virou pedido -- nao compra de novo. */
export class SolicitacaoJaGeradaError extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "SolicitacaoJaGeradaError";
  }
}

const jaTemPedido = (solicitacaoId: string): string =>
  `A solicitacao ${solicitacaoId} ja foi enviada a XBZ. Confira a aba Pedidos antes de gerar de novo.`;

/** O espelho de pedidos ja mostra pedido desta compra (o pedido saiu, mesmo sem o proxy registrar). */
export async function pedidoJaEspelhado(
  admin: SupabaseClient,
  tenantId: string,
  solicitacaoId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("xbz_pedidos")
    .select("pedido_numero")
    .eq("tenant_id", tenantId)
    .eq("compra_solicitacao_id", solicitacaoId)
    .limit(1);
  if (error) return false;
  return (data?.length ?? 0) > 0;
}

interface ReservaRow {
  status: string;
  reservado_por: string | null;
  reservado_em: string | null;
}

/**
 * Reserva o envio: uma linha por (tenant, 'gerarPedidos', solicitacao).
 *
 * - Sem linha: a primeira tentativa cria e segue.
 * - Linha `enviado` / `a_confirmar`: nunca de novo (a XBZ nao desfaz e nao avisa).
 * - Linha `falhou` / `liberado` com tentativa registrada ha menos de 30s: recusa
 *   (duplo clique enquanto a primeira ainda esta no ar).
 * - Linha velha: a tentativa anterior terminou com erro, pode tentar.
 * - Empate na corrida (dois pedem a reserva ao mesmo tempo): so quem conseguiu
 *   criar segue; o outro recebe `dona = false`.
 */
export async function reservarCompra(
  admin: SupabaseClient,
  params: { tenantId: string; solicitacaoId: string; userId: string | null; acao?: "gerarPedidos" | "cancelarPedido" },
  agoraMs = Date.now(),
): Promise<ReservaCompra> {
  const { tenantId, solicitacaoId, userId } = params;
  const acao = params.acao ?? "gerarPedidos";
  const agora = new Date(agoraMs).toISOString();
  const jaGerada = { dona: false, criadaAgora: false, motivo: jaTemPedido(solicitacaoId), resultadoAConfirmar: false };

  // 1. O pedido ja pode estar no espelho sem passar por esta reserva.
  if (acao === "gerarPedidos" && await pedidoJaEspelhado(admin, tenantId, solicitacaoId)) return jaGerada;

  const { data: existente, error: erroLeitura } = await admin
    .from("xbz_envio_reservas")
    .select("status, reservado_por, reservado_em")
    .eq("tenant_id", tenantId)
    .eq("acao", acao)
    .eq("chave", solicitacaoId)
    .maybeSingle();
  if (erroLeitura) {
    return { dona: false, criadaAgora: false, motivo: "Falha ao reservar o envio: o banco recusou a reserva", resultadoAConfirmar: false };
  }

  if (existente) {
    const row = existente as ReservaRow;
    if (row.status === "enviado") return jaGerada;
    if (row.status === "a_confirmar") {
      return {
        dona: false,
        criadaAgora: false,
        motivo: "A ultima tentativa terminou sem resposta da XBZ. Confira a aba Pedidos e aguarde 5 minutos antes de repetir.",
        resultadoAConfirmar: true,
      };
    }
    const emVoo = row.status === "reservado" && row.reservado_em !== null &&
      agoraMs - Date.parse(row.reservado_em) <= DEDUP_INCERTO_SEGUNDOS * 1000;
    if (emVoo) {
      return {
        dona: false,
        criadaAgora: false,
        motivo: "A mesma compra ja esta sendo enviada agora. Aguarde a resposta antes de repetir.",
        resultadoAConfirmar: false,
      };
    }
  }

  // 2. Tenta gravar a reserva. \ignoreDuplicates\ faz o banco recusar a corrida.
  const { data: criada, error: erroInsert } = await admin
    .from("xbz_envio_reservas")
    .upsert(
      {
        tenant_id: tenantId,
        acao,
        chave: solicitacaoId,
        status: "reservado",
        reservado_por: userId,
        reservado_em: agora,
        pedido_numero: null,
        erro: null,
      },
      { onConflict: "tenant_id,acao,chave", ignoreDuplicates: true },
    )
    .select("id");
  if (erroInsert) {
    console.error("[xbz] falha ao reservar o envio:", erroInsert.message);
    return { dona: false, criadaAgora: false, motivo: "Falha ao reservar o envio: o banco recusou a reserva", resultadoAConfirmar: false };
  }
  if (criada && (criada as unknown[]).length > 0) return { dona: true, criadaAgora: true, motivo: null, resultadoAConfirmar: false };

  // 3. Ja existia e estava velha: a troca so vale se ninguem mexeu no meio.
  const { data: trocada } = await admin
    .from("xbz_envio_reservas")
    .update({ status: "reservado", reservado_por: userId, reservado_em: agora, erro: null })
    .eq("tenant_id", tenantId)
    .eq("acao", acao)
    .eq("chave", solicitacaoId)
    .in("status", ["falhou", "liberado"])
    .select("id");
  if (trocada && (trocada as unknown[]).length > 0) return { dona: true, criadaAgora: false, motivo: null, resultadoAConfirmar: false };

  return {
    dona: false,
    criadaAgora: false,
    motivo: "Outra tentativa acabou de assumir o envio desta compra. Aguarde a resposta antes de repetir.",
    resultadoAConfirmar: false,
  };
}

/** Fecha a reserva. \_confirmar\ = a chamada nao voltou: pode ter comprado. */
export async function fecharReserva(
  admin: SupabaseClient,
  params: { tenantId: string; solicitacaoId: string; acao?: "gerarPedidos" | "cancelarPedido"; status: "enviado" | "falhou" | "a_confirmar" | "liberado"; pedidoNumero?: string | null; erro?: string | null },
  agoraMs = Date.now(),
): Promise<void> {
  const { error } = await admin
    .from("xbz_envio_reservas")
    .update({
      status: params.status,
      pedido_numero: params.pedidoNumero ?? null,
      erro: params.erro ?? null,
      reservado_em: new Date(agoraMs).toISOString(),
    })
    .eq("tenant_id", params.tenantId)
    .eq("acao", params.acao ?? "gerarPedidos")
    .eq("chave", params.solicitacaoId);
  if (error) console.error("[xbz] falha ao fechar a reserva do envio:", error.message);
}

/** Tentativas da janela de deduplicacao (double-submit / retry de rede). */
async function tentativasRecentes(
  admin: SupabaseClient,
  tenantId: string,
  agoraMs: number,
): Promise<TentativaGerarPedidos[]> {
  const since = new Date(agoraMs - DEDUP_INCERTO_SEGUNDOS * 1000).toISOString();
  const { data } = await admin
    .from("xbz_carrinho_log")
    .select("success, response_status, created_at")
    .eq("tenant_id", tenantId)
    .eq("action", "gerarPedidos")
    .gte("created_at", since);
  return (data ?? []) as TentativaGerarPedidos[];
}

/**
 * Envia o pedido uma vez por compra.
 *
 * Ordem: janela de deduplicacao (o que ja saiu) -> reserva da compra -> chamada.
 * A reserva fica em `enviado` (com o numero do fornecedor, quando volta) ou em
 * `a_confirmar` quando a chamada nao deu resposta -- das duas formas, a repeticao
 * nao compra de novo.
 */
export async function gerarPedidosComTrava<T>(
  admin: SupabaseClient,
  params: { tenantId: string; userId: string; solicitacaoId: string },
  enviar: () => Promise<T>,
  agoraMs = Date.now(),
): Promise<{ data: T; pedidoNumero: string | null; reserva: ReservaCompra }> {
  const bloqueio = bloqueioGerarPedidos(await tentativasRecentes(admin, params.tenantId, agoraMs), agoraMs);
  if (bloqueio) throw new SolicitacaoJaGeradaError(bloqueio);

  const reserva = await reservarCompra(admin, params, agoraMs);
  if (!reserva.dona) {
    throw new SolicitacaoJaGeradaError(reserva.motivo ?? jaTemPedido(params.solicitacaoId));
  }

  let data: T;
  try {
    data = await enviar();
  } catch (err) {
    // 504 e timeout: a XBZ pode ter gerado o pedido sem responder. Fica a
    // confirmar e o usuario nunca reenvia sozinho.
    const status = (err as { status?: number })?.status;
    const incerto = status === 504 || status === 408;
    await fecharReserva(admin, {
      tenantId: params.tenantId,
      solicitacaoId: params.solicitacaoId,
      status: incerto ? "a_confirmar" : "falhou",
      erro: (err as Error)?.message ?? "erro ao gerar pedidos",
    });
    throw err;
  }

  const pedidoNumero = pedidoNumeroGerado(data);
  await fecharReserva(admin, {
    tenantId: params.tenantId,
    solicitacaoId: params.solicitacaoId,
    status: "enviado",
    pedidoNumero,
  });
  return { data, pedidoNumero, reserva };
}

/** Numero do primeiro pedido que a XBZ devolveu (o espelho casa por ele). */
export function pedidoNumeroGerado(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  // A XBZ devolve { status, data: [...] }; se vier { data: { status, data } }, abre o envelope.
  // A XBZ responde { status: 200, data: [...] }; o transporte pode embrulhar
  // essa resposta em { status, data: { status, data: [...] } } (envelope duplo).
  let env = data as { status?: unknown; data?: unknown };
  for (let nivel = 0; nivel < 3; nivel++) {
    if (!env || typeof env !== "object" || Array.isArray(env)) break;
    if (Array.isArray(env.data)) break;
    const interno = env.data as { status?: unknown; data?: unknown } | null;
    if (!interno || typeof interno !== "object") break;
    if (interno.status !== undefined || interno.data !== undefined) env = interno;
    else break;
  }
  const lista = Array.isArray(env.data) ? env.data as unknown[] : null;
  if (!lista) return null;
  for (const linha of lista as Array<{ pedidoNumero?: unknown; PedidoNumero?: unknown } | null>) {
    if (!linha) continue;
    const numero = String(linha.pedidoNumero ?? linha.PedidoNumero ?? "").trim();
    if (numero) return numero;
  }
  return null;
}

export function statusDoCancelamento(raw: unknown): "cancelado" | "nao_cancelado" | "a_confirmar" {
  if (raw === null || raw === undefined) return "a_confirmar";
  if (!Array.isArray(raw)) return "a_confirmar";
  const linhas = raw.filter((l): l is Record<string, unknown> => !!l && typeof l === "object");
  if (linhas.length === 0) return "a_confirmar";
  if (linhas.some((l) => Number(l.idStatus ?? l.id_status) === 0)) return "cancelado";
  return "nao_cancelado";
}