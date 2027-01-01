// @ts-ignore - Deno remote import
import { z } from "https://esm.sh/zod@3.22.4";
import type { ContratoVersionado } from "./contrato_versao.ts";
import { validarActionUrl } from "./actionUrl.ts";

// Contract definitions for core Edge Functions
export const NegotiationContract = z.object({
  cotacoes: z.array(z.any()).min(1, "É necessário pelo menos uma cotação para análise"),
  solicitacao: z.object({
    id: z.string().uuid(),
    titulo: z.string(),
    valor_estimado: z.number().optional().nullable(),
    quantidade: z.number().optional().nullable(),
  }),
  historico_precos: z.array(z.any()).optional().nullable(),
});

// Helper: normaliza string enum case-insensitive
const ciEnum = <T extends [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v: unknown) => (typeof v === "string" ? v.toLowerCase().trim() : v),
    z.enum(values)
  );


export const WorkflowContract = z.discriminatedUnion("action", [
  z.object({
    action: z.literal('start_workflow'),
    template_id: z.string().uuid(),
    entity_type: ciEnum(['pedido', 'solicitacao', 'pagamento', 'fornecedor', 'cotacao', 'ordem_compra']),
    entity_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal('approve_step'),
    instance_id: z.string().uuid(),
    node_id: z.string().uuid(),
    // QA-022: approver_id from body is ignored; server uses user.id from JWT.
    approver_id: z.string().uuid().optional(),
    comment: z.string().max(1000).optional()
  }),
  z.object({
    action: z.literal('submit_decision'),
    instance_id: z.string().uuid(),
    node_id: z.string().uuid(),
    decision: ciEnum(['approve', 'reject']),
    // QA-022: approver_id from body is ignored; server uses user.id from JWT.
    approver_id: z.string().uuid().optional(),
    comment: z.string().max(1000).optional()
  })
]);


export const ERPSyncContract = z.object({
  action: ciEnum(['push', 'pull', 'sync_po', 'sync_supplier', 'sync_invoice']),
  connectionId: z.string().uuid(),
  entity: z.string(),
  po_number: z.string().optional(),
  external_id: z.string().optional(),
  source: z.string().optional()
});

export const FiscalContract = z.object({
  action: ciEnum(["send", "cancel", "query", "manifest"]),
  // NFe/NFSe/CTe/MDFe são siglas com case fixo — mantemos preprocess p/ uppercase
  type: z.preprocess(
    (v: unknown) => (typeof v === "string" ? v.toUpperCase().trim() : v),
    z.enum(["NFE", "NFSE", "CTE", "MDFE"]).transform((v: string) => {
      const map: Record<string, string> = { NFE: "NFe", NFSE: "NFSe", CTE: "CTe", MDFE: "MDFe" };
      return map[v] as "NFe" | "NFSe" | "CTe" | "MDFe";
    })
  ),
  document_id: z.string().uuid().optional(),
  payload: z.record(z.any()).optional(),
});

export const TelemetryContract = z.object({
  // Aceita variações (ERROR/WARNING/etc.) e normaliza para o enum log_level
  level: z.preprocess((v: unknown) => {
    const s = String(v ?? "info").toLowerCase().trim();
    if (s === "warning") return "warn";
    return ["info", "warn", "error", "debug"].includes(s) ? s : "info";
  }, z.enum(["info", "warn", "error", "debug"])),
  message: z.string(),
  context: z.record(z.any()).optional(),
  requestId: z.string().optional(),
  tenantId: z.string().uuid().optional(),
  url: z.string().optional(),
  userAgent: z.string().optional(),
});

export const DemandPredictionContract = z.object({
  historicalData: z.array(z.any()),
  category: z.string().optional(),
  timeframe: z.string().optional()
});

export const SupplierSuggestionContract = z.object({
  productDescription: z.string().min(3),
  category: z.string().optional(),
  quantity: z.number().optional().nullable(),
  budget: z.number().optional().nullable(),
  purchaseHistory: z.array(z.any()).optional().nullable(),
  suppliers: z.array(z.any()).optional().nullable()
});

