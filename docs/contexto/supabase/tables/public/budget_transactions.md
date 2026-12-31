# public.budget_transactions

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
| 2 | `cost_center_id` | `uuid` | sim |  |  |  |
| 3 | `type` | `text` | não |  |  |  |
| 4 | `amount` | `numeric(15,2)` | não |  |  |  |
| 5 | `reference_type` | `text` | sim |  |  |  |
| 6 | `reference_id` | `uuid` | sim |  |  |  |
| 7 | `description` | `text` | sim |  |  |  |
| 8 | `created_by` | `uuid` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 10 | `tenant_id` | `uuid` | não |  |  | rollback:default_tenant_zero:20261128195000 |
| 11 | `competencia` | `date` | não | `CURRENT_DATE` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| budget_transactions_cost_center_id_fkey | FOREIGN KEY | `FOREIGN KEY (cost_center_id) REFERENCES cost_centers(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| budget_transactions_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| budget_transactions_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| budget_transactions_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| budget_transactions_type_check | CHECK | `CHECK (type = ANY (ARRAY['commitment'::text, 'actual'::text, 'release'::text, 'adjustment'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| budget_transactions_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX budget_transactions_pkey ON public.budget_transactions USING btree (id)` |
| idx_budget_transactions_cost_center_id | btree | cost_center_id | não | sim |  | `CREATE INDEX idx_budget_transactions_cost_center_id ON public.budget_transactions USING btree (cost_center_id)` |
| idx_budget_transactions_created_by | btree | created_by | não | sim |  | `CREATE INDEX idx_budget_transactions_created_by ON public.budget_transactions USING btree (created_by)` |
| idx_budget_transactions_ref | btree | reference_type, reference_id | não | sim |  | `CREATE INDEX idx_budget_transactions_ref ON public.budget_transactions USING btree (reference_type, reference_id)` |
| idx_budget_transactions_tenant_id | btree | tenant_id | não | sim |  | `CREATE INDEX idx_budget_transactions_tenant_id ON public.budget_transactions USING btree (tenant_id)` |


## Policies (RLS)

### `Budget transactions viewable by finance roles`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role)))` |
| WITH CHECK |  |

### `tenant_isolation_budget_transactions`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK | `tenant_in_my_group(tenant_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |
| tr_budget_transaction_update | AFTER | INSERT | ROW | enabled | public.update_cost_center_budget_totals |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
