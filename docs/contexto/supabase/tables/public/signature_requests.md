# public.signature_requests

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `contract_id` | `uuid` | sim |  |  |  |
| 4 | `document_name` | `text` | não |  |  |  |
| 5 | `document_type` | `text` | não | `'other'::text` |  |  |
| 6 | `status` | `text` | não | `'pending'::text` |  |  |
| 7 | `signer_name` | `text` | sim |  |  |  |
| 8 | `signer_email` | `text` | não |  |  |  |
| 9 | `message` | `text` | sim |  |  |  |
| 10 | `expires_at` | `timestamp with time zone` | não | `(now() + '7 days'::interval)` |  |  |
| 11 | `requested_by` | `uuid` | sim |  |  |  |
| 12 | `signed_at` | `timestamp with time zone` | sim |  |  |  |
| 13 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| signature_requests_contract_id_fkey | FOREIGN KEY | `FOREIGN KEY (contract_id) REFERENCES contracts(id) ON UPDATE CASCADE ON DELETE SET NULL` | SET NULL | CASCADE | sim |
| signature_requests_document_name_check | CHECK | `CHECK (length(btrim(document_name)) > 0)` |  |  | sim |
| signature_requests_document_type_check | CHECK | `CHECK (document_type = ANY (ARRAY['contract'::text, 'order'::text, 'quote'::text, 'other'::text]))` |  |  | sim |
| signature_requests_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| signature_requests_requested_by_fkey | FOREIGN KEY | `FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE SET NULL` | SET NULL | CASCADE | sim |
| signature_requests_signer_email_check | CHECK | `CHECK (POSITION(('@'::text) IN (signer_email)) > 1)` |  |  | sim |
| signature_requests_status_check | CHECK | `CHECK (status = ANY (ARRAY['pending'::text, 'signed'::text, 'rejected'::text, 'expired'::text]))` |  |  | sim |
| signature_requests_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.signature_records | signature_records_request_id_fkey | request_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_signature_requests_contract_id | btree | contract_id | não | sim |  | `CREATE INDEX idx_signature_requests_contract_id ON public.signature_requests USING btree (contract_id)` |
| idx_signature_requests_requested_by | btree | requested_by | não | sim |  | `CREATE INDEX idx_signature_requests_requested_by ON public.signature_requests USING btree (requested_by)` |
| idx_signature_requests_tenant_status | btree | tenant_id, status, created_at | não | sim |  | `CREATE INDEX idx_signature_requests_tenant_status ON public.signature_requests USING btree (tenant_id, status, created_at DESC)` |
| signature_requests_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX signature_requests_pkey ON public.signature_requests USING btree (id)` |


## Policies (RLS)

### `assinatura_atualiza_solicitacao`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((( SELECT auth.uid() AS uid) IS NOT NULL) AND (status = ANY (ARRAY['pending'::text, 'expired'::text])))` |
| WITH CHECK | `((( SELECT auth.uid() AS uid) IS NOT NULL) AND (status = ANY (ARRAY['pending'::text, 'rejected'::text])) AND (signed_at IS NULL))` |

### `assinatura_cria_solicitacao`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((( SELECT auth.uid() AS uid) IS NOT NULL) AND (requested_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (signed_at IS NULL))` |

### `assinatura_leitura_autenticada_requests`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(( SELECT auth.uid() AS uid) IS NOT NULL)` |
| WITH CHECK |  |

### `tenant_isolation_signature_requests`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK | `tenant_in_my_group(tenant_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_signature_requests_touch | BEFORE | UPDATE | ROW | enabled | public.signature_requests_touch |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| contract_id | authenticated | UPDATE |
| expires_at | authenticated | UPDATE |
| message | authenticated | UPDATE |
| status | authenticated | UPDATE |