/**
 * `spot-proxy` (portal SPOT: carrinho, pedidos, financeiro, checkout, login).
 *
 * O contrato que estava registrado aqui NAO era o desta funcao: declarava as
 * acoes `create_session`, `sync_pedidos` e `verify_callback`, nenhuma das quais
 * existe em `VALID_ACTIONS` (spot-proxy/index.ts:20-28), e nenhuma das 8 acoes
 * reais aparecia. Como nada chamava `ContractValidator` para esta funcao, a
 * divergencia nunca apareceu -- o registro mentia sobre a funcao.
 *
 * Os tetos de texto aqui sao folgados de proposito: quem corta no tamanho util
 * e o `readRequiredString`/`readOptionalString` do index (slice, nao recusa), e
 * apertar o teto aqui mudaria o que a funcao aceita hoje. O contrato responde
 * por ACAO, PRESENCA e TIPO; o resto segue como estava.
 *
 * Campos conferidos um a um contra `src/hooks/useSpotIntegration.ts:85-142`,
 * unico chamador da funcao.
 */
const textoSpot = z.string().max(2000);

export const SpotProxyContract = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("addToCart"),
    productId: textoSpot,
    // O index exige inteiro >= 1; aqui so se cobra que seja numero, para a
    // recusa de TIPO sair 422 e a de REGRA seguir no 400 que ja existia.
    quantity: z.number(),
    opcional0: textoSpot.optional().nullable(),
    opcional1: textoSpot.optional().nullable(),
  }),
  z.object({ action: z.literal("getCart") }),
  z.object({ action: z.literal("removeFromCart"), groupId: textoSpot }),
  z.object({
    action: z.literal("updateCartQty"),
    groupId: textoSpot,
    quantity: z.number(),
  }),
  z.object({
    action: z.literal("orders"),
    // O front manda `{ year: undefined, page: undefined }`, que o JSON some;
    // string vazia tambem chega e o index trata como ausente.
    year: textoSpot.optional().nullable(),
    page: textoSpot.optional().nullable(),
  }),
  z.object({ action: z.literal("financial") }),
  z.object({ action: z.literal("checkout"), addressId: textoSpot.optional().nullable() }),
  z.object({ action: z.literal("login") }),
]);

/**
 * Etapa 021: `send-push-notification` aceitava `title`, `message`, `type`,
 * `priority`, `action_url` e `action_label` sem nenhuma validacao (index.ts
 * fazia `await req.json()` e usava direto), e gravava `notifications` com esses
 * valores. JSON invalido virava 500 em vez de 400, e `priority` fora do enum
 * entrava na tabela.
 *
 * Limites vindos do uso real (medido em producao em 2026-12-01): titulo mais
 * longo tem 62 caracteres, mensagem mais longa 180, `action_url` mais longo 48.
 * Os tetos aqui sao folgados em relacao a isso.
 *
 * `.strict()` e seguro: o unico chamador da edge e `_shared/notifications.ts:179`,
 * que envia exatamente estes 9 campos. Campo a mais passa a ser erro explicito.
 */
export const PushNotificationContract = z.object({
  title: z.string().trim().min(1, "title obrigatorio").max(200),
  message: z.string().trim().min(1, "message obrigatorio").max(2000),
  type: z.string().trim().min(1, "type obrigatorio").max(64),
  // Antes qualquer string entrava em `notifications.priority`.
  priority: ciEnum(["low", "medium", "high", "critical"]).default("medium"),
  data: z.record(z.unknown()).optional(),
  // Mesma regra do gate de gravacao (`_shared/actionUrl.ts`): so caminho do app.
  action_url: z
    .string()
    .max(512)
    .optional()
    .nullable()
    // `v: unknown` explicito: `z` vem de esm.sh sob @ts-ignore, entao para o tsc
    // o schema e `any` e o parametro cairia em TS7006 (implicit any) no CI.
    .refine((v: unknown) => validarActionUrl(v).ok, {
      message: "action_url deve ser caminho do app comecando com / (sem //, % ou host externo)",
    }),
  action_label: z.string().trim().max(60).optional(),
  // Teto de destinatarios: evita um unico POST virar broadcast caro.
  user_ids: z.array(z.string().uuid("user_ids deve conter uuid")).max(500).optional(),
  skip_in_app: z.boolean().optional(),
}).strict();

/**
 * `migrate-storage-paths` move arquivos de producao entre prefixos dos buckets
 * `documentos` e `comprovantes`. Ate aqui o corpo entrava por
 * `await req.json().catch(() => ({}))` (index.ts:115) e `dryRun` saia de
 * `Boolean(body?.dryRun)` (index.ts:116): corpo malformado virava `{}`,
 * `dryRun` virava `false` e a MIGRACAO REAL rodava — quem quis simular e errou
 * uma virgula no JSON moveu arquivo de verdade, sem volta.
 *
 * `.strict()` e a parte que importa: `{ "dryrun": true }` (minusculo) ou
 * `{ "dry_run": true }` deixam de ser aceitos em silencio como "rode pra valer"
 * e passam a reprovar com 422 dizendo qual chave sobrou.
 */
