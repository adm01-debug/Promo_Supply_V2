// Testes unitarios (sem rede) da trilha de auditoria do dependency-health.
// Run: deno test --allow-net --allow-env --allow-read supabase/functions/dependency-health/audit.test.ts
import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type AuditSnapshotInput, recordSnapshotAudit } from "./audit.ts";

const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";
const USER = { id: "99999999-9999-9999-9999-999999999999" };

const input: AuditSnapshotInput = {
  userId: USER.id,
  userEmail: "admin@example.com",
  userName: "Admin",
  ipAddress: "1.2.3.4",
  userAgent: "test",
  generatedAt: "2026-12-07T00:00:00.000Z",
  driftCount: 1,
  barrelImports: 2,
  packages: [{
    name: "date-fns",
    spec: "^4",
    locked: "4.1.0",
    driftDetected: false,
  }],
  githubRepoRawBase: "https://raw.example/repo/main",
  treeShakingNote: null,
  treeShakingRisk: "low",
};

type Membership = { tenant_id: string; is_default?: boolean };

function fakeAdmin(
  memberships: Membership[],
  insertError: { message: string } | null = null,
) {
  const inserted: { table: string; row: Record<string, unknown> }[] = [];
  const client = {
    from: (table: string) => ({
      select: (_cols: string) => ({
        eq: (_col: string, _val: string) =>
          Promise.resolve({ data: memberships, error: null }),
      }),
      insert: (row: Record<string, unknown>) => {
        inserted.push({ table, row });
        return Promise.resolve({ error: insertError });
      },
    }),
  };
  return { client, inserted };
}

Deno.test("grava audit_logs com tenant_id do tenant padrao do usuario", async () => {
  const { client, inserted } = fakeAdmin([
    { tenant_id: TENANT_A },
    { tenant_id: TENANT_B, is_default: true },
  ]);
  const err = await recordSnapshotAudit(client, USER, input);
  assertEquals(err, null);
  assertEquals(inserted.length, 1);
  assertEquals(inserted[0].table, "audit_logs");
  const row = inserted[0].row;
  assertEquals(row.tenant_id, TENANT_B);
  assertEquals(row.action_type, "update");
  assertEquals(row.entity_type, "configuracao");
  assertEquals(row.user_id, USER.id);
  assertEquals(
    (row.new_values as Record<string, unknown>).drift_count,
    1,
  );
});

Deno.test("usa a primeira membership quando nenhuma e padrao", async () => {
  const { client, inserted } = fakeAdmin([{ tenant_id: TENANT_A }]);
  assertEquals(await recordSnapshotAudit(client, USER, input), null);
  assertEquals(inserted[0].row.tenant_id, TENANT_A);
});

Deno.test("sem membership devolve erro visivel e nao tenta o insert", async () => {
  const { client, inserted } = fakeAdmin([]);
  const err = await recordSnapshotAudit(client, USER, input);
  assert(err !== null);
  assertStringIncludes(err, "tenant not resolved");
  assertEquals(inserted.length, 0);
});

Deno.test("erro do insert e devolvido ao chamador", async () => {
  const { client } = fakeAdmin(
    [{ tenant_id: TENANT_A }],
    { message: 'null value in column "tenant_id"' },
  );
  const err = await recordSnapshotAudit(client, USER, input);
  assertEquals(err, 'null value in column "tenant_id"');
});
