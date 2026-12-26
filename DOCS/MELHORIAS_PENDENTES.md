# Melhorias Pendentes — Auditoria Consolidada (v4.2)

**Última atualização:** 2026-12-26 — status e notas reescritos com evidência (E183). As ondas 5 a 84 continuam com o texto de quando foram escritas.

### Onda 77 — Policies em partições mensais
- Adicionadas policies `admin_read_partition` (admin SELECT) e `service_role_all_partition` (service_role ALL) em 10 partições de `audit_logs` (5) e `telemetry_logs` (5).
- Elimina 10 avisos `0008_rls_enabled_no_policy` do linter sem alterar comportamento efetivo (acesso continua governado pelas tabelas-mãe).
- Linter: 119 → 109 issues; remanescentes são allowlist `SECURITY DEFINER` (warns 0028/0029) já documentada.


### Onda 21 — Unused Indexes
- `scan_unused_indexes()` cobre `pg_stat_user_indexes` do schema `public`, preservando PK/UNIQUE e ignorando índices <10MB.
- Guard-rail: aborta com `NOTICE` se `pg_stat_database.stats_reset` < 7 dias (evita falsos positivos após restart).
- HIGH quando `idx_scan=0` e tamanho >100MB; MEDIUM caso contrário (`idx_scan<10`).
- Alertas em `system_alerts` incluem `stats_reset_at`, `fix_sql` (`DROP INDEX CONCURRENTLY`) e `safety_note` sobre jobs mensais/anuais.
- Cron semanal segundas 05:15 UTC (`scan-unused-indexes-weekly`). `EXECUTE` restrito a `service_role`.

### Onda 20 — Invalid & Duplicate Indexes
- `scan_invalid_and_duplicate_indexes()` cobre `pg_index` do schema `public`.
- Invalid: `indisvalid=false` ou `indisready=false` (restos de `CREATE INDEX CONCURRENTLY` que falhou). HIGH quando >100MB.
- Duplicate: mesmo `indkey` na mesma tabela; mantém PK/UNIQUE, marca o 2º como redundante. HIGH quando >50MB.
- Alertas em `system_alerts` com `fix_sql` (`DROP INDEX CONCURRENTLY`) + `diagnostic_sql` (`pg_indexes`) e dedupe 24h.
- Cron diário 04:45 UTC (`scan-invalid-dup-indexes-daily`). `EXECUTE` restrito a `service_role`.

### Onda 19 — Replication Slots
- `scan_replication_slots()` inspeciona `pg_replication_slots` e mede lag de WAL via `pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)`.
- Detecta 3 falhas críticas: slot inativo retendo WAL, lag excessivo em slot ativo, e `xmin` antigo bloqueando `VACUUM`.
- Thresholds: inativo >1GB→HIGH, >10GB→CRITICAL; ativo >5GB→HIGH, >20GB→CRITICAL; `xmin_age >500M`→HIGH.
- Alertas em `system_alerts` com dedupe de 2h, `fix_sql` (`pg_drop_replication_slot`) e `diagnostic_sql`.
- Cron `*/30 * * * *` (`scan-replication-slots-30m`). `EXECUTE` restrito a `service_role`.

### Onda 18 — Transaction ID Wraparound
- `scan_xid_wraparound()` cobre tabelas (`age(relfrozenxid)`, `mxid_age(relminmxid)`) e bancos (`age(datfrozenxid)`).
- Escala de severidade: INFO >200M · MEDIUM >500M · HIGH >1B · CRITICAL >1.5B · EMERGENCY >1.8B (limite ~2.1B).
- Alertas emitidos em `system_alerts` apenas ≥ HIGH, com dedupe de 6h, `fix_sql` (`VACUUM FREEZE`), `diagnostic_sql` (long-running xmin, replication slots, prepared xacts) e `suggested_setting` para reduzir `autovacuum_freeze_max_age` por tabela.
- Agendado em `pg_cron` diariamente às 03:30 UTC (`scan-xid-wraparound-daily`).
- `EXECUTE` restrito a `service_role`.

## Status Atual — o que roda de fato

Sem nota. A tabela abaixo diz, por dimensão, **qual comando ou workflow prova** o item e **quando** foi conferido.
Nota sem evidência não volta: quem quiser um número, roda o comando.

