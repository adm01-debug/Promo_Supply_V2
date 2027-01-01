/**
 * xbz-proxy — proxy seguro para a API XBZ Brindes.
 *
 * Regras:
 *  - POST obrigatório (405 nos demais métodos)
 *  - JWT validado em código; tenant resolvido de `user_tenants` (nunca do body)
 *  - Papéis: leitura = admin/coordinator/buyer/approver/viewer(conforme ação)
 *            escrita de carrinho = buyer+; gerarPedidos = admin/coordinator
 *  - Credenciais decifradas apenas no servidor, nunca retornadas ao browser
 *  - Toda escrita é auditada em `xbz_carrinho_log`
 */
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import {
  authenticate,
  loadCredentials,
  logCartOperation,
  requirePortalPermission,
  requireRole,
  serviceClient,
  type ResolvedCredentials,
  type XbzCaller,
} from "../_shared/xbz_auth.ts";
import { encryptSecret } from "../_shared/xbz_crypto.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { mascararPortador, montarPortador } from "../_shared/xbz_portador.ts";
import { recusaDaChave } from "../_shared/xbz_travas.ts";
import {
  conferirAlcada,
  gerarPedidosComTrava,
  SolicitacaoJaGeradaError,
} from "../_shared/xbz_pedidos.ts";
import { cancelarComStatus, sincronizarPedidoAgora, type CancelamentoComTrava } from "../_shared/xbz_confirmacao.ts";
import {
  algumPedidoGerado,
  itemConfirmado,
  listaDoCarrinho,
} from "../_shared/xbz_carrinho.ts";
import { ehErroDeContrato, erroCorpoNaoEJson, respostaDeContrato } from "../_shared/contrato_erro.ts";
import { headersDeContrato, validarContratoVersionado } from "../_shared/contrato_versao.ts";
import { XbzProxyContratoVersionado } from "../_shared/contracts.ts";

import {
  extractPermissions,
  XBZ_BUSCA_MIN,
  XbzError,
  xbzCancelarPedido,
  xbzCarrinhoGet,
  xbzCarrinhoWrite,
  xbzConsultaPedidos,
  type XbzPortalCredentials,
  xbzDashboard,
  xbzLogin,
  xbzPessoaToken,
  xbzPortadorAutorizar,
  xbzPortadorCarregar,
  xbzPortadorRevogar,
  type XbzResult,
} from "../_shared/xbz_client.ts";

const READ_ROLES = ["admin", "coordinator", "buyer", "approver"] as const;
const WRITE_ROLES = ["admin", "coordinator", "buyer"] as const;
const ORDER_ROLES = ["admin", "coordinator"] as const;

const READ_ACTIONS = new Set([
  "login", "dashboard", "pessoaToken", "vendedor", "creditoLimite", "empresasGrupo",
  // QA-166: "catalogo", "cores" e "fiscalSt" sairam em 02/12/2026. Catalogo,
  // estoque, cor e dado fiscal (NCM/IPI) nascem no Promo Gifts V4 (PIM) e chegam
  // por leitura na view v_compras_catalogo, pela edge external-db-bridge -- a
  // aba XbzCatalogoTab le por ali desde esta etapa. Raspar catalogo de
  // fornecedor e proibido por AGENTS.md. Sobra aqui so TRANSACAO.
  "pedidos", "pedidoDetalhe",
  "carrinhoResumo", "carrinhoListar", "entregaTipos", "pagamentoTipos",
  "credentialsStatus", "portadorCarregar",
]);

const WRITE_ACTIONS = new Set([
  "itemLancar", "itemAlterar", "itemAlterarQuantidade", "itemRemover", "cancelarPedido",
  "portadorAutorizar", "portadorRevogar",
]);

const ORDER_ACTIONS = new Set(["gerarPedidos"]);
const ADMIN_ACTIONS = new Set(["saveCredentials", "testConnection"]);

const VALID_ACTIONS = new Set([
  ...READ_ACTIONS,
  ...WRITE_ACTIONS,
  ...ORDER_ACTIONS,
  ...ADMIN_ACTIONS,
]);

/**
 * Limites por ação. Ações que geram efeito colateral irreversível na XBZ
 * (gerar/cancelar pedido, salvar credenciais) recebem janelas bem mais
 * estreitas do que leituras de catálogo.
 */
