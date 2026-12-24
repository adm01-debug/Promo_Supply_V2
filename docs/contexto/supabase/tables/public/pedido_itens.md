# public.pedido_itens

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
| 2 | `pedido_id` | `uuid` | não |  |  |  |
| 3 | `produto_id` | `uuid` | sim |  |  |  |
| 4 | `descricao` | `text` | não |  |  |  |
| 5 | `quantidade` | `integer` | não | `1` |  |  |
| 6 | `unidade` | `text` | sim | `'un'::text` |  |  |
| 7 | `valor_unitario` | `numeric(12,2)` | não |  |  |  |
| 8 | `valor_total` | `numeric(12,2)` | não |  |  |  |
| 9 | `quantidade_recebida` | `integer` | sim | `0` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `tenant_id` | `uuid` | não |  |  |  |
| 12 | `unspsc_code` | `text` | sim |  |  |  |
| 13 | `status_producao` | `status_producao_enum` | sim | `'pendente'::status_producao_enum` |  |  |
| 14 | `data_previsao_producao` | `timestamp with time zone` | sim |  |  |  |
| 15 | `pim_product_id` | `uuid` | sim |  |  |  |
| 16 | `pim_variant_id` | `uuid` | sim |  |  |  |
| 17 | `codigo_fornecedor` | `text` | sim |  |  |  |
| 18 | `ncm` | `text` | sim |  |  |  |
| 19 | `ipi_rate` | `numeric(8,4)` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedido_itens_pedido_id_fkey | FOREIGN KEY | `FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| pedido_itens_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pedido_itens_produto_id_fkey | FOREIGN KEY | `FOREIGN KEY (produto_id) REFERENCES produtos(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedido_itens_quantidade_positiva | CHECK | `CHECK (quantidade > 0)` |  |  | sim |
| pedido_itens_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedido_itens_total_bate_com_unitario | CHECK | `CHECK (round(valor_total::numeric, 2) = round(quantidade::numeric * valor_unitario, 2))` |  |  | sim |
| pedido_itens_unspsc_code_fkey | FOREIGN KEY | `FOREIGN KEY (unspsc_code) REFERENCES unspsc_codes(code) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedido_itens_valor_total_nao_negativo | CHECK | `CHECK (valor_total >= 0::numeric)` |  |  | sim |
| pedido_itens_valor_unitario_nao_negativo | CHECK | `CHECK (valor_unitario >= 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.devolucao_itens | devolucao_itens_pedido_item_id_fkey | pedido_item_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pedido_itens_pedido_id | btree | pedido_id | não | sim |  | `CREATE INDEX idx_pedido_itens_pedido_id ON public.pedido_itens USING btree (pedido_id)` |
| idx_pedido_itens_pim_product_id | btree | pim_product_id | não | sim |  | `CREATE INDEX idx_pedido_itens_pim_product_id ON public.pedido_itens USING btree (pim_product_id)` |
| idx_pedido_itens_produto_id | btree | produto_id | não | sim |  | `CREATE INDEX idx_pedido_itens_produto_id ON public.pedido_itens USING btree (produto_id)` |
| idx_pedido_itens_tenant | btree | tenant_id | não | sim |  | `CREATE INDEX idx_pedido_itens_tenant ON public.pedido_itens USING btree (tenant_id)` |
| idx_pedido_itens_unspsc | btree | unspsc_code | não | sim |  | `CREATE INDEX idx_pedido_itens_unspsc ON public.pedido_itens USING btree (unspsc_code)` |
| pedido_itens_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pedido_itens_pkey ON public.pedido_itens USING btree (id)` |


## Policies (RLS)

### `Buyers coordinators admins can manage order items`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role))` |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role))` |

### `Role-restricted order items access`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role))` |
| WITH CHECK |  |

### `tenant_isolation_pedido_itens`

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
| a1_guard_pedido_item_congelado | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public.guard_pedido_item_congelado |
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
