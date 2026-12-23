# public.signature_records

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
| 3 | `request_id` | `uuid` | não |  |  |  |
| 4 | `signed_by` | `uuid` | sim |  |  |  |
| 5 | `signer_name` | `text` | sim |  |  |  |
| 6 | `signer_email` | `text` | sim |  |  |  |
| 7 | `signature_png` | `text` | não |  |  |  |
| 8 | `content_sha256` | `text` | não |  |  |  |
| 9 | `ip_address` | `text` | sim |  |  |  |
| 10 | `user_agent` | `text` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| signature_records_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| signature_records_request_id_fkey | FOREIGN KEY | `FOREIGN KEY (request_id) REFERENCES signature_requests(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| signature_records_signed_by_fkey | FOREIGN KEY | `FOREIGN KEY (signed_by) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE SET NULL` | SET NULL | CASCADE | sim |
| signature_records_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| signature_records_um_por_pedido | UNIQUE | `UNIQUE (request_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_signature_records_signed_by | btree | signed_by | não | sim |  | `CREATE INDEX idx_signature_records_signed_by ON public.signature_records USING btree (signed_by)` |
| idx_signature_records_tenant | btree | tenant_id, created_at | não | sim |  | `CREATE INDEX idx_signature_records_tenant ON public.signature_records USING btree (tenant_id, created_at DESC)` |
| signature_records_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX signature_records_pkey ON public.signature_records USING btree (id)` |
| signature_records_um_por_pedido | btree | request_id | sim | sim |  | `CREATE UNIQUE INDEX signature_records_um_por_pedido ON public.signature_records USING btree (request_id)` |


## Policies (RLS)

### `assinatura_leitura_registros`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(( SELECT auth.uid() AS uid) IS NOT NULL)` |
| WITH CHECK |  |

### `tenant_isolation_signature_records`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK | `tenant_in_my_group(tenant_id)` |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
