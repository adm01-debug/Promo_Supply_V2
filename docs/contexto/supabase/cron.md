# Cron (pg_cron)

Horários em UTC. Execuções recentes em `cron-runs.md`.

| id | nome | schedule | ativo | database | usuário | comando |
|---|---|---|---|---|---|---|
| 1 | cleanup-health-scan-runs | `0 2 * * *` | sim | postgres | postgres | `DELETE FROM public.health_scan_runs WHERE started_at < NOW() - INTERVAL '7 days'` |
| 2 | cleanup-system-alerts | `10 2 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_system_alerts();` |
| 5 | cleanup-rate-limit-logs | `45 * * * *` | sim | postgres | postgres | `DELETE FROM public.rate_limit_logs WHERE window_start < NOW() - INTERVAL '24 hours'` |
| 10 | weekly-vacuum-analyze | `0 4 * * 0` | sim | postgres | postgres | `ANALYZE public.health_scan_runs; ANALYZE public.system_alerts; ANALYZE public.telemetry_logs; ANALYZE public.fornecedores; ANALYZE public.pedidos; ANALYZE public.cotacoes` |
| 11 | reset-pg-stat-statements | `0 5 * * 1` | sim | postgres | postgres | `SELECT pg_stat_statements_reset()` |
| 14 | cleanup-checkpoint-snapshots | `30 3 * * 0` | sim | postgres | postgres | `DELETE FROM public.checkpoint_snapshots WHERE captured_at < NOW() - INTERVAL '30 days'` |
| 16 | cleanup-integration-outbox-daily | `30 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_integration_outbox();` |
| 17 | lgpd_retention_daily | `15 3 * * *` | sim | postgres | postgres | ` SELECT public.apply_lgpd_retention(); ` |
| 18 | outbox-worker-1min | `*/15 * * * *` | sim | postgres | postgres | `SELECT public._invoke_edge_function('process-outbox');` |
| 19 | refresh-mv-dashboard-kpis | `20 4 * * *` | sim | postgres | postgres | `SELECT public.refresh_mv_dashboard_kpis();` |
| 24 | xbz-sync-watchdog-hourly | `15 * * * *` | sim | postgres | postgres | `select public.xbz_sync_watchdog()` |
| 110 | limpa-historico-cron-semanal | `17 4 * * 0` | sim | postgres | postgres | `delete from cron.job_run_details where end_time < now() - interval '7 days'` |
| 111 | scan-particoes-semanal | `45 4 * * 0` | sim | postgres | postgres | `SELECT public.scan_partition_candidates(1.0)` |
| 112 | xbz-sync-pedidos-30min | `*/30 * * * *` | sim | postgres | postgres | `SELECT public._invoke_xbz_sync();` |
| 113 | alert-dispatcher-1min | `* * * * *` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('alert-dispatcher');` |
| 114 | approval-escalation-check | `*/15 * * * *` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('check-approval-escalations');` |
| 115 | contract-expiry-check | `0 7 * * *` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('check-expiry-alerts');` |
| 116 | cotacao-followup-check | `0 12 * * *` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('check-cotacao-followup');` |
| 118 | sla-alerts-check | `*/30 * * * *` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('check-sla-alerts');` |
| 119 | weekly-procurement-report | `0 11 * * 1` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('weekly-report');` |
| 120 | weekly-summary-report-job | `0 8 * * 1` | sim | postgres | ci_snapshot | `SELECT public._invoke_edge_function('weekly-summary-report');` |
| 121 | spot-api-sync-orders-30min | `*/30 * * * *` | sim | postgres | postgres | `SELECT public._invoke_spot_sync('getOrders');` |
| 123 | cron-watchdog-15min | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.cron_watchdog();` |
| 124 | cleanup-spot-api-sync-log | `40 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_spot_sync_log()` |
| 126 | run-all-health-scans-hourly | `17 * * * *` | sim | postgres | postgres | ` SELECT public.run_all_health_scans(); ` |
| 127 | security-definer-drift-daily | `23 5 * * *` | sim | postgres | postgres | ` SELECT public.scan_security_definer_drift(); ` |
| 128 | secret-rotation-due-daily | `53 5 * * *` | sim | postgres | postgres | ` SELECT public.check_secret_rotation_due(); ` |
| 130 | cleanup-temp-file-snapshots-daily | `35 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_temp_file_snapshots()` |
| 131 | scan-runs-sla-hourly | `47 * * * *` | sim | postgres | postgres | `SELECT public.scan_scan_runs_sla()` |
| 156 | cleanup-login-attempts-daily | `5 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_login_attempts();` |
| 157 | cleanup-query-telemetry-daily | `10 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_query_telemetry();` |
| 158 | cleanup-security-logs-daily | `15 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_security_logs();` |
| 159 | cleanup-telemetry-logs-daily | `20 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_telemetry_logs();` |
| 160 | cleanup-wal-rate-snapshots-daily | `25 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_wal_rate_snapshots();` |
| 161 | cleanup-webhook-events-daily | `28 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_webhook_events();` |
| 162 | cleanup-geo-access-logs-daily | `32 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_geo_access_logs();` |
| 163 | cleanup-deadlock-snapshots-daily | `36 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_deadlock_snapshots();` |
| 164 | cleanup-expired-challenges-daily | `2 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_challenges();` |
| 165 | cleanup-expired-password-resets-daily | `42 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_password_resets();` |
| 166 | pg-activity-watchdog-10min | `*/10 * * * *` | sim | postgres | postgres | `SELECT public.pg_activity_watchdog();` |
| 168 | expirar-solicitacoes-assinatura-daily | `38 3 * * *` | sim | postgres | postgres | `SELECT public.expirar_solicitacoes_assinatura();` |
| 169 | sincronizar-fornecedores-singu | `10 5 * * *` | sim | postgres | postgres | `SELECT public._invoke_sincronizar_singu();` |
| 170 | sincronizar-produtos-gifts | `0 6 * * *` | sim | postgres | postgres | `SELECT public._invoke_sincronizar_produtos_gifts();` |
| 174 | eventos-despachante-1min | `* * * * *` | sim | postgres | postgres | `   SELECT net.http_post(     url     := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/eventos-despachante',     headers := jsonb_build_object(       'Content-Type',  'application/json',       'x-cron-secret', (         SELECT decrypted_secret FROM vault.decrypted_secrets          WHERE name = 'promo_eventos_cron' LIMIT 1       )     ),     body    := '{}'::jsonb,     timeout_milliseconds := 60000   );   ` |
| 175 | promo-tarefas-varrer-atrasos | `15 11 * * 1-5` | sim | postgres | postgres | `select public.tarefas_varrer_atrasos()` |
| 176 | promo-tarefas-robos | `* * * * *` | sim | postgres | postgres | `select public.tarefas_robos_rodar()` |
| 179 | tarefas-varrer-prazos | `35 11 * * 1-5` | sim | postgres | postgres | `select public.tarefas_varrer_prazos()` |
| 180 | edge-sync-check-respostas | `*/5 * * * *` | sim | postgres | postgres | `select public.edge_sync_check_respostas()` |
