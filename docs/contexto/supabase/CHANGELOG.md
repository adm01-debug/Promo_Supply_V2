# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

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