export const MigrateStoragePathsContract = z.object({
  // Sem default: `undefined` e `false` tem o mesmo efeito (roda pra valer), e e
  // o que o chamador atual manda quando quer migrar.
  dryRun: z.boolean().optional(),
}).strict();

/**
 * `spot-api` cria pedido de verdade na SPOT. Ate aqui o corpo entrava por
 * `await req.json().catch(() => null)` (index.ts:623) e a unica checagem era
 * `Array.isArray(input.order) && input.order.length > 0 && input.destination`
 * (index.ts:644): corpo nao-JSON virava `null` e saia como "Acao invalida: ",
 * e `order`/`destination` iam inteiros no POST /OrderV1 (index.ts:499-502) e
 * eram gravados crus em `spot_pedidos.itens` (index.ts:522).
 *
 * Por que os itens continuam `z.record(z.unknown())`: o formato de item do
 * OrderV1 e contrato da SPOT, nao deste repo, e nao esta documentado aqui
 * (`docs/agentes/estado-spot-sync.md` cobre a resposta, nao o corpo). Inventar
 * campo obrigatorio aqui reprovaria pedido valido. O que da para afirmar, e o
 * que este contrato trava, e a FORMA do envelope: `order` e lista nao vazia de
 * objetos nao vazios, `destination` e objeto nao vazio, e ha teto de itens.
 *
 * `payload` nao e `.strict()` de proposito: `createOrder` ja monta o corpo da
 * SPOT so com os campos conhecidos (index.ts:490-497), entao chave extra ja era
 * descartada — reprova-la agora quebraria chamador que manda campo a mais.
 */
const SpotItem = z.record(z.unknown()).refine(
  (o: Record<string, unknown>) => Object.keys(o).length > 0,
  { message: "item do pedido nao pode ser objeto vazio" },
);

export const SpotApiContract = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createOrder"),
    payload: z.object({
      // Teto de 500: o mesmo teto que `punchout-receive` ja aplica ao carrinho
      // cXML (punchout-receive/index.ts:69). Pedido maior que isso e engano.
      order: z.array(SpotItem).min(1, "order precisa de ao menos um item").max(500),
      destination: z.record(z.unknown()).refine(
        (o: Record<string, unknown>) => Object.keys(o).length > 0,
        { message: "destination nao pode ser objeto vazio" },
      ),
      courier: z.string().trim().min(1).max(64).optional(),
      shippingDate: z.string().trim().max(32).optional(),
      // Texto, nao booleano: e o que `CreateOrderInput.noShipping` declara
      // (spot-api/index.ts:479) e o que vai para a SPOT em `index.ts:496`.
      // Nenhum arquivo de `src/` chama `createOrder` (so o cron chama a edge, e
      // `CRON_ACTIONS` nao inclui essa acao), entao nao ha tela afetada.
      noShipping: z.enum(["true", "false"]).optional(),
      test: z.boolean().optional(),
    }),
  }),
  z.object({ action: z.literal("getOrders") }),
  z.object({ action: z.literal("status") }),
]);

/**
 * `punchout-setup` lia o corpo com `JSON.parse(bodyText || "{}")` FORA de
 * qualquer try (index.ts:50-51): corpo nao-JSON (ex.: `[1,2`) lancava ali e o
 * `std/http` respondia 500 text/plain SEM os headers de CORS, entao o front
 * recebia erro de CORS no lugar do erro real.
 *
 * `.strict()` e seguro: o unico chamador e `src/pages/admin/PunchOutCatalogs.tsx:154`,
 * que manda exatamente estes dois campos.
 *
 * `return_url` continua passando por `isAllowedReturnUrl` depois daqui — o
 * contrato so garante que chegou texto; quem decide o host e a allowlist, porque
 * essa URL vira o `Location` do 303 do punchout-receive.
 */
export const PunchoutSetupContract = z.object({
  catalog_id: z.string().trim().min(1, "catalog_id obrigatorio").max(128),
  return_url: z.string().trim().min(1, "return_url obrigatorio").max(2048),
}).strict();