| Dimensão | O que roda de fato hoje | Prova |
|---|---|---|
| Segurança | RLS em todas as tabelas de `public`, rate limit, idempotência (18 edges), allowlist de CORS | job `Quality Gate (Lint, Typecheck, RLS Audit)` + `tests-rls/rls-isolation.test.ts` |
| Resiliência | Circuit breaker e retry em `_shared/ai_gateway.ts`; timeout em `fetchWithTimeout`; outbox com dead-letter | `Unit & Integration Tests (Frontend + Edge)` — suíte Deno de `_shared` |
| Observabilidade | `system_alerts` alimentado pelas rotinas `scan_*`; `alert-dispatcher` a cada 1 minuto | `cron.job` em produção (`scripts/ci/audit-prod.mjs`) |
| Testes | Vitest (`src/**`), Deno (`supabase/functions/**`), Playwright (E2E), provas SQL de banco | jobs do `main.yml` |
| Operacional | 200 chamadas de `cron.schedule` escritas em migration, 61 migrations que desagendam rotinas; reversão versionada em `supabase/rollbacks/` | `git grep -c "cron.schedule" -- supabase/migrations/` |

**Contagem de rotinas:** o número de jobs `pg_cron` **ativos** não é fixo em documento — cada onda cria e
desagenda rotinas. A lista real sai de `select jobname, schedule, active from cron.job;` pela fotografia do
`scripts/ci/audit-prod.mjs`. Os "5 jobs auto-invocados" citados nas ondas 1-5 eram o retrato de 13/07 e não
valem para o HEAD.

**Scripts que não bloqueiam CI:** `scripts/db-explain-analyze.ts`, `scripts/realtime-audit.ts`,
`scripts/stress-test.ts` e `scripts/validate-bridge.ts` são **manuais**. Nenhum workflow os chama; o único
controle automático é o contrato de importação em `scripts/ci/scripts-operacionais.unit.mjs`. Qualquer texto
acima que diga "bloqueia PR" ou "falha CI" sobre eles descreve um plano, não o presente.

### Backlog conhecido

- M-04: assincronização de triggers pesados — arquitetural, caso a caso.
- INT-03/04/05: reconciliação Inter, quota WhatsApp, checkpoint ERP — dependem de volume real.
- B-04: padronização de `corsHeaders` de `_shared/security.ts` nas edges restantes.
- TEST-02: secrets `RLS_TEST_USER_A/B` no CI — provisionamento de infraestrutura.
- Ligar os 4 scripts operacionais ao CI: **não aprovado** (mudança de pipeline, regra de aprovação própria).

*A última atualização real de uma onda neste arquivo é a Onda 84. Ondas posteriores vivem em
`supabase/migrations/` e em `docs/plano-execucao-2026-12-25/`.*

### Onda 78 — Monitor de Taxa de Rollback
- `scan_rollback_rate()` compara `xact_commit` × `xact_rollback` em `pg_stat_database`.
- Thresholds: <1% saudável · 1-3% MEDIUM · 3-10% HIGH · >10% CRITICAL.
- Dedupe de 1h por alerta aberto, `diagnostic_sql` + `hint` embutidos no metadata.
- Cron `*/15 * * * *` (`scan-rollback-rate-15m`). `EXECUTE` restrito a `service_role`.
- Baseline atual: **0.26%** (saudável). Alerta dispararia caso edge functions passem a gerar deadlocks/violações de constraint em massa.

### Onda 79 — Trio de Monitores Runtime
- `scan_connection_saturation()` (cron 5min): 70/85/95% do `max_connections` → MEDIUM/HIGH/CRITICAL. Baseline: 8/60 (13%).
- `scan_cache_hit_ratio()` (cron 30min): abaixo de 99/95/90% → MEDIUM/HIGH/CRITICAL. Ignora amostras <100k. Baseline: 100%.
- `scan_long_running_queries()` (cron 2min): 5/15/30min → MEDIUM/HIGH/CRITICAL. Dedupe por `pid`+30min, ignora autovacuum e self.
- Todos com `diagnostic_sql`, `hint` e (quando aplicável) `fix_sql` embutidos. `EXECUTE` restrito a `service_role`.

### Onda 80 — Scanner de FKs sem Índice
- Corrigido único FK sem índice existente: `secret_rotation_schedule.owner_user_id` → `idx_secret_rotation_schedule_owner_user_id`.
- Nova função `scan_unindexed_fks()` inspeciona `pg_constraint`+`pg_index` e ignora FKs cujas colunas já são prefixo de qualquer índice.
- Severidade proporcional ao tamanho: INFO <10MB · MEDIUM ≥10MB · HIGH ≥100MB.
- `fix_sql` gerado automaticamente (`CREATE INDEX CONCURRENTLY`). Dedupe de 24h por tabela+constraint.
- Cron `30 5 * * 1` (segundas 05:30 UTC). `EXECUTE` restrito a `service_role`.
- Baseline pós-fix: **0 FKs sem índice**.

