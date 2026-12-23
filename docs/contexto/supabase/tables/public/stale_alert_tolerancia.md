# public.stale_alert_tolerancia

> Quanto tempo um alerta aberto pode ficar sem acao antes de virar stale_alerts. Ausente = 24h.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `alert_type` | `text` | não |  |  |  |
| 2 | `horas` | `integer` | não |  |  |  |
| 3 | `motivo` | `text` | não |  |  |  |
| 4 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| stale_alert_tolerancia_horas_check | CHECK | `CHECK (horas > 0)` |  |  | sim |
| stale_alert_tolerancia_pkey | PRIMARY KEY | `PRIMARY KEY (alert_type)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| stale_alert_tolerancia_pkey | btree | alert_type | sim | sim |  | `CREATE UNIQUE INDEX stale_alert_tolerancia_pkey ON public.stale_alert_tolerancia USING btree (alert_type)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_stale_alert_tolerancia_set_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