const ACTION_LIMITS: Record<string, { maxRequests: number; windowSeconds: number }> = {
  gerarPedidos: { maxRequests: 3, windowSeconds: 60 },
  cancelarPedido: { maxRequests: 5, windowSeconds: 60 },
  portadorAutorizar: { maxRequests: 5, windowSeconds: 60 },
  portadorRevogar: { maxRequests: 5, windowSeconds: 60 },
  saveCredentials: { maxRequests: 5, windowSeconds: 300 },
  testConnection: { maxRequests: 10, windowSeconds: 300 },
  login: { maxRequests: 20, windowSeconds: 60 },
};
const DEFAULT_LIMIT = { maxRequests: 60, windowSeconds: 60 };

/** Janela de deduplicação para geração de pedidos (double-submit / retry). */
const GERAR_PEDIDOS_DEDUP_SECONDS = 30;

interface Body {
  action?: string;
  [key: string]: unknown;
}


function json(
  payload: unknown,
  cors: Record<string, string>,
  status = 200,
  extra: Record<string, string> = {},
) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...buildResponseHeaders(cors), ...extra },
  });
}

function ok<T>(result: XbzResult<T>, requestId: string, cors: Record<string, string>) {
  return json(
    {
      data: result.data,
      stockConflict: result.stockConflict,
      warning: result.stockConflict
        ? "Conflito de estoque: a XBZ ajustou o item. Confira a quantidade."
        : null,
      requestId,
    },
    cors,
    200,
  );
}

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