/**
 * `ai-supplier-risk` desestruturava `await req.json()` cru (index.ts:53): corpo
 * nao-JSON virava SyntaxError, caia no catch generico (index.ts:166-173) e saia
 * como 500 com o texto do SyntaxError — indistinguivel de queda do DeepSeek no
 * painel de risco.
 *
 * `supplier` segue aberto por dentro (so `id` e exigido): o objeto inteiro vai
 * para o prompt do modelo, e a tela manda nome, cnpj, tipo, nota e segmento
 * (`src/components/compras/SupplierRiskAnalysis.tsx:125-132`) — fixar essa lista
 * aqui amarraria o contrato a uma tela.
 *
 * Teto de 200 em `purchaseHistory`: a tela busca no maximo 10 pedidos
 * (`SupplierRiskAnalysis.tsx:117`, `.limit(10)`), entao 200 e folga de 20x e
 * ainda impede que um POST solto empurre historico sem fim para dentro do prompt.
 */
export const SupplierRiskContract = z.object({
  supplier: z.object({ id: z.string().min(1, "supplier.id obrigatorio") }).passthrough(),
  purchaseHistory: z.array(z.record(z.unknown())).max(200).optional().nullable(),
  marketData: z.record(z.unknown()).optional().nullable(),
}).strict();

/**
 * `xbz-proxy` le o corpo com `JSON.parse` em try (index.ts:418-423) e so confere
 * a acao contra `VALID_ACTIONS` (index.ts:425-428). Os campos de cada acao sao
 * conferidos a mao dentro de `handleAction`, cada um com um `XbzError(400, "...")`
 * de texto livre: o chamador recebe uma frase, nunca a lista de campos, e os
 * `num(body.x, fallback)` transformam valor invalido em default silencioso
 * (index.ts:256-266) em vez de recusar.
 *
 * O contrato aqui age como PORTEIRO: valida a forma e deixa o `body` original
 * seguir para `handleAction`. Nao usa `.strict()` nem substitui o objeto porque
 * `montarPortador(body)` e os filtros de pedidos leem chaves direto do corpo, e
 * descartar chave desconhecida mudaria comportamento sem ninguem pedir.
 *
 * O unico chamador e `src/hooks/useXbzIntegration.ts:163`, que monta
 * `{ action, ...params }`. Por isso `pedidos.numeroPedido` aceita string vazia:
 * a tela manda `filters.numeroPedido ?? ''` (useXbzIntegration.ts:508).
 */
const InteiroNaoNegativo = z.union([z.number(), z.string()]).optional();

/**
 * v2 = o contrato sem `pessoaToken`.
 *
 * Nao e versao inventada: o proprio codigo registra que a XBZ substituiu o token
 * de retirada pelo portador em 23/11/2026 (xbz-proxy/index.ts:241-243). v1
 * continua aceitando a acao legada para nao quebrar quem ainda chama; v2 e a
 * forma final. `padrao` segue v1 (e o que o front manda hoje, sem header de
 * versao) e `atual` e v2 -- quem manda `X-Contract-Version: v2` ja e recusado se
 * pedir `pessoaToken`.
 */
