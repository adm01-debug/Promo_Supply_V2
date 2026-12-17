# public.comprovantes_fornecedor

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
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `pedido_id` | `uuid` | não |  |  |  |
| 4 | `pagamento_id` | `uuid` | sim |  |  |  |
| 5 | `fornecedor_id` | `uuid` | não |  |  |  |
| 6 | `evento_id` | `uuid` | não |  |  |  |
| 7 | `chave_idempotencia` | `text` | não |  |  |  |
| 8 | `parcela` | `smallint` | não |  |  |  |
| 9 | `total_parcelas` | `smallint` | não |  |  |  |
| 10 | `valor` | `numeric(14,2)` | não |  |  |  |
| 11 | `valor_solicitado` | `numeric(14,2)` | não |  |  |  |
| 12 | `data_pagamento` | `date` | não |  |  |  |
| 13 | `meio` | `text` | não |  |  |  |
| 14 | `pago_em` | `timestamp with time zone` | não |  |  |  |
| 15 | `finance_conta_pagar_id` | `uuid` | não |  |  |  |
| 16 | `finance_transferencia_id` | `uuid` | não |  |  |  |
| 17 | `arquivo_bucket` | `text` | não | `'comprovantes'::text` |  |  |
| 18 | `arquivo_caminho` | `text` | sim |  |  |  |
| 19 | `arquivo_mime` | `text` | sim |  |  |  |
| 20 | `arquivo_bytes` | `bigint` | sim |  |  |  |
| 21 | `arquivo_sha256` | `text` | sim |  |  |  |
| 22 | `arquivo_baixado_em` | `timestamp with time zone` | sim |  |  |  |
| 23 | `arquivo_erro` | `text` | sim |  |  |  |
| 24 | `envio_status` | `text` | não | `'aguardando_arquivo'::text` |  |  |
| 25 | `enviado_em` | `timestamp with time zone` | sim |  |  |  |
| 26 | `enviado_por` | `uuid` | sim |  |  |  |
| 27 | `envio_canal` | `text` | sim |  |  |  |
| 28 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 29 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| comprovantes_fornecedor_chave_idempotencia_key | UNIQUE | `UNIQUE (chave_idempotencia)` |  |  | sim |
| comprovantes_fornecedor_enviado_completo | CHECK | `CHECK (envio_status <> 'enviado'::text OR arquivo_caminho IS NOT NULL AND enviado_em IS NOT NULL AND envio_canal IS NOT NULL)` |  |  | sim |
| comprovantes_fornecedor_envio_canal_check | CHECK | `CHECK (envio_canal IS NULL OR (envio_canal = ANY (ARRAY['zapp_manual'::text, 'zapp_gateway'::text])))` |  |  | sim |
| comprovantes_fornecedor_envio_status_check | CHECK | `CHECK (envio_status = ANY (ARRAY['aguardando_arquivo'::text, 'pendente_envio'::text, 'enviado'::text]))` |  |  | sim |
| comprovantes_fornecedor_evento_id_fkey | FOREIGN KEY | `FOREIGN KEY (evento_id) REFERENCES evento_inbox(evento_id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| comprovantes_fornecedor_evento_id_key | UNIQUE | `UNIQUE (evento_id)` |  |  | sim |
| comprovantes_fornecedor_pagamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (pagamento_id) REFERENCES pagamentos(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| comprovantes_fornecedor_parcela_check | CHECK | `CHECK (parcela >= 1 AND parcela <= 12)` |  |  | sim |
| comprovantes_fornecedor_pedido_id_fkey | FOREIGN KEY | `FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| comprovantes_fornecedor_pendente_tem_arquivo | CHECK | `CHECK (envio_status = 'aguardando_arquivo'::text OR arquivo_caminho IS NOT NULL)` |  |  | sim |
| comprovantes_fornecedor_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| comprovantes_fornecedor_total_parcelas_check | CHECK | `CHECK (total_parcelas >= 1 AND total_parcelas <= 12)` |  |  | sim |
| comprovantes_fornecedor_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |
| comprovantes_fornecedor_valor_solicitado_check | CHECK | `CHECK (valor_solicitado > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| comprovantes_fornecedor_chave_idempotencia_key | btree | chave_idempotencia | sim | sim |  | `CREATE UNIQUE INDEX comprovantes_fornecedor_chave_idempotencia_key ON public.comprovantes_fornecedor USING btree (chave_idempotencia)` |
| comprovantes_fornecedor_evento_id_key | btree | evento_id | sim | sim |  | `CREATE UNIQUE INDEX comprovantes_fornecedor_evento_id_key ON public.comprovantes_fornecedor USING btree (evento_id)` |
| comprovantes_fornecedor_pedido_idx | btree | pedido_id | não | sim |  | `CREATE INDEX comprovantes_fornecedor_pedido_idx ON public.comprovantes_fornecedor USING btree (pedido_id)` |
| comprovantes_fornecedor_pendentes_idx | btree | tenant_id | não | sim | `(envio_status = 'pendente_envio'::text)` | `CREATE INDEX comprovantes_fornecedor_pendentes_idx ON public.comprovantes_fornecedor USING btree (tenant_id) WHERE (envio_status = 'pendente_envio'::text)` |
| comprovantes_fornecedor_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX comprovantes_fornecedor_pkey ON public.comprovantes_fornecedor USING btree (id)` |
| idx_comprovantes_fornecedor_pagamento | btree | pagamento_id | não | sim |  | `CREATE INDEX idx_comprovantes_fornecedor_pagamento ON public.comprovantes_fornecedor USING btree (pagamento_id)` |


## Policies (RLS)

### `comprovantes_fornecedor_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role))` |
| WITH CHECK |  |

### `comprovantes_fornecedor_marcar_enviado`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role))` |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role))` |

### `tenant_isolation_comprovantes_fornecedor`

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
| a0_guard_comprovante_fornecedor_envio | BEFORE | UPDATE | ROW | enabled | public.guard_comprovante_fornecedor_envio |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| enviado_em | authenticated | UPDATE |
| enviado_por | authenticated | UPDATE |
| envio_canal | authenticated | UPDATE |
| envio_status | authenticated | UPDATE |