// deno-lint-ignore no-explicit-any
async function handleAction(
  action: string,
  body: Body,
  caller: XbzCaller,
  admin: ReturnType<typeof serviceClient>,
  logger: EdgeLogger,
  requestId: string,
  cors: Record<string, string>,
): Promise<Response> {
  // --- Ações administrativas (não exigem credenciais previamente salvas) ---
  if (action === "saveCredentials") {
    requireRole(caller, ["admin"]);
    const user = String(body.portalUser ?? "").trim();
    const password = String(body.portalPassword ?? "").trim();
    const cnpj = String(body.cnpj ?? "").replace(/\D/g, "") || null;
    if (user.length < 3 || user.length > 100) throw new XbzError(400, "Usuário do portal inválido");
    if (password.length < 3 || password.length > 200) throw new XbzError(400, "Senha do portal inválida");
    if (cnpj && cnpj.length !== 14) throw new XbzError(400, "CNPJ deve ter 14 dígitos");

    // Valida contra a XBZ antes de persistir.
    const login = await xbzLogin({ user, password });

    const [userEnc, passEnc] = await Promise.all([
      encryptSecret(user),
      encryptSecret(password),
    ]);

    const { error } = await admin.from("xbz_credentials").upsert({
      tenant_id: caller.tenantId,
      label: String(body.label ?? "") || null,
      portal_user_enc: userEnc,
      portal_password_enc: passEnc,
      cnpj,
      pessoa_id: login.Id,
      razao_social: login.RazaoSocialNome,
      permissions: extractPermissions(login),
      is_active: true,
      last_login_at: new Date().toISOString(),
      last_login_ok: true,
      last_error: null,
      created_by: caller.userId,
      deleted_at: null,
    }, { onConflict: "tenant_id" });

    if (error) throw new XbzError(500, `Falha ao salvar credenciais: ${error.message}`);

    logger.info("credenciais XBZ salvas", { tenantId: caller.tenantId, pessoaId: login.Id });
    return json({
      data: {
        pessoaId: login.Id,
        razaoSocial: login.RazaoSocialNome,
        bloqueado: login.Bloqueado === true,
        permissions: extractPermissions(login),
      },
      requestId,
    }, cors);
  }

  if (action === "credentialsStatus") {
    requireRole(caller, READ_ROLES);
    const { data } = await admin
      .from("xbz_credentials")
      .select("pessoa_id, cnpj, razao_social, permissions, is_active, last_login_at, last_login_ok, last_error, label")
      .eq("tenant_id", caller.tenantId)
      .is("deleted_at", null)
      .maybeSingle();
    return json({ data: data ?? null, requestId }, cors);
  }

  // --- A partir daqui, todas as ações exigem credenciais do tenant ---
  const creds: ResolvedCredentials = await loadCredentials(admin, caller.tenantId);
  const portal = creds.portal;

  if (action === "testConnection" || action === "login") {
    requireRole(caller, action === "testConnection" ? ["admin"] : READ_ROLES);
    const login = await xbzLogin(portal);
    const permissions = extractPermissions(login);
    await admin.from("xbz_credentials")
      .update({
        pessoa_id: login.Id,
        razao_social: login.RazaoSocialNome,
        permissions,
        last_login_at: new Date().toISOString(),
        last_login_ok: true,
        last_error: null,
      })
      .eq("tenant_id", caller.tenantId);

    return json({
      data: {
        pessoaId: login.Id,
        razaoSocial: login.RazaoSocialNome,
        nomeFantasia: login.NomeFantasia,
        bloqueado: login.Bloqueado === true,
        bloqueioMotivo: login.BloqueioMotivoDivulgado,
        permissions,
      },
      requestId,
    }, cors);
  }

  if (action === "dashboard") {
    requireRole(caller, READ_ROLES);
    return ok(await xbzDashboard(portal), requestId, cors);
  }

  if (action === "pessoaToken") {
    // Legado: a XBZ substitui o token de retirada pelo portador (23/11/2026).
    requireRole(caller, READ_ROLES);
    return ok(await xbzPessoaToken(portal), requestId, cors);
  }

  if (action === "portadorCarregar") {
    requireRole(caller, READ_ROLES);
    // 204 na XBZ → data: null (nenhum portador cadastrado).
    return ok(await xbzPortadorCarregar(portal), requestId, cors);
  }

  if (action === "pedidos" || action === "pedidoDetalhe") {
    requireRole(caller, READ_ROLES);
    requirePortalPermission(creds, "WebConsultaPedidos");
    const filters = action === "pedidoDetalhe"
      ? { numeroPedido: String(body.numeroPedido ?? "").trim().slice(0, 30) }
      : {
        idPeriodoSelecionado: num(body.periodo, 1),
        idStatusFinanceiroSelecionado: num(body.statusFinanceiro, 0),
        idStatusLogisticoSelecionado: num(body.statusLogistico, 0),
        idPessoaEmissao: num(body.pessoaEmissao, 0),
        idTipoListagemSelecionada: num(body.tipoListagem, 2),
        idMostraEntregues: num(body.mostraEntregues, 1),
        numeroPedido: String(body.numeroPedido ?? "").trim().slice(0, 30),
      };
    if (action === "pedidoDetalhe" && !filters.numeroPedido) {
      throw new XbzError(400, "numeroPedido é obrigatório");
    }
    return ok(await xbzConsultaPedidos(portal, filters), requestId, cors);
  }


  // --- Leituras do carrinho ---
  const cartReads: Record<string, string> = {
    carrinhoResumo: "CarrinhoResumo",
    carrinhoListar: "CarrinhoItemListar",
    entregaTipos: "EntregaTipoListar",
    pagamentoTipos: "PagamentoTipoListar",
    vendedor: "VendedorCarregar",
    creditoLimite: "CreditoLimiteConsultar",
    empresasGrupo: "PessoasMesmoGrupoListar",
  };
  if (cartReads[action]) {
    requireRole(caller, READ_ROLES);
    if (action.startsWith("carrinho")) requirePortalPermission(creds, "WebCarrinhoVisualizar");
    const result = await xbzCarrinhoGet(cartReads[action], portal);
    if (action === "carrinhoListar") result.data = listaDoCarrinho(result.data);
    return ok(result, requestId, cors);
  }

  // --- Escritas ---
  // Cancelar pedido e autorizar/revogar portador são irreversíveis ou liberam
  // retirada de mercadoria na XBZ: exigem o mesmo nível de gerarPedidos.
  const isOrderAction = ORDER_ACTIONS.has(action) || action === "cancelarPedido" || action.startsWith("portador");
  requireRole(caller, isOrderAction ? ORDER_ROLES : WRITE_ROLES);
  // CPF/RG do motorista nunca vão para a auditoria em claro.
  const auditPayload = action.startsWith("portador") ? mascararPortador(body) : body;


  try {
    let result: XbzResult<unknown>;
    let cancelamento: CancelamentoComTrava | null = null;

    switch (action) {
      case "itemLancar": {
        requirePortalPermission(creds, "WebCarrinhoInserir");
        const produtoId = num(body.produtoId, 0);
        const quantidade = num(body.quantidade, 0);
        if (produtoId <= 0) throw new XbzError(400, "produtoId é obrigatório");
        if (quantidade < 1) throw new XbzError(400, "quantidade deve ser maior ou igual a 1");
        result = await xbzCarrinhoWrite("CarrinhoItemLancar", "POST", portal, {
          ProdutoId: produtoId,
          Quantidade: quantidade,
          // Entra sem marca de envio: `GerarPedidos` só emite item marcado.
          GerarPedido: 0,
        });
        if (!itemConfirmado(result.data)) {
          throw new XbzError(502, "A XBZ não confirmou o item. Confira o carrinho antes de repetir.");
        }
        break;
      }
      case "itemAlterar":
      case "itemAlterarQuantidade": {
        requirePortalPermission(creds, "WebCarrinhoInserir");
        const item = body.item;
        if (!item || typeof item !== "object") throw new XbzError(400, "item é obrigatório");
        const endpoint = action === "itemAlterar" ? "CarrinhoItemAlterar" : "CarrinhoItemAlterarQuantidade";
        result = await xbzCarrinhoWrite(endpoint, "PUT", portal, item);
        break;
      }
      case "itemRemover": {
        requirePortalPermission(creds, "WebCarrinhoInserir");
        const itemId = num(body.itemId, 0);
        if (itemId <= 0) throw new XbzError(400, "itemId é obrigatório");
        result = await xbzCarrinhoWrite("CarrinhoItemRemover", "DELETE", portal, { id: itemId });
        break;
      }
      case "cancelarPedido": {
        // Compra de verdade / irreversivel no fornecedor: mesma chave geral do gerarPedidos.
        const recusa = recusaDaChave(action, Deno.env);
        if (recusa) throw new XbzError(403, recusa);
        const numero = String(body.numeroPedido ?? "").trim().slice(0, 30);
        if (!numero) throw new XbzError(400, "numeroPedido é obrigatório");
        // Cancelado só com o status do fornecedor: a resposta de `CancelarPedido`
        // é texto, então "cancelado" vem do espelho (`id_status = 0`) confirmado
        // junto da XBZ; erro, demora ou silêncio viram "a confirmar".
        // Trava por pedido (E630): duplo clique/retry no mesmo pedido nao
        // dispara dois CancelarPedido na XBZ. O envio e a confirmacao ficam
        // dentro da reserva; so 'cancelado' (status do fornecedor) fecha.
        cancelamento = await cancelarComStatus(
          admin,
          caller.tenantId,
          numero,
          logger,
          portal,
          () => xbzCancelarPedido(portal, numero),
        );
        result = { data: cancelamento.estado, status: 200, stockConflict: false };
        const estadoCancelamento = cancelamento.estado;
        if (estadoCancelamento !== "cancelado") {
          return json(
            {
              data: result.data,
              cancelamento: estadoCancelamento,
              error: estadoCancelamento === "a_confirmar"
                ? "A XBZ ainda não confirmou o cancelamento. O pedido não foi marcado como cancelado; confira no portal antes de repetir."
                : "A XBZ recebeu o pedido de cancelamento, mas o status do pedido ainda não é o de cancelado. O Supply atualiza na sincronização seguinte.",
              requestId,
            },
            cors,
            409,
          );
        }
        // Confirmado pela XBZ: o espelho ja foi atualizado em confirmarCancelamento;
        // forca a sincronizacao completa para o resto do pedido (itens, valores) bater.
        void sincronizarPedidoAgora(admin, caller.tenantId, logger);
        break;
      }
      case "portadorAutorizar": {
        // Compra de verdade / irreversivel no fornecedor: mesma chave geral do gerarPedidos.
        const recusa = recusaDaChave(action, Deno.env);
        if (recusa) throw new XbzError(403, recusa);
        const montado = montarPortador(body);
        if (!montado.ok) throw new XbzError(400, montado.erro);
        result = await xbzPortadorAutorizar(portal, montado.portador);
        break;
      }
      case "portadorRevogar": {
        // Compra de verdade / irreversivel no fornecedor: mesma chave geral do gerarPedidos.
        const recusa = recusaDaChave(action, Deno.env);
        if (recusa) throw new XbzError(403, recusa);
        result = await xbzPortadorRevogar(portal);
        break;
      }
      case "gerarPedidos": {
        requirePortalPermission(creds, "WebPedidoEnviar");
        if (body.confirm !== true) {
          throw new XbzError(400, "Confirmação explícita obrigatória para gerar pedidos na XBZ");
        }
        // Compra de verdade / irreversivel no fornecedor: mesma chave geral do gerarPedidos.
        const recusa = recusaDaChave(action, Deno.env);
        if (recusa) throw new XbzError(403, recusa);
        // Al?ada: todo pedido ao fornecedor tem de apontar a compra que o autorizou.
        // Sem `solicitacaoId` nao ha como conferir a aprovacao, entao a recusa vem
        // antes de qualquer chamada a XBZ -- nem com a chave geral ligada.
        const solicitacaoId = String(body.solicitacaoId ?? "").trim();
        if (!solicitacaoId) {
          throw new XbzError(
            400,
            "Informe a solicitacao de compra (solicitacaoId): pedido ao fornecedor sem compra identificada nao tem como conferir a alcada.",
          );
        }
        const alcada = await conferirAlcada(admin, caller.tenantId, solicitacaoId, caller.userId);
        if (!alcada.ok) {
          throw new XbzError(403, alcada.motivo);
        }
        // Deduplicação: evita que double-click / retry de rede gere o pedido
        // duas vezes na XBZ (operação sem idempotency key do lado deles).
        // A trava é por compra (empresa + solicitação), reservada ANTES da
        // chamada: repetir, duplo clique ou chamada em paralelo não compra de
        // novo, e demora sem resposta fica "a confirmar" em vez de reenviar.
        let gerado: { data: unknown; pedidoNumero: string | null };
        try {
          gerado = await gerarPedidosComTrava(
            admin,
            { tenantId: caller.tenantId, userId: caller.userId, solicitacaoId },
            () => xbzCarrinhoWrite("GerarPedidos", "PUT", portal),
          );
        } catch (err) {
          if (err instanceof SolicitacaoJaGeradaError) throw new XbzError(409, err.message);
          throw err;
        }
        result = gerado.data as XbzResult<unknown>;
        if (!algumPedidoGerado(result.data)) {
          throw new XbzError(
            502,
            "A XBZ não confirmou nenhum pedido gerado. Confira a aba Pedidos e o carrinho antes de repetir.",
          );
        }
        if (gerado.pedidoNumero) void sincronizarPedidoAgora(admin, caller.tenantId, logger);
        break;
      }

      default:
        throw new XbzError(400, `Ação não suportada: ${action}`);
    }

    await logCartOperation(admin, {
      tenantId: caller.tenantId,
      userId: caller.userId,
      action,
      payload: auditPayload,
      status: result.status,
      success: cancelamento === null || cancelamento.estado === "cancelado",
    });

    return ok(result, requestId, cors);
  } catch (err) {
    const xbzErr = err instanceof XbzError ? err : null;
    await logCartOperation(admin, {
      tenantId: caller.tenantId,
      userId: caller.userId,
      action,
      payload: auditPayload,
      status: xbzErr?.status,
      success: false,
      error: (err as Error).message,
    });
    throw err;
  }
}

