# Backup & Recovery Strategy

> **F-053** — This document establishes the backup strategy for the promo-supply-v2 platform.  
> Owner: Engineering / DBA  
> Last updated: 2026-07-19

---

## 1. What We're Protecting

| Asset | Criticality | Sensitivity |
|---|---|---|
| Supabase PostgreSQL (all tables) | CRITICAL | Contains all business data |
| Supabase Storage (file uploads) | HIGH | Invoices, NF-e, contracts |
| Edge Function source code | MEDIUM | In Git — covered by VCS |
| Environment variables / secrets | HIGH | Secrets do Supabase (dashboard) e secrets dos workflows do GitHub — não existe `.env.production` versionado nem em disco |
| Frontend build artifacts | LOW | Reproducible from source |

---

## 2. Supabase Managed Backups (Platform Level)

Supabase Pro/Team plans include automated daily backups with **7-day retention** (PITR
available on Enterprise). This is the first layer of protection.

| Setting | Value |
|---|---|
| Backup type | Daily logical dump (pg_dump) |
| Retention | 7 days (Pro) / 30 days (Team) |
| Restore path | Supabase Dashboard → Settings → Backups |
| PITR (point-in-time recovery) | Enterprise plan only |

**Action required**: Verify the Supabase plan includes backups at  
`https://supabase.com/dashboard/project/<PROJECT_ID>/settings/general`.

---

## 3. Application-Level Backup Script

For long-retention or off-site copies, use `scripts/backup/backup-db.sh`. It
writes a `pg_dump` custom-format file, verifies it with `pg_restore --list`,
applies a local retention window and optionally copies it off-site with
`rclone` (env `BACKUP_RCLONE_REMOTE`). The credential is read from
`SUPABASE_DB_URL` only — never passed on the command line.

```bash
SUPABASE_DB_URL="postgresql://postgres.<ref>:<password>@aws-1-us-west-2.pooler.supabase.com:5432/postgres" \
BACKUP_DIR="$HOME/backups/promo-supply" \
BACKUP_RETENCAO_DIAS=7 \
BACKUP_RCLONE_REMOTE="r2:promo-supply-backups" \
sh scripts/backup/backup-db.sh
```

Two environment facts to respect (verified on 11/12/2026):

- **Use the pooler, not the direct host.** `db.<ref>.supabase.co` resolves to
  IPv6 only and is unreachable from hosts without IPv6 routing; the session-mode
  pooler `aws-1-us-west-2.pooler.supabase.com:5432` with user
  `postgres.<ref>` works. Transaction-mode port 6543 does not support `pg_dump`.
- **`pg_dump` must be at least the server major version** (server is 17.6). A 16.x
  client aborts with "server version mismatch".

Upload to a separate S3-compatible bucket with versioning enabled.

---

## 4. Supabase Storage Backup

Supabase Storage objects are stored in S3 internally. For an application-level copy:

```bash
# List all objects in a bucket (requires service-role key)
curl "https://<PROJECT_REF>.supabase.co/storage/v1/object/list/<BUCKET>" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
```

A nightly cron job should mirror critical buckets to an external S3/R2 bucket
using the Supabase Storage REST API or `rclone`. The buckets that actually exist
(measured 11/12/2026 in `storage.buckets`) are `comprovantes`, `documentos`,
`fiscal-documents` and `product-images`; the older names listed here (`nf-e`,
`contratos`, `receipts`) never existed in this project.

---

## 5. Recovery Procedures

### 5.1 Restore from Supabase Dashboard
1. Go to Dashboard → Settings → Backups
2. Select the desired backup timestamp
3. Click "Restore" — downtime of ~5–15 minutes expected
4. Validate: run `SELECT count(*) FROM solicitacoes` to confirm row counts

### 5.2 Restore from pg_dump (application-level)
```bash
PGPASSWORD="$DB_PASSWORD" pg_restore \
  --host "$DB_HOST" \
  --port 5432 \
  --username postgres \
  --dbname postgres \
  --clean --if-exists \
  "backups/promo-supply-<timestamp>.pgdump"
```

### 5.3 Point-in-Time Recovery (Enterprise only)
Contact Supabase support with the target timestamp. Estimated RTO: 30–60 minutes.

---

## 6. RPO and RTO Targets

| Metric | Target | How we achieve it |
|---|---|---|
| RPO (data loss) | ≤ 24 h | Daily Supabase backup |
| RPO (data loss) — critical tables | ≤ 1 h | PITR on Enterprise; or hourly WAL shipping |
| RTO (restore time) | ≤ 2 h | Supabase dashboard restore |
| RTO — full recovery | ≤ 4 h | pg_dump restore + app redeploy |

---

## 7. Runbook: Backup Verification (Monthly)

Run this monthly to confirm backups are valid:

```bash
# 1. Download the most recent backup
# 2. Restore to a temporary database
# 3. Count critical tables
psql "$TEST_DB_URL" -c "SELECT 'solicitacoes' AS t, count(*) FROM solicitacoes
  UNION ALL SELECT 'pedidos', count(*) FROM pedidos
  UNION ALL SELECT 'approval_workflows', count(*) FROM approval_workflows;"
# 4. Confirm counts match production (approximate OK — within 5%)
# 5. Drop the test database
```

Document the result in the issue or PR do runbook. **Hoje esta verificacao mensal nao esta agendada**: a unica rotina automatica sobre backup e o workflow `backup-sentinela.yml` (toda quinta, 11:37 UTC), que confere se o projeto oficial tem ponto de restauracao e abre issue quando nao tem.

---

## 8. Secrets and Credential Backup

- `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, and other secrets are stored in:
  - **Supabase Vault** (recommended) — encrypted at rest
  - **CI/CD secrets** (GitHub Actions / Vercel environment variables)
- The plain-text values MUST NOT be committed to Git
- Keep an encrypted copy (e.g., 1Password / Bitwarden) for emergency access
- Rotate all keys after any suspected breach — follow `DOCS/SECURITY.md`

---

## 9. Gaps and Next Steps

| Gap | Priority | Owner |
|---|---|---|
| ~~No automated off-site backup script~~ — done: `scripts/backup/backup-db.sh` dumps, verifies and rotates locally (off-site copy needs `BACKUP_RCLONE_REMOTE`) | ~~HIGH~~ FIXED | Engineering |
| Storage backup not automated (nao existe espelhamento dos buckets `comprovantes`, `documentos`, `fiscal-documents` e `product-images`) | MEDIUM | Engineering |
| PITR not enabled (requires Enterprise plan) | MEDIUM | CTO decision |
| Verificacao mensal de restauracao (secao 7) nao agendada - roda so se alguem lembrar | HIGH | Engineering Lead |
| Backup encryption key management undocumented | HIGH | Engineering |