export const XbzProxyContractV2 = z.discriminatedUnion("action", [
  // Acoes sem corpo proprio: so a acao. Escritas uma a uma porque
  // `z.discriminatedUnion` exige tupla de literais, nao array mapeado.
  z.object({ action: z.literal("login") }),
  z.object({ action: z.literal("dashboard") }),
  z.object({ action: z.literal("vendedor") }),
  z.object({ action: z.literal("creditoLimite") }),
  z.object({ action: z.literal("empresasGrupo") }),
  z.object({ action: z.literal("carrinhoResumo") }),
  z.object({ action: z.literal("carrinhoListar") }),
  z.object({ action: z.literal("entregaTipos") }),
  z.object({ action: z.literal("pagamentoTipos") }),
  z.object({ action: z.literal("credentialsStatus") }),
  z.object({ action: z.literal("portadorCarregar") }),
  z.object({ action: z.literal("portadorRevogar") }),
  z.object({ action: z.literal("testConnection") }),

  z.object({
    action: z.literal("saveCredentials"),
    // Faixas identicas as de index.ts:149-151, para a recusa sair 422 com o campo
    // em vez de uma frase. O valor nunca entra na resposta nem no log.
    portalUser: z.string().trim().min(3).max(100),
    portalPassword: z.string().min(3).max(200),
    cnpj: z.string().max(30).optional().nullable(),
    label: z.string().max(120).optional().nullable(),
  }),

  z.object({
    action: z.literal("pedidos"),
    periodo: InteiroNaoNegativo,
    statusFinanceiro: InteiroNaoNegativo,
    statusLogistico: InteiroNaoNegativo,
    pessoaEmissao: InteiroNaoNegativo,
    tipoListagem: InteiroNaoNegativo,
    mostraEntregues: InteiroNaoNegativo,
    numeroPedido: z.string().max(30).optional(),
  }),

  z.object({
    action: z.literal("pedidoDetalhe"),
    numeroPedido: z.string().trim().min(1, "numeroPedido obrigatorio").max(30),
  }),

  z.object({
    action: z.literal("itemLancar"),
    produtoId: z.number().int().positive("produtoId obrigatorio"),
    quantidade: z.number().int().min(1, "quantidade deve ser maior ou igual a 1"),
  }),

  z.object({
    action: z.literal("itemAlterar"),
    item: z.record(z.unknown()).refine(
      (o: Record<string, unknown>) => Object.keys(o).length > 0,
      { message: "item obrigatorio" },
    ),
  }),
  z.object({
    action: z.literal("itemAlterarQuantidade"),
    item: z.record(z.unknown()).refine(
      (o: Record<string, unknown>) => Object.keys(o).length > 0,
      { message: "item obrigatorio" },
    ),
  }),

  z.object({
    action: z.literal("itemRemover"),
    itemId: z.number().int().positive("itemId obrigatorio"),
  }),

  z.object({
    action: z.literal("cancelarPedido"),
    numeroPedido: z.string().trim().min(1, "numeroPedido obrigatorio").max(30),
  }),

  z.object({
    action: z.literal("portadorAutorizar"),
    // `montarPortador` (_shared/xbz_portador.ts:47-62) segue dona das regras de
    // CPF e placa; aqui so se exige que os campos existam com o tipo certo. CPF e
    // placa aceitam numero porque `somenteDigitos`/`normalizarPlaca` ja coagiam.
    nome: z.string().trim().min(3, "nome do motorista obrigatorio").max(120),
    cpf: z.union([z.string(), z.number()]),
    placa: z.union([z.string(), z.number()]),
    rg: z.string().max(30).optional().nullable(),
    detalhes: z.string().max(500).optional().nullable(),
  }),

  z.object({
    action: z.literal("gerarPedidos"),
    // Pedido real na XBZ, sem idempotency key do lado deles: a confirmacao explicita
    // e parte do contrato, nao um detalhe do handler. `solicitacaoId` identifica a
    // compra aprovada que autoriza o pedido -- sem ela nao ha como conferir a alcada.
    confirm: z.literal(true),
    solicitacaoId: z.string().trim().min(1, "solicitacaoId obrigatorio").max(80),
  }),
]);

/** v1 = v2 + a acao legada `pessoaToken`. */
export const XbzProxyContract = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pessoaToken") }),
  ...XbzProxyContractV2.options,
]);

export const XbzProxyContratoVersionado: ContratoVersionado = {
  nome: "xbz-proxy",
  versoes: {
    v1: {
      versao: "v1",
      schema: XbzProxyContract,
      // Sem `sunset`: a data de corte e decisao do dono, nao minha.
      descontinuada: { desde: "2026-11-23", sucessora: "v2" },
    },
    v2: { versao: "v2", schema: XbzProxyContractV2 },
  },
  padrao: "v1",
  atual: "v2",
};

/**
 * `receive-os-sync` e webhook assinado (HMAC sobre o corpo cru) do Promo Design e
 * do Promo Champions. Ele ja devolvia 422 com `field` singular quando faltava
 * `payload.os_id` (index.ts:195-198), mas nunca validava a forma: qualquer outro
 * campo entrava direto no mapeamento e so quebrava la dentro.
 *
 * `payload` fica `.passthrough()` de proposito -- quem manda e outro sistema, que
 * pode acrescentar campo sem avisar; recusar campo novo derrubaria o webhook.
 * O envelope tambem nao e `.strict()` pelo mesmo motivo.
 */
export const ReceiveOsSyncContract = z.object({
  event: z.string().max(120).optional().nullable(),
  correlation_key: z.string().max(200).optional().nullable(),
  payload: z.object({
    os_id: z.string().trim().min(1, "payload.os_id ausente").max(200),
  }).passthrough(),
});

/**
 * `punchout-encrypt` e `erp-credential-encrypt`: cifram um segredo do tenant.
 *
 * Antes: `JSON.parse(await req.text())` DENTRO do try, entao corpo que nao era
 * JSON caia no catch e saia **500** com o texto do SyntaxError -- indistinguivel
 * de falha da chave de cifragem. `secret` ausente ou de outro tipo virava string
 * vazia em `typeof body?.secret === "string" ? ... : ""` e so depois era
 * recusado por uma frase.
 *
 * O teto de tamanho fica FORA do contrato de proposito: o index mede DEPOIS do
 * `stripHtml`, e medir o valor bruto aqui recusaria segredo que hoje passa.
 * Nenhuma mensagem de recusa ecoa o valor -- e um segredo.
 */
