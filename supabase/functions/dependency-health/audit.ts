import { getTenantId } from "../_shared/security.ts";

type AuditInsertResult = PromiseLike<{ error: { message: string } | null }>;

/** Subconjunto do cliente admin usado para gravar a trilha de auditoria. */
export type AuditAdminClient = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => AuditInsertResult;
  };
};

export interface AuditSnapshotInput {
  userId: string;
  userEmail: string | null;
  userName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  generatedAt: string;
  driftCount: number;
  barrelImports: number;
  packages: {
    name: string;
    spec: string;
    locked: string;
    driftDetected: boolean;
  }[];
  githubRepoRawBase: string;
  treeShakingNote: string | null;
  treeShakingRisk: string | null;
}

export function buildSnapshotAuditRow(
  tenantId: string,
  i: AuditSnapshotInput,
): Record<string, unknown> {
  return {
    // audit_logs.tenant_id e NOT NULL sem default e o gatilho
    // fill_tenant_id_from_profile nao preenche sem auth.uid() (service role).
    tenant_id: tenantId,
    action_type: "update",
    entity_type: "configuracao",
    entity_id: "dependency_health",
    entity_description: "Dependency health snapshot recomputed",
    user_id: i.userId,
    user_email: i.userEmail,
    user_name: i.userName,
    ip_address: i.ipAddress,
    user_agent: i.userAgent,
    new_values: {
      generatedAt: i.generatedAt,
      updated_at: i.generatedAt,
      drift_count: i.driftCount,
      barrel_imports: i.barrelImports,
      packages: i.packages,
    },
    metadata: {
      source: "edge:dependency-health POST",
      github_repo_raw_base: i.githubRepoRawBase,
      tree_shaking_source: i.treeShakingNote,
      tree_shaking_risk: i.treeShakingRisk,
    },
  };
}

/**
 * Grava a trilha "Dependency health snapshot recomputed". Devolve a mensagem de
 * erro (tenant nao resolvido ou insert recusado) ou `null` quando gravou.
 */
export async function recordSnapshotAudit(
  admin: AuditAdminClient,
  user: { id: string },
  input: AuditSnapshotInput,
): Promise<string | null> {
  let tenantId: string;
  try {
    tenantId = await getTenantId(
      admin as unknown as Parameters<typeof getTenantId>[0],
      user as Parameters<typeof getTenantId>[1],
    );
  } catch (e) {
    return `tenant not resolved: ${e instanceof Error ? e.message : String(e)}`;
  }
  const { error } = await admin.from("audit_logs").insert(
    buildSnapshotAuditRow(tenantId, input),
  );
  return error ? error.message : null;
}
