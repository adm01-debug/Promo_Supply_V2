# Cron — execuções recentes

Últimas 3 por job (7 dias). Definições em `cron.md`.


## 1 · cleanup-health-scan-runs

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 02:00:00 | succeeded | 0.10 | DELETE 55 |
| 2026-12-22 02:00:00 | succeeded | 0.11 | DELETE 58 |
| 2026-12-21 02:00:00 | succeeded | 0.11 | DELETE 55 |


## 2 · cleanup-system-alerts

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 02:10:00 | succeeded | 0.04 | 1 row |
| 2026-12-22 02:10:00 | succeeded | 0.04 | 1 row |
| 2026-12-21 02:10:00 | succeeded | 0.04 | 1 row |


## 5 · cleanup-rate-limit-logs

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:45:00 | succeeded | 0.04 | DELETE 0 |
| 2026-12-24 00:45:00 | succeeded | 0.09 | DELETE 31 |
| 2026-12-23 23:45:00 | succeeded | 0.04 | DELETE 0 |


## 10 · weekly-vacuum-analyze

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-20 04:00:00 | succeeded | 3.09 | ANALYZE |


## 11 · reset-pg-stat-statements

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-21 05:00:00 | succeeded | 0.04 | 1 row |


## 14 · cleanup-checkpoint-snapshots

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-20 03:30:00 | succeeded | 0.04 | DELETE 0 |


## 16 · cleanup-integration-outbox-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:30:00 | succeeded | 0.05 | 1 row |
| 2026-12-22 03:30:00 | succeeded | 0.04 | 1 row |
| 2026-12-21 03:30:00 | succeeded | 0.05 | 1 row |


## 17 · lgpd_retention_daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:15:00 | succeeded | 0.17 | 1 row |
| 2026-12-22 03:15:00 | succeeded | 0.18 | 1 row |
| 2026-12-21 03:15:00 | succeeded | 0.29 | 1 row |


## 18 · outbox-worker-1min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:45:00 | succeeded | 0.04 | 1 row |
| 2026-12-24 01:30:00 | succeeded | 0.04 | 1 row |
| 2026-12-24 01:15:00 | succeeded | 0.03 | 1 row |


## 19 · refresh-mv-dashboard-kpis

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 04:20:00 | succeeded | 0.23 | 1 row |
| 2026-12-22 04:20:00 | succeeded | 0.14 | 1 row |
| 2026-12-21 04:20:00 | succeeded | 0.20 | 1 row |


## 24 · xbz-sync-watchdog-hourly

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:15:00 | succeeded | 0.26 | 1 row |
| 2026-12-24 00:15:00 | succeeded | 0.27 | 1 row |
| 2026-12-23 23:15:00 | succeeded | 0.17 | 1 row |


## 110 · limpa-historico-cron-semanal

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-20 04:17:00 | succeeded | 0.10 | DELETE 14340 |


## 111 · scan-particoes-semanal

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-20 04:45:00 | succeeded | 0.50 | 0 rows |


## 112 · xbz-sync-pedidos-30min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:30:00 | succeeded | 0.03 | 1 row |
| 2026-12-24 01:00:00 | succeeded | 0.05 | 1 row |
| 2026-12-24 00:30:00 | succeeded | 0.02 | 1 row |


## 113 · alert-dispatcher-1min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:57:00 | failed | 0.00 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 01:56:00 | failed | 0.00 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 01:55:00 | failed | 0.00 | ERROR:  permission denied for function _invoke_edge_function  |


## 114 · approval-escalation-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:45:00 | failed | 0.02 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 01:30:00 | failed | 0.01 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 01:15:00 | failed | 0.01 | ERROR:  permission denied for function _invoke_edge_function  |


## 115 · contract-expiry-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 07:00:00 | succeeded | 0.03 | 1 row |
| 2026-12-22 07:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-21 07:00:00 | succeeded | 0.02 | 1 row |


## 116 · cotacao-followup-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 12:00:00 | succeeded | 0.06 | 1 row |
| 2026-12-22 12:00:00 | succeeded | 0.05 | 1 row |
| 2026-12-21 12:00:00 | succeeded | 0.01 | 1 row |