export const SecretParaCifrarContract = z.object({
  secret: z.string().min(1, "secret ausente"),
}).passthrough();

/**
 * `admin-usuarios`: lista usuarios do grupo do admin ou liga/desliga uma conta.
 *
 * `interpretarCorpo` (admin-usuarios/acoes.ts:33) ja aplicava estas regras, mas
 * devolvia 400 com UMA frase e sem dizer qual campo estava errado. O contrato
 * entra como porteiro antes dela e devolve 422 com a lista de campos; a funcao
 * segue no lugar, com a mesma regra, como segunda barreira.
 */
export const AdminUsuariosContract = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("status") }),
  z.object({
    acao: z.literal("definir_ativo"),
    user_id: z.string().uuid("user_id precisa ser um uuid"),
    ativo: z.boolean(),
  }),
]);

/**
 * `portal-fornecedor-convite`: `criar`/`revogar` sao do comprador; `aceitar` e' anonimo e define a
 * senha, entao o tamanho e' limitado nos dois sentidos (72 bytes e' o teto do bcrypt).
 */
export const PortalFornecedorConviteContract = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("criar"), invitation_id: z.string().uuid("invitation_id precisa ser um uuid") }),
  z.object({
    acao: z.literal("aceitar"),
    token: z.string().min(32, "token invalido").max(128, "token invalido"),
    senha: z.string().min(8, "a senha precisa de pelo menos 8 caracteres").max(72, "a senha passa de 72 caracteres"),
  }),
  z.object({ acao: z.literal("revogar"), vinculo_id: z.string().uuid("vinculo_id precisa ser um uuid") }),
]);

/**
 * `escalate-solicitacao`: cobra andamento de uma solicitacao parada.
 *
 * Dois defeitos de payload:
 *  - `payload.target === "comprador" ? "comprador" : "gerencia"` (index.ts:86)
 *    mandava para a GERENCIA qualquer valor que nao fosse exatamente
 *    "comprador" -- um typo, um null ou "COMPRADOR" escalavam para o nivel
 *    errado, em silencio;
 *  - `solicitacao_id` so era conferido por `!solicitacaoId` (index.ts:87), entao
 *    numero, objeto ou array passavam e iam crus para o `.eq()`.
 */
export const EscalateSolicitacaoContract = z.object({
  solicitacao_id: z.string().uuid("solicitacao_id precisa ser um uuid"),
  target: z.enum(["comprador", "gerencia"]).optional(),
}).passthrough();

/**
 * `cotacao-followup-request`: cobra resposta de uma cotacao.
 *
 * `(payload.cotacao_id ?? "").trim()` (index.ts:75) quebrava com TypeError
 * quando `cotacao_id` vinha como numero -- `.trim` nao existe em number -- e a
 * funcao saia 500 em vez de recusar o payload.
 */
export const CotacaoFollowupContract = z.object({
  cotacao_id: z.string().trim().uuid("cotacao_id precisa ser um uuid"),
}).passthrough();

/**
 * `run-audit`: relatorio de RLS (leitura) ou varredura SECURITY DEFINER (escreve).
 *
 * Corpo ausente ou que nao e JSON continua caindo no relatorio de leitura, que e
 * o que o painel de RLS consome com `invoke` sem corpo (index.ts:29-33) -- isso
 * NAO mudou. O que mudou: `scan` com um valor desconhecido era ignorado em
 * silencio e o chamador recebia o relatorio de RLS como se a varredura tivesse
 * rodado. Agora isso e 422.
 */
export const RunAuditContract = z.object({
  scan: z.literal("security_definer").optional(),
}).passthrough();

/**
 * `security-event`: grava login/logout em `security_events`.
 *
 * `validarEvento` (security-event/eventos.ts:37) ja aplicava estas regras e
 * segue no lugar; o contrato so troca o 400 de uma frase pelo 422 com campos.
 */
export const SecurityEventContract = z.object({
  event_type: z.enum(["login", "logout"]),
  origem: z.string().regex(/^[a-z0-9-]{1,64}$/, "origem deve casar [a-z0-9-]{1,64}")
    .optional().nullable(),
}).passthrough();

/**
 * `generate-contract-pdf`: monta o HTML do contrato.
 *
 * `contract_id` ausente virava `throw new Error("contract_id é obrigatório")`,
 * que o catch final transformava em **500** (index.ts:65-72 e o catch do fim) --
 * campo obrigatorio ausente respondia como falha do servidor.
 */