Deno.serve(async (req) => {
  // `let`: ganha os headers de versao de contrato depois da validacao.
  let cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const logger = new EdgeLogger("xbz-proxy", requestId);

  if (req.method !== "POST") {
    return json({ error: "Método não permitido", requestId }, cors, 405, { Allow: "POST, OPTIONS" });
  }

  const admin = serviceClient();

  try {
    const caller = await authenticate(req, admin);

    let body: Body;
    try {
      body = await req.json() as Body;
    } catch {
      throw erroCorpoNaoEJson({ name: "xbz-proxy", version: XbzProxyContratoVersionado.padrao });
    }

    // Porteiro: valida a FORMA e devolve a versao aplicada. O `body` original
    // segue para `handleAction`, que le chaves direto do corpo (montarPortador,
    // filtros de pedidos) -- trocar pelo objeto parseado descartaria chave
    // desconhecida e mudaria comportamento sem ninguem pedir.
    const contrato = validarContratoVersionado(XbzProxyContratoVersionado, req, body);
    cors = { ...cors, ...headersDeContrato(contrato) };

    const action = String(body.action ?? "");
    if (!VALID_ACTIONS.has(action)) {
      throw new XbzError(400, `Ação inválida: ${action || "(vazia)"}`);
    }

    // Rate limit por ação: escritas críticas têm janela muito mais estreita.
    const limit = ACTION_LIMITS[action] ?? DEFAULT_LIMIT;
    const rl = await checkRateLimit({
      identifier: caller.userId,
      endpoint: `xbz-proxy:${action}`,
      maxRequests: limit.maxRequests,
      windowSeconds: limit.windowSeconds,
    });
    if (!rl.allowed) {
      logger.warn("rate limit atingido", { action, tenantId: caller.tenantId });
      return rateLimitedResponse(rl.retryAfterSeconds, cors);
    }


    logger.info("xbz action", { action, tenantId: caller.tenantId });
    return await handleAction(action, body, caller, admin, logger, requestId, cors);
  } catch (err) {
    if (ehErroDeContrato(err)) {
      logger.warn("xbz-proxy recusou payload fora do contrato", {
        code: err.code,
        fields: err.fields.map((f) => f.field),
      });
      return respostaDeContrato(err, requestId, cors);
    }
    const status = err instanceof XbzError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    if (status >= 500) logger.error("xbz-proxy falhou", { message });
    else logger.warn("xbz-proxy rejeitou requisição", { status, message });
    return json({ error: message, requestId }, cors, status);
  }
});
