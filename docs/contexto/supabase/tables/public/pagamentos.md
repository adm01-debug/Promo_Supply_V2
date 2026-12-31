# public.pagamentos

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | sim |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `numero` | `text` | não |  |  |  |
| 3 | `pedido_id` | `uuid` | sim |  |  |  |
| 4 | `fornecedor_id` | `uuid` | não |  |  |  |
| 5 | `valor` | `numeric(12,2)` | não |  |  |  |
| 6 | `valor_pago` | `numeric(12,2)` | sim | `0` |  |  |
| 7 | `status` | `text` | não | `'pendente'::text` |  |  |
| 8 | `data_vencimento` | `date` | não |  |  |  |
| 9 | `data_pagamento` | `date` | sim |  |  |  |
| 10 | `forma_pagamento` | `text` | sim |  |  |  |
| 11 | `dados_bancarios` | `jsonb` | sim |  |  |  |
| 12 | `numero_nf` | `text` | sim |  |  |  |
| 13 | `chave_nf` | `text` | sim |  |  |  |
| 14 | `aprovador_id` | `uuid` | sim |  |  |  |
| 15 | `data_aprovacao` | `timestamp with time zone` | sim |  |  |  |
| 16 | `observacoes` | `text` | sim |  |  |  |
| 17 | `comprovante_url` | `text` | sim |  |  |  |
| 18 | `created_by` | `uuid` | sim |  |  |  |
| 19 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 20 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 21 | `organization_id` | `uuid` | sim |  |  |  |
| 22 | `cost_center_id` | `uuid` | sim |  |  |  |
| 23 | `tenant_id` | `uuid` | não |  |  |  |
| 24 | `data_agendamento` | `date` | sim |  |  | Data escolhida pelo financeiro ao agendar o pagamento (status agendado). data_pagamento continua sendo a data efetiva do pagamento. |
| 25 | `parcela` | `smallint` | sim |  |  |  |
| 26 | `gatilho` | `text` | sim |  |  | RB-008: quando a parcela pode ser paga. entrada \| triagem_aprovada (saldo do fabricado, DD-48) \| recebimento_conferido (liso) \| coleta_liberada (gravacao externa). |
| 27 | `percentual` | `numeric(5,2)` | sim |  |  |  |
| 28 | `prioridade` | `text` | sim |  |  |  |
| 29 | `banco_pagador` | `text` | sim |  |  |  |
| 30 | `idempotency_key` | `text` | sim |  |  | RB-008: <pedido_id>:<parcela>. Preenchida = parcela ja pedida ao Finance; so o Finance (service_role) altera. |
| 31 | `parcela_retida_em` | `timestamp with time zone` | sim |  |  | Quando a parcela foi retida por ocorrencia de fornecedor aberta na OC (RN-34). NULL = sem retencao. O status da parcela nao muda. |
| 32 | `valor_antes_do_encerramento` | `numeric` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamentos_aprovador_id_fkey | FOREIGN KEY | `FOREIGN KEY (aprovador_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_cost_center_id_fkey | FOREIGN KEY | `FOREIGN KEY (cost_center_id) REFERENCES cost_centers(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_forma_pagamento_check | CHECK | `CHECK (forma_pagamento = ANY (ARRAY['boleto'::text, 'pix'::text, 'transferencia'::text, 'cartao'::text, 'cheque'::text]))` |  |  | sim |
| pagamentos_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_gatilho_check | CHECK | `CHECK (gatilho IS NULL OR (gatilho = ANY (ARRAY['entrada'::text, 'triagem_aprovada'::text, 'recebimento_conferido'::text, 'coleta_liberada'::text])))` |  |  | sim |
| pagamentos_organization_id_fkey | FOREIGN KEY | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_parcela_check | CHECK | `CHECK (parcela IS NULL OR parcela >= 1 AND parcela <= 12)` |  |  | sim |
| pagamentos_pedido_id_fkey | FOREIGN KEY | `FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pagamentos_percentual_check | CHECK | `CHECK (percentual IS NULL OR percentual > 0::numeric AND percentual <= 100::numeric)` |  |  | sim |
| pagamentos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pagamentos_prioridade_check | CHECK | `CHECK (prioridade IS NULL OR (prioridade = ANY (ARRAY['urgente'::text, 'diaria'::text])))` |  |  | sim |
| pagamentos_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'aprovado'::text, 'agendado'::text, 'pago'::text, 'parcial'::text, 'cancelado'::text, 'atrasado'::text]))` |  |  | sim |
| pagamentos_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.comprovantes_fornecedor | comprovantes_fornecedor_pagamento_id_fkey | pagamento_id | RESTRICT |
| public.contract_penalties | contract_penalties_pagamento_id_fkey | pagamento_id | RESTRICT |
| public.creditos_fornecedor | creditos_fornecedor_utilizado_em_pagamento_id_fkey | utilizado_em_pagamento_id | SET NULL |
| public.payment_history | payment_history_pagamento_id_fkey | pagamento_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pagamentos_aprovador_id | btree | aprovador_id | não | sim |  | `CREATE INDEX idx_pagamentos_aprovador_id ON public.pagamentos USING btree (aprovador_id)` |
| idx_pagamentos_cost_center_id | btree | cost_center_id | não | sim |  | `CREATE INDEX idx_pagamentos_cost_center_id ON public.pagamentos USING btree (cost_center_id)` |
| idx_pagamentos_created_by | btree | created_by | não | sim |  | `CREATE INDEX idx_pagamentos_created_by ON public.pagamentos USING btree (created_by)` |
| idx_pagamentos_dashboard | btree | status, created_at | não | sim |  | `CREATE INDEX idx_pagamentos_dashboard ON public.pagamentos USING btree (status, created_at)` |
| idx_pagamentos_fornecedor | btree | fornecedor_id | não | sim |  | `CREATE INDEX idx_pagamentos_fornecedor ON public.pagamentos USING btree (fornecedor_id)` |
| idx_pagamentos_org_status_due | btree | organization_id, status, data_vencimento | não | sim |  | `CREATE INDEX idx_pagamentos_org_status_due ON public.pagamentos USING btree (organization_id, status, data_vencimento)` |
| idx_pagamentos_pedido_id | btree | pedido_id | não | sim |  | `CREATE INDEX idx_pagamentos_pedido_id ON public.pagamentos USING btree (pedido_id)` |
| idx_pagamentos_vencimento_status | btree | data_vencimento, status | não | sim |  | `CREATE INDEX idx_pagamentos_vencimento_status ON public.pagamentos USING btree (data_vencimento, status)` |
| pagamentos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pagamentos_pkey ON public.pagamentos USING btree (id)` |
| uq_pagamentos_idempotency_key | btree | idempotency_key | sim | sim | `(idempotency_key IS NOT NULL)` | `CREATE UNIQUE INDEX uq_pagamentos_idempotency_key ON public.pagamentos USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL)` |
| uq_pagamentos_pedido_parcela | btree | pedido_id, parcela | sim | sim | `(parcela IS NOT NULL)` | `CREATE UNIQUE INDEX uq_pagamentos_pedido_parcela ON public.pagamentos USING btree (pedido_id, parcela) WHERE (parcela IS NOT NULL)` |
| uq_pagamentos_tenant_numero | btree | tenant_id, numero | sim | sim |  | `CREATE UNIQUE INDEX uq_pagamentos_tenant_numero ON public.pagamentos USING btree (tenant_id, numero)` |


## Policies (RLS)

### `Finance and admin can view payments`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role)))` |
| WITH CHECK |  |

### `Finance can manage payments`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |
| WITH CHECK | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |

### `pagamentos_select_comprador`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role)` |
| WITH CHECK |  |

### `tenant_isolation_pagamentos`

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
| a0_guard_pagamento_supply_so_pede | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public.guard_pagamento_supply_so_pede |
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |
| trg_assign_numero_sequencial | BEFORE | INSERT | ROW | enabled | public.assign_numero_sequencial |
| trg_audit_pagamentos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.audit_pagamento_changes |
| trg_orcamento_pagamentos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.orcamento_ao_mudar |
| trg_update_pagamentos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_update_saldo_on_pagamento | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.trigger_update_saldo_on_pagamento |
| trg_validate_pagamento_status | BEFORE | UPDATE | ROW | enabled | public.validate_pagamento_status_transition |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
