# public.wal_rate_snapshots

> SEM PRODUTOR desde 10/12/2026: scan_wal_generation_rate() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-wal-rate-snapshots-daily roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `bigint` | não | `nextval('wal_rate_snapshots_id_seq'::regclass)` |  |  |
| 2 | `captured_at` | `timestamp with time zone` | não | `now()` |  |  |
| 3 | `wal_bytes` | `numeric` | não |  |  |  |
| 4 | `wal_records` | `bigint` | não |  |  |  |
| 5 | `wal_fpi` | `bigint` | não |  |  |  |
| 6 | `stats_reset` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| wal_rate_snapshots_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_wal_rate_snapshots_captured_at | btree | captured_at | não | sim |  | `CREATE INDEX idx_wal_rate_snapshots_captured_at ON public.wal_rate_snapshots USING btree (captured_at DESC)` |
| wal_rate_snapshots_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX wal_rate_snapshots_pkey ON public.wal_rate_snapshots USING btree (id)` |


## Policies (RLS)

### `wal_snapshots_admin_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
