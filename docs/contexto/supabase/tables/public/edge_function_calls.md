# public.edge_function_calls

> Correlacao request_id -> edge function, gravada por _invoke_edge_function no disparo. Permite ler net._http_response e saber QUAL funcao falhou.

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
| 1 | `request_id` | `bigint` | não |  |  |  |
| 2 | `function_name` | `text` | não |  |  |  |
| 3 | `fired_at` | `timestamp with time zone` | não | `now()` |  |  |
| 4 | `checked_at` | `timestamp with time zone` | sim |  |  |  |
| 5 | `status_code` | `integer` | sim |  |  |  |
| 6 | `outcome` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| edge_function_calls_pkey | PRIMARY KEY | `PRIMARY KEY (request_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| edge_function_calls_pkey | btree | request_id | sim | sim |  | `CREATE UNIQUE INDEX edge_function_calls_pkey ON public.edge_function_calls USING btree (request_id)` |
| idx_edge_function_calls_funcao_fired | btree | function_name, fired_at | não | sim |  | `CREATE INDEX idx_edge_function_calls_funcao_fired ON public.edge_function_calls USING btree (function_name, fired_at DESC)` |
| idx_edge_function_calls_pendentes | btree | function_name, fired_at | não | sim | `(checked_at IS NULL)` | `CREATE INDEX idx_edge_function_calls_pendentes ON public.edge_function_calls USING btree (function_name, fired_at DESC) WHERE (checked_at IS NULL)` |


## Policies (RLS)

### `edge_function_calls_admin_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