export const GenerateContractPdfContract = z.object({
  contract_id: z.string().uuid("contract_id precisa ser um uuid"),
}).passthrough();

/**
 * `process-invoice-idp`: le a nota fiscal do storage e extrai os campos.
 *
 * `const { filePath } = await req.json()` sem nenhuma defesa: corpo que nao era
 * JSON derrubava a funcao antes de qualquer checagem. O caminho em si segue
 * sendo validado por `validarFilePathNota` (allowlist `uploads/<user.id>/...`,
 * incluindo o ponto codificado em percent) -- isso NAO mudou e nao foi
 * duplicado aqui.
 */
export const ProcessInvoiceIdpContract = z.object({
  filePath: z.string().min(1, "filePath ausente").max(1024),
}).passthrough();

/**
 * `external-db-bridge`: leitura do catalogo do PIM (Promo Gifts V4).
 *
 * `assertBridgeRequest` (_shared/external-bridge-allowlist.ts:68) ja cobre a
 * allowlist de operacao, tabela, rpc, countMode e colunas, e SEGUE no lugar --
 * nada disso foi duplicado aqui. O contrato responde so pela FORMA do corpo, que
 * ninguem conferia: `filters`/`params` como array ou texto, `offset` negativo e
 * corpo nao-JSON chegavam ao construtor de query.
 *
 * Todo campo e opcional porque o index aplica defaults no destructuring
 * (operation "select", selectColumns "*", limit 100, offset 0, countMode "none").
 */
export const ExternalDbBridgeContract = z.object({
  operation: z.string().max(40).optional(),
  table: z.string().max(120).optional(),
  rpcName: z.string().max(120).optional(),
  selectColumns: z.string().max(2000).optional(),
  // O index faz `Number(rawLimit) || 100` e depois trava no MAX_SELECT_LIMIT:
  // texto numerico continua valendo, como antes.
  limit: z.union([z.number(), z.string()]).optional(),
  offset: z.number().int().min(0, "offset nao pode ser negativo").optional(),
  countMode: z.string().max(40).optional(),
  filters: z.record(z.unknown()).optional(),
  params: z.record(z.unknown()).optional(),
  data: z.unknown().optional(),
}).passthrough();

/**
 * `sincronizar-cadastros-singu` e `sincronizar-produtos-gifts`.
 *
 * `corpo.dry_run === true` (singu/index.ts:487, gifts/index.ts:362): QUALQUER
 * outro valor -- `"true"`, `1`, `"sim"` -- virava execucao REAL da
 * sincronizacao. Quem chamasse pedindo simulacao com uma string gravava de
 * verdade, sem aviso. Mesmo defeito que o `dryRun` do `migrate-storage-paths`.
 *
 * `organization_id`/`tenant_id` com outro tipo viravam string vazia e caiam num
 * 400 generico, em vez de dizer qual campo estava errado.
 */
export const SincronizarGiftsContract = z.object({
  organization_id: z.string().uuid("organization_id precisa ser um uuid"),
  dry_run: z.boolean().optional(),
}).passthrough();

export const SincronizarSinguContract = z.object({
  organization_id: z.string().uuid("organization_id precisa ser um uuid"),
  tenant_id: z.string().uuid("tenant_id precisa ser um uuid"),
  dry_run: z.boolean().optional(),
}).passthrough();

/**
 * `webauthn-register` e `webauthn-authenticate` (passkey).
 *
 * Em `action: "finish"` o index destruturava `credential` sem conferir
 * (authenticate/index.ts:154), entao `credential` ausente virava TypeError e a
 * resposta trazia "Cannot destructure property ..." -- mensagem interna no 400.
 * `action` e `email` ja eram conferidos por frase; agora saem no 422 com campo.
 *
 * A credencial em si (attestation/assertion) e verificada depois, com a regra
 * criptografica que ja existe -- o contrato so cobra que ela esteja la e tenha
 * `id` e `response`.
 */
const CredencialWebauthn = z.object({
  id: z.string().min(1),
  response: z.record(z.unknown()),
}).passthrough();

const emailWebauthn = z.string().max(254).refine((v: string) => v.includes("@"), "Email invalido");

export const WebauthnAuthenticateContract = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), email: emailWebauthn }).passthrough(),
  z.object({
    action: z.literal("finish"),
    email: emailWebauthn,
    credential: CredencialWebauthn,
  }).passthrough(),
]);

