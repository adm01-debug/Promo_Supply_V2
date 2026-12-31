# public.fornecedor_usuarios

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `fornecedor_id` | `uuid` | não |  |  |  |
| 4 | `email` | `text` | não |  |  |  |
| 5 | `user_id` | `uuid` | sim |  |  |  |
| 6 | `ativo` | `boolean` | não | `true` |  |  |
| 7 | `convite_hash` | `text` | sim |  |  |  |
| 8 | `convite_expira_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `aceito_em` | `timestamp with time zone` | sim |  |  |  |
| 10 | `convidado_por` | `uuid` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_usuarios_convite_hash_key | UNIQUE | `UNIQUE (convite_hash)` |  |  | sim |
| fornecedor_usuarios_email_check | CHECK | `CHECK (email = lower(btrim(email)) AND email <> ''::text)` |  |  | sim |
| fornecedor_usuarios_fornecedor_id_email_key | UNIQUE | `UNIQUE (fornecedor_id, email)` |  |  | sim |
| fornecedor_usuarios_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| fornecedor_usuarios_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_usuarios_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_usuarios_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_usuarios_convite_hash_key | btree | convite_hash | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_usuarios_convite_hash_key ON public.fornecedor_usuarios USING btree (convite_hash)` |
| fornecedor_usuarios_fornecedor_id_email_key | btree | fornecedor_id, email | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_usuarios_fornecedor_id_email_key ON public.fornecedor_usuarios USING btree (fornecedor_id, email)` |
| fornecedor_usuarios_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_usuarios_pkey ON public.fornecedor_usuarios USING btree (id)` |
| idx_fornecedor_usuarios_email | btree | email | não | sim |  | `CREATE INDEX idx_fornecedor_usuarios_email ON public.fornecedor_usuarios USING btree (email)` |
| idx_fornecedor_usuarios_tenant_id | btree | tenant_id | não | sim |  | `CREATE INDEX idx_fornecedor_usuarios_tenant_id ON public.fornecedor_usuarios USING btree (tenant_id)` |
| idx_fornecedor_usuarios_user_id | btree | user_id | não | sim |  | `CREATE INDEX idx_fornecedor_usuarios_user_id ON public.fornecedor_usuarios USING btree (user_id)` |


## Policies (RLS)

### `fornecedor_usuarios_select_compras`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role))` |
| WITH CHECK |  |

### `fornecedor_usuarios_select_grupo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| guard_fornecedor_usuario_conta | BEFORE | INSERT OR UPDATE | ROW | enabled | public.guard_fornecedor_usuario_conta |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| aceito_em | authenticated | SELECT |
| ativo | authenticated | SELECT |
| convidado_por | authenticated | SELECT |
| convite_expira_em | authenticated | SELECT |
| created_at | authenticated | SELECT |
| email | authenticated | SELECT |
| fornecedor_id | authenticated | SELECT |
| id | authenticated | SELECT |
| tenant_id | authenticated | SELECT |
| user_id | authenticated | SELECT |
