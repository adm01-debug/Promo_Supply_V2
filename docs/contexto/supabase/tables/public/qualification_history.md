# public.qualification_history

> Trilha de mudancas de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `fornecedor_id` | `uuid` | não |  |  |  |
| 3 | `action_type` | `text` | não |  |  |  |
| 4 | `description` | `text` | sim |  |  |  |
| 5 | `old_value` | `text` | sim |  |  |  |
| 6 | `new_value` | `text` | sim |  |  |  |
| 7 | `performed_by` | `uuid` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| qualification_history_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| qualification_history_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_qualification_history_created_at | btree | created_at | não | sim |  | `CREATE INDEX idx_qualification_history_created_at ON public.qualification_history USING btree (created_at DESC)` |
| idx_qualification_history_fornecedor_id | btree | fornecedor_id | não | sim |  | `CREATE INDEX idx_qualification_history_fornecedor_id ON public.qualification_history USING btree (fornecedor_id)` |
| qualification_history_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX qualification_history_pkey ON public.qualification_history USING btree (id)` |


## Policies (RLS)

### `Role-restricted qualification history insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role)) AND (performed_by = ( SELECT auth.uid() AS uid)))` |

### `Role-restricted qualification history select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role))` |
| WITH CHECK |  |

### `tenant_isolation_qualification_history`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM fornecedores f   WHERE ((f.id = qualification_history.fornecedor_id) AND tenant_in_my_group(f.tenant_id))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM fornecedores f   WHERE ((f.id = qualification_history.fornecedor_id) AND tenant_in_my_group(f.tenant_id))))` |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
