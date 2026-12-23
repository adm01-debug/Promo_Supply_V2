# public.licitacao_lances

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | sim |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `licitacao_id` | `uuid` | sim |  |  |  |
| 3 | `fornecedor_id` | `uuid` | sim |  |  |  |
| 4 | `valor_lance` | `numeric(15,2)` | não |  |  |  |
| 5 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 6 | `tenant_id` | `uuid` | não |  |  | rollback:default_tenant_zero:20261128195000 |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| licitacao_lances_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| licitacao_lances_licitacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (licitacao_id) REFERENCES licitacoes(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| licitacao_lances_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| licitacao_lances_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| licitacao_lances_valor_lance_positivo | CHECK | `CHECK (valor_lance > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_licitacao_lances_fornecedor_id | btree | fornecedor_id | não | sim |  | `CREATE INDEX idx_licitacao_lances_fornecedor_id ON public.licitacao_lances USING btree (fornecedor_id)` |
| idx_licitacao_lances_licitacao_id | btree | licitacao_id | não | sim |  | `CREATE INDEX idx_licitacao_lances_licitacao_id ON public.licitacao_lances USING btree (licitacao_id)` |
| idx_licitacao_lances_tenant_id | btree | tenant_id | não | sim |  | `CREATE INDEX idx_licitacao_lances_tenant_id ON public.licitacao_lances USING btree (tenant_id)` |
| licitacao_lances_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX licitacao_lances_pkey ON public.licitacao_lances USING btree (id)` |


## Policies (RLS)

### `licitacao_lances_escrita_ordem`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |
| WITH CHECK | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |

### `licitacao_lances_select_grupo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `tenant_isolation_licitacao_lances`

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
| a1_guard_licitacao_lance | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public.guard_licitacao_lance |
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |
| tr_update_best_bid | AFTER | INSERT | ROW | enabled | public.update_licitacao_best_bid |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
