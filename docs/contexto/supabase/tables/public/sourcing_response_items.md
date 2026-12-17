# public.sourcing_response_items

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
| 2 | `response_id` | `uuid` | não |  |  |  |
| 3 | `lot_id` | `uuid` | não |  |  |  |
| 4 | `preco_unitario` | `numeric(15,2)` | não |  |  |  |
| 5 | `preco_total` | `numeric(15,2)` | não |  |  |  |
| 6 | `prazo_dias` | `integer` | sim |  |  |  |
| 7 | `validade_dias` | `integer` | sim |  |  |  |
| 8 | `marca` | `text` | sim |  |  |  |
| 9 | `modelo` | `text` | sim |  |  |  |
| 10 | `metadata` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 11 | `tenant_id` | `uuid` | não |  |  | rollback:default_tenant_zero:20261128195000 |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sourcing_response_items_lot_id_fkey | FOREIGN KEY | `FOREIGN KEY (lot_id) REFERENCES sourcing_event_lots(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| sourcing_response_items_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sourcing_response_items_prazo_nonneg | CHECK | `CHECK (prazo_dias IS NULL OR prazo_dias >= 0)` |  |  | sim |
| sourcing_response_items_preco_total_nonneg | CHECK | `CHECK (preco_total >= 0::numeric)` |  |  | sim |
| sourcing_response_items_preco_unitario_nonneg | CHECK | `CHECK (preco_unitario >= 0::numeric)` |  |  | sim |
| sourcing_response_items_response_id_fkey | FOREIGN KEY | `FOREIGN KEY (response_id) REFERENCES sourcing_responses(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| sourcing_response_items_response_id_lot_id_key | UNIQUE | `UNIQUE (response_id, lot_id)` |  |  | sim |
| sourcing_response_items_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| sourcing_response_items_validade_nonneg | CHECK | `CHECK (validade_dias IS NULL OR validade_dias >= 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sourcing_response_items_lot_id | btree | lot_id | não | sim |  | `CREATE INDEX idx_sourcing_response_items_lot_id ON public.sourcing_response_items USING btree (lot_id)` |
| idx_sourcing_response_items_tenant_id | btree | tenant_id | não | sim |  | `CREATE INDEX idx_sourcing_response_items_tenant_id ON public.sourcing_response_items USING btree (tenant_id)` |
| sourcing_response_items_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sourcing_response_items_pkey ON public.sourcing_response_items USING btree (id)` |
| sourcing_response_items_response_id_lot_id_key | btree | response_id, lot_id | sim | sim |  | `CREATE UNIQUE INDEX sourcing_response_items_response_id_lot_id_key ON public.sourcing_response_items USING btree (response_id, lot_id)` |


## Policies (RLS)

### `sourcing_response_items_escrita_ordem`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |
| WITH CHECK | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |

### `sourcing_response_items_select_grupo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `tenant_isolation_sourcing_response_items`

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


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
