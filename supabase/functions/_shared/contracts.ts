// @ts-ignore - Deno remote import
import { z } from "https://esm.sh/zod@3.22.4";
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

export const SpotProxyContract = z.object({
  action: ciEnum(["create_session", "sync_pedidos", "verify_callback"]),
  session_id: z.string().uuid().optional(),
  payload: z.any().optional()
});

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
  "migrate-storage-paths": MigrateStoragePathsContract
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
  "fiscal-orchestrator": ["user_tenants", "fiscal_events"],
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

