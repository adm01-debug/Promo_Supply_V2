# public.pedidos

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
| usada por views | public.mv_dashboard_kpis, public.prazo_aceite_por_fornecedor |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `numero` | `text` | não |  |  |  |
| 3 | `solicitacao_id` | `uuid` | sim |  |  |  |
| 4 | `cotacao_id` | `uuid` | sim |  |  |  |
| 5 | `fornecedor_id` | `uuid` | não |  |  |  |
| 6 | `valor_total` | `numeric(12,2)` | não |  |  |  |
| 7 | `valor_frete` | `numeric(12,2)` | sim | `0` |  |  |
| 8 | `desconto` | `numeric(12,2)` | sim | `0` |  |  |
| 9 | `status` | `text` | não | `'pendente'::text` |  |  |
| 10 | `data_emissao` | `date` | não | `CURRENT_DATE` |  |  |
| 11 | `data_previsao` | `date` | sim |  |  |  |
| 12 | `data_entrega` | `date` | sim |  |  |  |
| 13 | `codigo_rastreamento` | `text` | sim |  |  |  |
| 14 | `transportadora` | `text` | sim |  |  |  |
| 15 | `endereco_entrega` | `text` | sim |  |  |  |
| 16 | `condicao_pagamento` | `text` | sim |  |  |  |
| 17 | `observacoes` | `text` | sim |  |  |  |
| 18 | `comprador_id` | `uuid` | sim |  |  |  |
| 19 | `aprovador_id` | `uuid` | sim |  |  |  |
| 20 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 21 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 22 | `moeda` | `text` | sim | `'BRL'::text` |  |  |
| 23 | `taxa_conversao` | `numeric` | sim | `1.0` |  |  |
| 24 | `organization_id` | `uuid` | sim |  |  |  |
| 25 | `tenant_id` | `uuid` | não |  |  |  |
| 26 | `currency` | `character(3)` | não | `'BRL'::bpchar` |  |  |
| 27 | `producao_inicio_em` | `timestamp with time zone` | sim |  |  | RB-013/B5: de quando conta o prazo de producao. Aceite do fornecedor; se a OC foi paga antes (entrada confirmada pelo Finance), a confirmacao do pagamento. O primeiro marco vale: quem grava use COALESCE. |
| 28 | `producao_inicio_origem` | `text` | sim |  |  | RB-013/B5: aceite_fornecedor \| pagamento_confirmado. |
| 29 | `triagem_ok_em` | `timestamp with time zone` | sim |  |  | Quando o Estoki aprovou a triagem do material desta OC (triagem.ok, evento 22). RN-21/DD-48. |
| 30 | `triagem_resumo` | `jsonb` | sim |  |  | Ultima triagem recebida do Estoki: resultado, liberacao, quantidades e ids da triagem/lote. Prova na OC. |
| 31 | `motivo_cancelamento` | `text` | sim |  |  |  |
| 32 | `coleta_autorizada_em` | `timestamp with time zone` | sim |  |  | Quando Compras liberou a coleta no fornecedor (compra.coleta_autorizada). Gravada por autorizar_coleta_pedido. |
| 33 | `coleta_autorizada_por` | `uuid` | sim |  |  |  |
| 34 | `coleta_tipo` | `text` | sim |  |  |  |
| 35 | `encerrada_em` | `timestamp with time zone` | sim |  |  |  |
| 36 | `encerrada_por` | `uuid` | sim |  |  |  |
| 37 | `encerramento_motivo` | `text` | sim |  |  |  |
| 38 | `quantidade_final` | `numeric` | sim |  |  |  |
| 39 | `valor_devido` | `numeric` | sim |  |  |  |
| 40 | `compra_retrato` | `jsonb` | sim |  |  |  |
| 41 | `quantidade_base` | `numeric` | sim |  |  | Pecas aprovadas pelo Estoque no encerramento, antes de tirar as devolvidas. |
| 42 | `devolvidas_descontadas` | `numeric` | sim |  |  | Pecas aprovadas que voltaram ao fornecedor e ja sairam da conta no encerramento. |
| 43 | `valor_encerramento` | `numeric` | sim |  |  | Devido pelas pecas no encerramento, antes dos descontos das ocorrencias; valor_devido e o liquido. |
| 44 | `encerramento_triagens` | `jsonb` | sim |  |  | As triagens que valiam no encerramento. Aprovacao que chega depois nao muda a conta. |
| 45 | `arquivado_em` | `timestamp with time zone` | sim |  |  | Quando o pedido foi arquivado. Nulo = na lista padrao. Arquivar nao apaga registro. |
| 46 | `arquivado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedidos_aprovador_id_fkey | FOREIGN KEY | `FOREIGN KEY (aprovador_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_coleta_tipo_check | CHECK | `CHECK (coleta_tipo IS NULL OR (coleta_tipo = ANY (ARRAY['interna'::text, 'externa'::text])))` |  |  | sim |
| pedidos_comprador_id_fkey | FOREIGN KEY | `FOREIGN KEY (comprador_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_cotacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (cotacao_id) REFERENCES cotacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_currency_fkey | FOREIGN KEY | `FOREIGN KEY (currency) REFERENCES currencies(code) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_desconto_nao_negativo | CHECK | `CHECK (desconto >= 0::numeric)` |  |  | sim |
| pedidos_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_organization_id_fkey | FOREIGN KEY | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pedidos_producao_inicio_origem_check | CHECK | `CHECK (producao_inicio_origem IS NULL OR (producao_inicio_origem = ANY (ARRAY['aceite_fornecedor'::text, 'pagamento_confirmado'::text])))` |  |  | sim |
| pedidos_solicitacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'aprovado'::text, 'enviado'::text, 'em_transito'::text, 'entregue'::text, 'parcial'::text, 'cancelado'::text]))` |  |  | sim |
| pedidos_taxa_conversao_positiva | CHECK | `CHECK (taxa_conversao > 0::numeric)` |  |  | sim |
| pedidos_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedidos_valor_frete_nao_negativo | CHECK | `CHECK (valor_frete >= 0::numeric)` |  |  | sim |
| pedidos_valor_total_nao_negativo | CHECK | `CHECK (valor_total >= 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.comprovantes_fornecedor | comprovantes_fornecedor_pedido_id_fkey | pedido_id | RESTRICT |
| public.contract_penalties | contract_penalties_pedido_id_fkey | pedido_id | RESTRICT |
| public.devolucoes | devolucoes_pedido_id_fkey | pedido_id | SET NULL |
| public.fiscal_documents | fiscal_documents_pedido_id_fkey | pedido_id | RESTRICT |
| public.pagamentos | pagamentos_pedido_id_fkey | pedido_id | RESTRICT |
| public.pedido_itens | pedido_itens_pedido_id_fkey | pedido_id | CASCADE |
| public.pedido_ocorrencias | pedido_ocorrencias_pedido_id_fkey | pedido_id | RESTRICT |
| public.receiving_checklists | receiving_checklists_pedido_id_fkey | pedido_id | RESTRICT |
| public.repurchase_suggestions | repurchase_suggestions_ultimo_pedido_id_fkey | ultimo_pedido_id | RESTRICT |
| public.sourcing_awards | sourcing_awards_pedido_id_fkey | pedido_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pedidos_abertos | btree | organization_id, created_at | não | sim | `(arquivado_em IS NULL)` | `CREATE INDEX idx_pedidos_abertos ON public.pedidos USING btree (organization_id, created_at DESC) WHERE (arquivado_em IS NULL)` |
| idx_pedidos_aprovador_id | btree | aprovador_id | não | sim |  | `CREATE INDEX idx_pedidos_aprovador_id ON public.pedidos USING btree (aprovador_id)` |
| idx_pedidos_comprador_id | btree | comprador_id | não | sim |  | `CREATE INDEX idx_pedidos_comprador_id ON public.pedidos USING btree (comprador_id)` |
| idx_pedidos_cotacao_id | btree | cotacao_id | não | sim |  | `CREATE INDEX idx_pedidos_cotacao_id ON public.pedidos USING btree (cotacao_id)` |
| idx_pedidos_currency | btree | currency | não | sim |  | `CREATE INDEX idx_pedidos_currency ON public.pedidos USING btree (currency)` |
| idx_pedidos_dashboard | btree | status, data_emissao | não | sim |  | `CREATE INDEX idx_pedidos_dashboard ON public.pedidos USING btree (status, data_emissao)` |
| idx_pedidos_data | btree | data_emissao | não | sim |  | `CREATE INDEX idx_pedidos_data ON public.pedidos USING btree (data_emissao DESC)` |
| idx_pedidos_fornecedor_created | btree | fornecedor_id, created_at | não | sim |  | `CREATE INDEX idx_pedidos_fornecedor_created ON public.pedidos USING btree (fornecedor_id, created_at DESC)` |
| idx_pedidos_org_status_created | btree | organization_id, status, created_at | não | sim |  | `CREATE INDEX idx_pedidos_org_status_created ON public.pedidos USING btree (organization_id, status, created_at DESC)` |
| idx_pedidos_solicitacao_id | btree | solicitacao_id | não | sim |  | `CREATE INDEX idx_pedidos_solicitacao_id ON public.pedidos USING btree (solicitacao_id)` |
| idx_pedidos_tenant_status | btree | tenant_id, status | não | sim |  | `CREATE INDEX idx_pedidos_tenant_status ON public.pedidos USING btree (tenant_id, status)` |
| pedidos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pedidos_pkey ON public.pedidos USING btree (id)` |
| uq_pedidos_tenant_numero | btree | tenant_id, numero | sim | sim |  | `CREATE UNIQUE INDEX uq_pedidos_tenant_numero ON public.pedidos USING btree (tenant_id, numero)` |


## Policies (RLS)

### `Buyers coordinators admins can manage orders`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role)))` |
| WITH CHECK | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role)))` |

### `Role-restricted order access`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role)))` |
| WITH CHECK |  |

