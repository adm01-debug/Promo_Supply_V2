# Cron — execuções recentes

Últimas 3 por job (7 dias). Definições em `cron.md`.


## 1 · cleanup-health-scan-runs

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 02:00:00 | succeeded | 0.04 | DELETE 2 |
| 2026-12-04 02:00:00 | succeeded | 0.05 | DELETE 28 |
| 2026-12-03 02:00:00 | succeeded | 0.05 | DELETE 97 |


## 2 · cleanup-system-alerts

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 02:10:00 | succeeded | 0.01 | 1 row |
| 2026-12-04 02:10:00 | succeeded | 0.05 | 1 row |
| 2026-12-03 02:10:00 | succeeded | 0.06 | 1 row |


## 5 · cleanup-rate-limit-logs

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:45:00 | succeeded | 0.03 | DELETE 0 |
| 2026-12-05 18:45:00 | succeeded | 0.01 | DELETE 0 |
| 2026-12-05 17:45:00 | succeeded | 0.04 | DELETE 0 |


## 10 · weekly-vacuum-analyze

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-29 04:00:00 | succeeded | 0.40 | ANALYZE |


## 11 · reset-pg-stat-statements

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-30 05:00:00 | succeeded | 0.05 | 1 row |


## 14 · cleanup-checkpoint-snapshots

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-29 03:30:00 | succeeded | 0.04 | DELETE 0 |


## 16 · cleanup-integration-outbox-daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 03:30:00 | succeeded | 0.05 | 1 row |
| 2026-12-04 03:30:00 | succeeded | 0.05 | 1 row |
| 2026-12-03 03:30:00 | succeeded | 0.04 | 1 row |


## 17 · lgpd_retention_daily

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 03:15:00 | succeeded | 0.26 | 1 row |
| 2026-12-04 03:15:00 | succeeded | 0.26 | 1 row |
| 2026-12-03 03:15:00 | succeeded | 0.26 | 1 row |


## 18 · outbox-worker-1min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:45:00 | succeeded | 0.04 | 1 row |
| 2026-12-05 19:30:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:15:00 | succeeded | 0.02 | 1 row |


## 19 · refresh-mv-dashboard-kpis

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 04:20:00 | succeeded | 0.17 | 1 row |
| 2026-12-04 04:20:00 | succeeded | 0.23 | 1 row |
| 2026-12-03 04:20:00 | succeeded | 0.23 | 1 row |


## 24 · xbz-sync-watchdog-hourly

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:15:00 | succeeded | 0.13 | 1 row |
| 2026-12-05 18:15:00 | failed | 0.01 | ERROR:  relation "public.tenant_xbz_credentials" does not exist LINE 1: SELECT count(*)                        FROM public.tenant_xb...                                                     ^ QUERY:  SELECT count(*)                        FROM public.tenant_xbz_credentials c    WHERE coalesce(c.is_act |
| 2026-12-05 17:15:00 | succeeded | 0.10 | 1 row |


## 110 · limpa-historico-cron-semanal

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-29 04:17:00 | succeeded | 0.06 | DELETE 12847 |


## 111 · scan-particoes-semanal

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-29 04:45:00 | succeeded | 0.46 | 0 rows |


## 112 · xbz-sync-pedidos-30min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:30:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-05 18:30:00 | succeeded | 0.02 | 1 row |


## 113 · alert-dispatcher-1min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:56:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:55:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:54:00 | succeeded | 0.03 | 1 row |


## 114 · approval-escalation-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:45:00 | succeeded | 0.02 | 1 row |
| 2026-12-05 19:30:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:15:00 | succeeded | 0.02 | 1 row |


## 115 · contract-expiry-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 07:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-04 07:00:00 | succeeded | 0.04 | 1 row |
| 2026-12-03 07:00:00 | succeeded | 0.01 | 1 row |


## 116 · cotacao-followup-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 12:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-04 12:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-03 12:00:00 | succeeded | 0.02 | 1 row |


## 117 · expiry-alerts-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 10:00:00 | succeeded | 0.03 | 1 row |
| 2026-12-04 10:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-03 10:00:00 | succeeded | 0.02 | 1 row |


## 118 · sla-alerts-check

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:30:00 | succeeded | 0.03 | 1 row |
| 2026-12-05 19:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-05 18:30:00 | succeeded | 0.01 | 1 row |


## 119 · weekly-procurement-report

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-30 11:00:00 | succeeded | 0.02 | 1 row |


## 120 · weekly-summary-report-job

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-11-30 08:00:00 | succeeded | 0.02 | 1 row |


## 121 · spot-api-sync-orders-30min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:30:00 | succeeded | 0.02 | 1 row |
| 2026-12-05 19:00:00 | succeeded | 0.02 | 1 row |
| 2026-12-05 18:30:00 | succeeded | 0.01 | 1 row |


## 123 · cron-watchdog-15min

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 19:45:00 | succeeded | 0.67 | 1 row |
| 2026-12-05 19:30:00 | succeeded | 0.70 | 1 row |
| 2026-12-05 19:15:00 | succeeded | 0.66 | 1 row |


## 124 · cleanup-spot-api-sync-log

| início (UTC) | status | duração (s) | mensagem |
|---|---|---|---|
| 2026-12-05 03:40:00 | succeeded | 0.02 | 1 row |
| 2026-12-04 03:40:00 | succeeded | 0.02 | 1 row |
| 2026-12-03 03:40:00 | succeeded | 0.02 | 1 row |