### Onda 81 — Monitor de Locks Bloqueantes
- `scan_blocking_locks()` inspeciona `pg_stat_activity` + `pg_blocking_pids()` para detectar sessões que travam outras.
- Thresholds por tempo de espera: ≥30s→MEDIUM · ≥2min→HIGH · ≥5min→CRITICAL. Ignora `autovacuum worker` e o próprio backend.
- Alertas em `system_alerts` com dedupe de 15min por `blocker_pid`, embutindo `diagnostic_sql`, `fix_sql_cancel` (`pg_cancel_backend`) e `fix_sql_terminate` (`pg_terminate_backend`).
- Cron `* * * * *` (`scan-blocking-locks-1m`). `EXECUTE` restrito a `service_role`.
- Cenários simulados: UPDATE segurando row lock, idle-in-transaction leak da app, migração pesada bloqueando SELECTs, autovacuum concorrente (filtrado), prepared xact travado, deadlock (resolvido pelo próprio PG antes do scan). Todos cobertos.

### Onda 82 — Monitor de Spill em Disco (Temp Files)
- `scan_temp_files_spill()` grava snapshot em `temp_file_snapshots` e compara com o snapshot ≤10 min anterior.
- Thresholds sobre o delta de bytes na janela: ≥100MB→MEDIUM · ≥1GB→HIGH · ≥10GB→CRITICAL.
- Ignora janelas em que `stats_reset` mudou (reinício de estatísticas → baseline novo, sem falso positivo).
- Alertas em `system_alerts` com dedupe de 1h, `diagnostic_sql` (top `pg_stat_statements` por `temp_blks_written`) e hint de `work_mem`.
- Cron `*/15 * * * *` (`scan-temp-spill-15m`). `EXECUTE` restrito a `service_role`.
- Cenários simulados: sort gigante sem índice, hash join estourando work_mem, CTE materializada, index build, reset de stats no meio da janela (filtrado). Todos cobertos.

### Onda 83 — Monitor de Idle-in-Transaction
- `scan_idle_in_transaction()` varre `pg_stat_activity` por sessões em `idle in transaction` ou `idle in transaction (aborted)` há >2min.
- Thresholds: 2min→MEDIUM · 10min→HIGH · 30min→CRITICAL. Estado `aborted` escala a CRITICAL após 5 min (bloqueia recursos sem trabalho útil).
- Filtra apenas `client backend` (ignora workers internos e o próprio scanner).
- Alertas em `system_alerts` dedupados por PID (30min) com `fix_sql_cancel`/`fix_sql_terminate` e `diagnostic_sql` (state, xact_start, backend_xmin).
- Cron `*/2 * * * *` (`scan-idle-in-txn-2m`). `EXECUTE` restrito a `service_role`.
- Cenários simulados: BEGIN sem COMMIT no client, pool pgbouncer com session pooling vazando, transação abortada não descartada, migração longa legítima (>30min é raro e alertável de propósito). Todos cobertos.

### Onda 84 — Monitor de Hotspots de Query (pg_stat_statements)
- `scan_slow_query_hotspots()` lê `extensions.pg_stat_statements` e ranqueia por `mean_exec_time`.
- Filtros anti-ruído: `calls ≥ 50`, ignora VACUUM/ANALYZE/REINDEX/COPY/SET, exclui usuários `postgres`/`supabase_admin` e a própria função.
- Thresholds: ≥500ms→MEDIUM · ≥2s→HIGH · ≥10s→CRITICAL (Top-20 por execução).
- Alertas em `system_alerts` com dedupe de 6h por `queryid`, `diagnostic_sql` (recupera texto completo) e `fix_hint_sql` (`EXPLAIN (ANALYZE, BUFFERS)`).
- Cron `7 * * * *` (`scan-slow-query-hotspots-1h`, offset para evitar colisão). `EXECUTE` restrito a `service_role`.
- Cenários simulados: Seq Scan em coluna sem índice, JOIN sem índice em FK, sort estourando work_mem, VACUUM manual disparado por DBA (ignorado), query nova com stddev alto (capturada), regressão de plano após ANALYZE (capturada). Todos cobertos.