### `tenant_isolation_pedidos`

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
| a1_guard_pedido_cancelamento_exige_motivo | BEFORE | UPDATE | ROW | enabled | public.guard_pedido_cancelamento_exige_motivo |
| a1_guard_pedido_exclusao_por_status | BEFORE | DELETE | ROW | enabled | public.guard_pedido_exclusao_por_status |
| a1_guard_pedido_exige_solicitacao_aprovada | BEFORE | INSERT | ROW | enabled | public.guard_pedido_exige_solicitacao_aprovada |
| a1_guard_pedido_triagem_do_estoki | BEFORE | INSERT OR UPDATE | ROW | enabled | public.guard_pedido_triagem_do_estoki |
| a2_publica_compra_emitida | AFTER | INSERT OR UPDATE | ROW | enabled | public.publicar_compra_emitida |
| a3_compra_cancelada_encerra | AFTER | UPDATE | ROW | enabled | public.compra_cancelada_encerra |
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |
| trg_assign_numero_sequencial | BEFORE | INSERT | ROW | enabled | public.assign_numero_sequencial |
| trg_auto_create_pagamento_on_delivery | AFTER | UPDATE | ROW | enabled | public.auto_create_pagamento_on_delivery |
| trg_auto_penalty_on_late_delivery | AFTER | UPDATE | ROW | enabled | public.auto_calculate_delivery_penalty |
| trg_auto_update_supplier_score | AFTER | UPDATE | ROW | enabled | public.auto_update_supplier_score_on_delivery |
| trg_orcamento_pedidos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.orcamento_ao_mudar |
| trg_pedido_created_status | AFTER | INSERT | ROW | enabled | public.auto_transition_solicitacao_on_pedido_created |
| trg_pedido_entregue_status | AFTER | UPDATE | ROW | enabled | public.trg_pedido_entregue_transition |
| trg_pedidos_autor_arquivamento | BEFORE | INSERT OR UPDATE | ROW | enabled | public.registrar_autor_do_arquivamento |
| trg_update_pedidos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_update_saldo_on_pedido | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.trigger_update_saldo_on_pedido |
| validate_pedido_status | BEFORE | UPDATE | ROW | enabled | public.validate_pedido_status_transition |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
