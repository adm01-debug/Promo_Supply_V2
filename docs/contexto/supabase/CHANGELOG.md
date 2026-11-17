# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-11-17 22:12 UTC

- **cron jobs** alterado (3): `31:spot-api-sync-catalog`, `32:spot-api-sync-customization`, `33:spot-api-sync-stock`

## 2026-11-17 21:12 UTC

- **cron jobs** removido (4): `15:cleanup-wal-rate-snapshots`, `4:cleanup-deadlock-snapshots`, `6:cleanup-geo-access-logs`, `7:cleanup-query-telemetry`
- **cron jobs** alterado (3): `31:spot-api-sync-catalog`, `32:spot-api-sync-customization`, `33:spot-api-sync-stock`
- **functions** alterado (18): `public.apply_lgpd_retention()`, `public.archive_audit_logs_older_than(_months integer)`, `public.archive_telemetry_logs_older_than(_months integer)`, `public.check_rate_limit(_identifier text, _endpoint text, _max_requests integer, _window_seconds integer)`, `public.cleanup_deadlock_snapshots()`, `public.cleanup_old_geo_access_logs()`, `public.cleanup_old_login_attempts()`, `public.cleanup_old_query_telemetry()`, `public.cleanup_old_rate_limit_logs()`, `public.cleanup_old_security_logs()`, `public.cleanup_old_system_alerts()`, `public.cleanup_old_telemetry_logs()`, `public.cleanup_old_wal_rate_snapshots()`, `public.ensure_audit_logs_partition(_month date)`, `public.ensure_telemetry_logs_partition(_month date)`, `public.generate_sequential_number(prefix text, table_name text)`, `public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer)`, `public.scan_partition_candidates(min_size_gb numeric)`

## 2026-11-17 20:15 UTC

- **colunas** adicionado (3): `public.audit_logs.hash_anterior`, `public.audit_logs.registro_hash`, `public.audit_logs.sequencia`
- **cron jobs** removido (1): `3:cleanup-telemetry-logs`
- **functions** adicionado (5): `public.audit_log_conteudo_canonico(r audit_logs)`, `public.audit_logs_bloquear_alteracao()`, `public.audit_logs_bloquear_truncate()`, `public.audit_logs_encadear_hash()`, `public.verificar_integridade_audit_logs()`
- **functions** removido (1): `public.cleanup_old_audit_logs()`
- **functions** alterado (4): `public.apply_lgpd_retention()`, `public.enforce_audit_integrity()`, `public.has_role(_user_id uuid, _role app_role)`, `public.sanitize_audit_metadata()`
- **grants** alterado (3): `public.audit_logs:anon`, `public.audit_logs:authenticated`, `public.audit_logs:service_role`
- **indexes** adicionado (1): `public.audit_logs_sequencia_uidx`
- **triggers** adicionado (3): `public.audit_logs.z_audit_logs_append_only`, `public.audit_logs.z_audit_logs_hash`, `public.audit_logs.z_audit_logs_no_truncate`

## 2026-11-17 16:14 UTC

- **colunas** adicionado (1): `public.system_alerts.source`
- **cron jobs** adicionado (1): `111:scan-particoes-semanal`
- **functions** alterado (3): `public.apply_lgpd_retention()`, `public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer)`, `public.scan_partition_candidates(min_size_gb numeric)`

## 2026-11-17 14:24 UTC

- Snapshot inicial.