## 118 · sla-alerts-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:30:00 | failed | 0.01 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 01:00:00 | failed | 0.03 | ERROR:  permission denied for function _invoke_edge_function  |
| 2026-12-24 00:30:00 | failed | 0.02 | ERROR:  permission denied for function _invoke_edge_function  |


## 119 · weekly-procurement-report

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-21 11:00:00 | succeeded | 0.03 | 1 row |


## 120 · weekly-summary-report-job

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-21 08:00:00 | succeeded | 0.02 | 1 row |


## 121 · spot-api-sync-orders-30min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:30:00 | succeeded | 0.02 | 1 row |
| 2026-12-24 01:00:00 | succeeded | 0.04 | 1 row |
| 2026-12-24 00:30:00 | succeeded | 0.02 | 1 row |


## 123 · cron-watchdog-15min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:45:00 | succeeded | 2.01 | 1 row |
| 2026-12-24 01:30:00 | succeeded | 1.77 | 1 row |
| 2026-12-24 01:15:00 | succeeded | 1.86 | 1 row |


## 124 · cleanup-spot-api-sync-log

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:40:00 | succeeded | 0.02 | 1 row |
| 2026-12-22 03:40:00 | succeeded | 0.02 | 1 row |
| 2026-12-21 03:40:00 | succeeded | 0.03 | 1 row |


## 126 · run-all-health-scans-hourly

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:17:00 | succeeded | 1.19 | 1 row |
| 2026-12-24 00:17:00 | succeeded | 1.46 | 1 row |
| 2026-12-23 23:17:00 | succeeded | 1.15 | 1 row |


## 127 · security-definer-drift-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 05:23:00 | succeeded | 0.37 | 1 row |
| 2026-12-22 05:23:00 | succeeded | 0.34 | 1 row |
| 2026-12-21 05:23:00 | succeeded | 0.31 | 1 row |


## 128 · secret-rotation-due-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 05:53:00 | succeeded | 0.07 | 1 row |
| 2026-12-22 05:53:00 | succeeded | 0.06 | 1 row |
| 2026-12-21 05:53:00 | succeeded | 0.05 | 1 row |


## 130 · cleanup-temp-file-snapshots-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:35:00 | succeeded | 0.05 | 1 row |
| 2026-12-22 03:35:00 | succeeded | 0.05 | 1 row |
| 2026-12-21 03:35:00 | succeeded | 0.04 | 1 row |


## 131 · scan-runs-sla-hourly

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:47:00 | succeeded | 0.17 | 1 row |
| 2026-12-24 00:47:00 | succeeded | 0.27 | 1 row |
| 2026-12-23 23:47:00 | succeeded | 0.12 | 1 row |


## 156 · cleanup-login-attempts-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:05:00 | succeeded | 0.04 | 1 row |
| 2026-12-22 03:05:00 | succeeded | 0.04 | 1 row |
| 2026-12-21 03:05:00 | succeeded | 0.04 | 1 row |


## 157 · cleanup-query-telemetry-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:10:00 | succeeded | 0.04 | 1 row |
| 2026-12-22 03:10:00 | succeeded | 0.02 | 1 row |
| 2026-12-21 03:10:00 | succeeded | 0.03 | 1 row |


## 158 · cleanup-security-logs-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:15:00 | succeeded | 0.02 | 1 row |
| 2026-12-22 03:15:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 03:15:00 | succeeded | 0.04 | 1 row |


## 159 · cleanup-telemetry-logs-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:20:00 | succeeded | 0.07 | 1 row |
| 2026-12-22 03:20:00 | succeeded | 0.06 | 1 row |
| 2026-12-21 03:20:00 | succeeded | 0.05 | 1 row |


## 160 · cleanup-wal-rate-snapshots-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:25:00 | succeeded | 0.10 | 1 row |
| 2026-12-22 03:25:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 03:25:00 | succeeded | 0.05 | 1 row |


## 161 · cleanup-webhook-events-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:28:00 | succeeded | 0.03 | 1 row |
| 2026-12-22 03:28:00 | succeeded | 0.04 | 1 row |
| 2026-12-21 03:28:00 | succeeded | 0.03 | 1 row |