export const WebauthnRegisterContract = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    email: emailWebauthn,
    userId: z.string().uuid().optional().nullable(),
    credentialName: z.string().max(120).optional().nullable(),
  }).passthrough(),
  z.object({
    action: z.literal("finish"),
    email: emailWebauthn,
    userId: z.string().uuid().optional().nullable(),
    credentialName: z.string().max(120).optional().nullable(),
    credential: CredencialWebauthn,
  }).passthrough(),
]);

export class ContractValidator {
  static validate(schema: z.ZodSchema, payload: any) {
    const result = schema.safeParse(payload);
    if (!result.success) {
      return {
        isValid: false,
        errors: result.error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`)
      };
    }
    return { isValid: true, data: result.data };
  }
}

/**
 * Registry of contracts per function name for automated testing/validation.
 */
export const FunctionContracts: Record<string, z.ZodSchema> = {
  "ai-negotiation": NegotiationContract,
  "workflow-engine": WorkflowContract,
  "erp-sync": ERPSyncContract,
  "fiscal-orchestrator": FiscalContract,
  "telemetry": TelemetryContract,
  "ai-demand-prediction": DemandPredictionContract,
  "ai-supplier-suggestion": SupplierSuggestionContract,
  "spot-proxy": SpotProxyContract,
  "send-push-notification": PushNotificationContract,
  "migrate-storage-paths": MigrateStoragePathsContract,
  "spot-api": SpotApiContract,
  "punchout-encrypt": SecretParaCifrarContract,
  "admin-usuarios": AdminUsuariosContract,
  "process-invoice-idp": ProcessInvoiceIdpContract,
  "external-db-bridge": ExternalDbBridgeContract,
  "sincronizar-produtos-gifts": SincronizarGiftsContract,
  "sincronizar-cadastros-singu": SincronizarSinguContract,
  "webauthn-authenticate": WebauthnAuthenticateContract,
  "webauthn-register": WebauthnRegisterContract,
  "escalate-solicitacao": EscalateSolicitacaoContract,
  "cotacao-followup-request": CotacaoFollowupContract,
  "run-audit": RunAuditContract,
  "security-event": SecurityEventContract,
  "generate-contract-pdf": GenerateContractPdfContract,
  "erp-credential-encrypt": SecretParaCifrarContract,
  "punchout-setup": PunchoutSetupContract,
  "ai-supplier-risk": SupplierRiskContract,
  "xbz-proxy": XbzProxyContract,
  "receive-os-sync": ReceiveOsSyncContract,
  "portal-fornecedor-convite": PortalFornecedorConviteContract
};


/**
 * Mapping of functions to accessed tables for audit.
 * Used for automated permission validation.
 */
export const FunctionTableAudit: Record<string, string[]> = {
  "workflow-engine": ["workflow_instances", "workflow_nodes", "workflow_logs", "workflow_edges", "workflow_approvals"],
  "check-sla-alerts": ["notifications", "pedidos", "solicitacoes", "pagamentos", "user_roles"],
  "check-cotacao-followup": ["notifications", "cotacoes", "profiles"],
  "check-expiry-alerts": ["notifications", "cotacoes", "pagamentos", "user_roles"],
  "check-approval-escalations": ["approval_steps", "approval_workflows", "approval_history", "notifications"],
  "send-push-notification": ["push_subscriptions", "notifications"],
  "spot-proxy": ["spot_sessions", "spot_pedidos", "user_roles"],
  "weekly-report": ["solicitacoes", "pedidos", "pagamentos", "cotacoes", "notifications", "user_roles"],
  "weekly-summary-report": ["solicitacoes", "pedidos", "cotacoes", "user_roles", "notifications"],
  "ai-negotiation": ["solicitacoes", "cotacoes"],
  "erp-sync": ["erp_connections", "erp_sync_log"],
  "fiscal-orchestrator": ["user_tenants", "user_roles", "fiscal_documents", "fiscal_events"],
  "generate-contract-pdf": ["contracts", "contract_items", "contract_penalties"],
  "guided-buying-ai": ["produtos", "fornecedores"],
  "process-invoice-idp": ["fiscal-documents"],
  "punchout-receive": ["punchout_sessions", "solicitacoes"],
  "punchout-setup": ["punchout_catalogs", "punchout_sessions"],
  "dependency-health": ["dependency_health", "dependency_health_history", "audit_logs"],
  "ai-demand-prediction": ["telemetry_logs"],
  "ai-supplier-risk": ["telemetry_logs"],
  "ai-supplier-suggestion": ["telemetry_logs"]
};

