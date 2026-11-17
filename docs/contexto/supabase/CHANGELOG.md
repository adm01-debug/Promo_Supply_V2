# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-11-17 16:14 UTC

- **colunas** adicionado (1): `public.system_alerts.source`
- **cron jobs** adicionado (1): `111:scan-particoes-semanal`
- **functions** alterado (3): `public.apply_lgpd_retention()`, `public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer)`, `public.scan_partition_candidates(min_size_gb numeric)`

## 2026-11-17 14:24 UTC

- Snapshot inicial.