## 162 · cleanup-geo-access-logs-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:32:00 | succeeded | 0.04 | 1 row |
| 2026-12-22 03:32:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 03:32:00 | succeeded | 0.04 | 1 row |


## 163 · cleanup-deadlock-snapshots-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:36:00 | succeeded | 0.03 | 1 row |
| 2026-12-22 03:36:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 03:36:00 | succeeded | 0.04 | 1 row |


## 164 · cleanup-expired-challenges-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:02:00 | succeeded | 0.05 | 1 row |
| 2026-12-22 03:02:00 | succeeded | 0.04 | 1 row |
| 2026-12-21 03:02:00 | succeeded | 0.04 | 1 row |


## 165 · cleanup-expired-password-resets-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:42:00 | succeeded | 0.05 | 1 row |
| 2026-12-22 03:42:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 03:42:00 | succeeded | 0.07 | 1 row |


## 166 · pg-activity-watchdog-10min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:50:00 | succeeded | 0.02 | 1 row |
| 2026-12-24 01:40:00 | succeeded | 0.03 | 1 row |
| 2026-12-24 01:30:00 | succeeded | 0.02 | 1 row |


## 168 · expirar-solicitacoes-assinatura-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 03:38:00 | succeeded | 0.03 | 1 row |
| 2026-12-22 03:38:00 | succeeded | 0.02 | 1 row |
| 2026-12-21 03:38:00 | succeeded | 0.03 | 1 row |


## 169 · sincronizar-fornecedores-singu

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 05:10:00 | succeeded | 0.07 | 1 row |
| 2026-12-22 05:10:00 | succeeded | 0.07 | 1 row |
| 2026-12-21 05:10:00 | succeeded | 0.09 | 1 row |


## 170 · sincronizar-produtos-gifts

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 06:00:00 | succeeded | 0.08 | 1 row |
| 2026-12-22 06:00:00 | succeeded | 0.09 | 1 row |
| 2026-12-21 06:00:00 | succeeded | 0.09 | 1 row |


## 174 · eventos-despachante-1min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:57:00 | succeeded | 0.01 | 1 row |
| 2026-12-24 01:56:00 | succeeded | 0.02 | 1 row |
| 2026-12-24 01:55:00 | succeeded | 0.01 | 1 row |


## 175 · promo-tarefas-varrer-atrasos

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 11:15:00 | succeeded | 0.03 | 1 row |
| 2026-12-22 11:15:00 | succeeded | 0.03 | 1 row |
| 2026-12-21 11:15:00 | succeeded | 0.04 | 1 row |


## 176 · promo-tarefas-robos

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:57:00 | succeeded | 0.01 | 1 row |
| 2026-12-24 01:56:00 | succeeded | 0.01 | 1 row |
| 2026-12-24 01:55:00 | succeeded | 0.01 | 1 row |


## 179 · tarefas-varrer-prazos

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-23 11:35:00 | succeeded | 0.04 | 1 row |
| 2026-12-22 11:35:00 | succeeded | 2.40 | 1 row |


## 180 · edge-sync-check-respostas

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-24 01:55:00 | failed | 0.11 | ERROR:  column "category" of relation "system_alerts" does not exist LINE 1: insert into public.system_alerts (severity, category, title,...                                                     ^ QUERY:  insert into public.system_alerts (severity, category, title, message, metadata)   select 'HIGH',  |
| 2026-12-24 01:50:00 | failed | 0.13 | ERROR:  column "category" of relation "system_alerts" does not exist LINE 1: insert into public.system_alerts (severity, category, title,...                                                     ^ QUERY:  insert into public.system_alerts (severity, category, title, message, metadata)   select 'HIGH',  |
| 2026-12-24 01:45:00 | failed | 0.15 | ERROR:  column "category" of relation "system_alerts" does not exist LINE 1: insert into public.system_alerts (severity, category, title,...                                                     ^ QUERY:  insert into public.system_alerts (severity, category, title, message, metadata)   select 'HIGH',  |
