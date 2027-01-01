# public.solicitacoes

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 9 |
| realtime (publication) | sim |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `numero` | `text` | não |  |  |  |
| 3 | `titulo` | `text` | não |  |  |  |
| 4 | `descricao` | `text` | sim |  |  |  |
| 5 | `tipo` | `text` | não | `'material'::text` |  |  |
| 6 | `status` | `text` | não | `'pendente'::text` |  |  |
| 7 | `prioridade` | `text` | não | `'media'::text` |  |  |
| 8 | `valor_estimado` | `numeric(12,2)` | sim |  |  |  |
| 9 | `valor_aprovado` | `numeric(12,2)` | sim |  |  |  |
| 10 | `quantidade` | `integer` | não | `1` |  |  |
| 11 | `unidade` | `text` | sim | `'un'::text` |  |  |
| 12 | `data_necessidade` | `date` | sim |  |  |  |
| 13 | `data_aprovacao` | `timestamp with time zone` | sim |  |  |  |
| 14 | `data_conclusao` | `timestamp with time zone` | sim |  |  |  |
| 15 | `solicitante_id` | `uuid` | sim |  |  |  |
| 16 | `aprovador_id` | `uuid` | sim |  |  |  |
| 17 | `fornecedor_id` | `uuid` | sim |  |  |  |
| 18 | `categoria_id` | `uuid` | sim |  |  |  |
| 19 | `departamento` | `text` | sim |  |  |  |
| 20 | `centro_custo` | `text` | sim |  |  |  |
| 21 | `justificativa` | `text` | sim |  |  |  |
| 22 | `observacoes` | `text` | sim |  |  |  |
| 23 | `anexos` | `jsonb` | sim | `'[]'::jsonb` |  |  |
| 24 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 25 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 26 | `organization_id` | `uuid` | sim |  |  |  |
| 27 | `cost_center_id` | `uuid` | sim |  |  |  |
| 28 | `tenant_id` | `uuid` | não |  |  |  |
| 29 | `produto_id` | `uuid` | sim |  |  |  |
| 30 | `pim_product_id` | `uuid` | sim |  |  |  |
| 31 | `pim_variant_id` | `uuid` | sim |  |  |  |
| 32 | `external_ref` | `text` | sim |  |  | Chave de idempotencia da origem externa (ex.: service_orders.id do Promo Design). |
| 33 | `triagem_motivo` | `text` | sim |  |  | Motivo de a solicitacao precisar de decisao humana antes de seguir (ex.: pedido externo sem valor). Nulo = fluxo normal. |
| 34 | `triagem_em` | `timestamp with time zone` | sim |  |  | Quando a solicitacao entrou na fila de triagem (triagem_motivo preenchido). |
| 35 | `origem_sistema` | `text` | sim |  |  | De onde veio a demanda (receive-os-sync): promo_design (O.S. fechada) \| promo_champions (pedido aprovado). Null = solicitacao manual ou anterior a 13/12/2026. |
| 36 | `champions_pedido_id` | `uuid` | sim |  |  | Champions orders.id. Viaja ate compra.emitida (ids.champions_pedido_id) e triagem.ok. |
| 37 | `champions_item_id` | `uuid` | sim |  |  | Champions order_items.id (o mesmo valor do external_ref quando a origem e o Champions). |
| 38 | `produto_sku` | `text` | sim |  |  | SKU do Promo Gifts V4 (produto ou variante) vindo do pedido (payload.produto_sku do receive-os-sync). Sai em compra.emitida como dados.itens[].sku. Null = nao veio. |
| 39 | `grupo_producao` | `text` | sim |  |  | Grupo de producao do item (MANUAL P18): pronta_entrega_liso \| fabricado_liso \| fabricado_personalizado \| gravacao_externa. Null = legado (solicitacao anterior a 21/12/2026) ou origem que ainda nao manda o grupo (Champions, RB-053). |
| 40 | `grupo_material` | `text` | sim |  |  | Grupo de material do catalogo do Promo Gifts V4 (madeira, metais, tecidos, plastico flexivel/rigido, vidro, porcelana). Decide a sobra de +3% (vidro/porcelana) em vez de +2%. Null = nao veio. |
| 41 | `quantidade_compra` | `integer` | sim |  |  | Quantidade a comprar = quantidade vendida + sobra de perdas (2%, ou 3% em vidro/porcelana, minimo 1 peca a mais quando ha gravacao). Calculada por tg_solicitacao_quantidade_compra; valor diferente da vendida significa quantidade fixada pelo comprador. |
| 42 | `vendedor_nome` | `text` | sim |  |  | Nome do vendedor que fechou o pedido (RB-071; Promo Champions). |
| 43 | `vendedor_email` | `text` | sim |  |  | E-mail do vendedor em minusculas (RB-071; Promo Champions). |
| 44 | `personalizacao` | `jsonb` | sim |  |  | Personalizacao estruturada do item (RB-071): tecnica, cor, local, quantidade_personalizada, gravacoes[]. |
| 45 | `papel_compra` | `text` | não | `'principal'::text` |  | O que se compra para o item do pedido: principal (o produto) ou gravacao (so a gravacao feita fora, com o produto liso comprado a parte). |
| 46 | `arquivado_em` | `timestamp with time zone` | sim |  |  | Quando a solicitacao foi arquivada. Nulo = na lista padrao. Arquivar nao apaga registro. |
| 47 | `arquivado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| solicitacoes_aprovador_id_fkey | FOREIGN KEY | `FOREIGN KEY (aprovador_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_categoria_id_fkey | FOREIGN KEY | `FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_cost_center_id_fkey | FOREIGN KEY | `FOREIGN KEY (cost_center_id) REFERENCES cost_centers(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_grupo_producao_check | CHECK | `CHECK (grupo_producao IS NULL OR (grupo_producao = ANY (ARRAY['pronta_entrega_liso'::text, 'fabricado_liso'::text, 'fabricado_personalizado'::text, 'gravacao_externa'::text])))` |  |  | sim |
| solicitacoes_organization_id_fkey | FOREIGN KEY | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_origem_sistema_check | CHECK | `CHECK (origem_sistema IS NULL OR (origem_sistema = ANY (ARRAY['promo_design'::text, 'promo_champions'::text])))` |  |  | sim |
| solicitacoes_papel_compra_check | CHECK | `CHECK (papel_compra = ANY (ARRAY['principal'::text, 'gravacao'::text]))` |  |  | sim |
| solicitacoes_personalizacao_objeto | CHECK | `CHECK (personalizacao IS NULL OR jsonb_typeof(personalizacao) = 'object'::text)` |  |  | sim |
| solicitacoes_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| solicitacoes_prioridade_check | CHECK | `CHECK (prioridade = ANY (ARRAY['baixa'::text, 'media'::text, 'alta'::text, 'urgente'::text]))` |  |  | sim |
| solicitacoes_produto_id_fkey | FOREIGN KEY | `FOREIGN KEY (produto_id) REFERENCES produtos(id) ON UPDATE CASCADE ON DELETE SET NULL` | SET NULL | CASCADE | sim |
| solicitacoes_quantidade_compra_check | CHECK | `CHECK (quantidade_compra IS NULL OR quantidade_compra > 0)` |  |  | sim |
| solicitacoes_solicitante_id_fkey | FOREIGN KEY | `FOREIGN KEY (solicitante_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'em_cotacao'::text, 'aprovada'::text, 'rejeitada'::text, 'em_andamento'::text, 'concluida'::text, 'cancelada'::text]))` |  |  | sim |
| solicitacoes_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| solicitacoes_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['material'::text, 'servico'::text, 'equipamento'::text, 'urgente'::text, 'contrato'::text]))` |  |  | sim |
| solicitacoes_vendedor_email_formato | CHECK | `CHECK (vendedor_email IS NULL OR POSITION(('@'::text) IN (vendedor_email)) > 1)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.approval_history | approval_history_solicitacao_id_fkey | solicitacao_id | SET NULL |
| public.approval_workflows | approval_workflows_solicitacao_id_fkey | solicitacao_id | CASCADE |
| public.cotacoes | cotacoes_solicitacao_id_fkey | solicitacao_id | RESTRICT |
| public.negotiation_analyses | negotiation_analyses_solicitacao_id_fkey | solicitacao_id | RESTRICT |
| public.pedidos | pedidos_solicitacao_id_fkey | solicitacao_id | RESTRICT |
| public.punchout_sessions | punchout_sessions_created_solicitacao_id_fkey | created_solicitacao_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_solicitacoes_abertas | btree | organization_id, created_at | não | sim | `(arquivado_em IS NULL)` | `CREATE INDEX idx_solicitacoes_abertas ON public.solicitacoes USING btree (organization_id, created_at DESC) WHERE (arquivado_em IS NULL)` |
| idx_solicitacoes_aprovador | btree | aprovador_id | não | sim |  | `CREATE INDEX idx_solicitacoes_aprovador ON public.solicitacoes USING btree (aprovador_id)` |
| idx_solicitacoes_categoria_id | btree | categoria_id | não | sim |  | `CREATE INDEX idx_solicitacoes_categoria_id ON public.solicitacoes USING btree (categoria_id)` |
| idx_solicitacoes_cost_center | btree | cost_center_id | não | sim |  | `CREATE INDEX idx_solicitacoes_cost_center ON public.solicitacoes USING btree (cost_center_id)` |
| idx_solicitacoes_dashboard | btree | status, created_at | não | sim |  | `CREATE INDEX idx_solicitacoes_dashboard ON public.solicitacoes USING btree (status, created_at)` |
| idx_solicitacoes_data | btree | created_at | não | sim |  | `CREATE INDEX idx_solicitacoes_data ON public.solicitacoes USING btree (created_at DESC)` |
| idx_solicitacoes_external_ref | btree | external_ref | sim | sim | `(external_ref IS NOT NULL)` | `CREATE UNIQUE INDEX idx_solicitacoes_external_ref ON public.solicitacoes USING btree (external_ref) WHERE (external_ref IS NOT NULL)` |
| idx_solicitacoes_fornecedor_id | btree | fornecedor_id | não | sim |  | `CREATE INDEX idx_solicitacoes_fornecedor_id ON public.solicitacoes USING btree (fornecedor_id)` |
| idx_solicitacoes_org_status_created | btree | organization_id, status, created_at | não | sim |  | `CREATE INDEX idx_solicitacoes_org_status_created ON public.solicitacoes USING btree (organization_id, status, created_at DESC)` |
| idx_solicitacoes_pim_product_id | btree | pim_product_id | não | sim |  | `CREATE INDEX idx_solicitacoes_pim_product_id ON public.solicitacoes USING btree (pim_product_id)` |
| idx_solicitacoes_produto_id | btree | produto_id | não | sim |  | `CREATE INDEX idx_solicitacoes_produto_id ON public.solicitacoes USING btree (produto_id)` |
| idx_solicitacoes_solicitante | btree | solicitante_id | não | sim |  | `CREATE INDEX idx_solicitacoes_solicitante ON public.solicitacoes USING btree (solicitante_id)` |
| idx_solicitacoes_tenant_priority | btree | tenant_id, prioridade | não | sim |  | `CREATE INDEX idx_solicitacoes_tenant_priority ON public.solicitacoes USING btree (tenant_id, prioridade)` |
| idx_solicitacoes_vendedor_email | btree | vendedor_email | não | sim | `(vendedor_email IS NOT NULL)` | `CREATE INDEX idx_solicitacoes_vendedor_email ON public.solicitacoes USING btree (vendedor_email) WHERE (vendedor_email IS NOT NULL)` |
| solicitacoes_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX solicitacoes_pkey ON public.solicitacoes USING btree (id)` |
| uq_solicitacoes_item_papel | btree | champions_item_id, papel_compra | sim | sim | `(champions_item_id IS NOT NULL)` | `CREATE UNIQUE INDEX uq_solicitacoes_item_papel ON public.solicitacoes USING btree (champions_item_id, papel_compra) WHERE (champions_item_id IS NOT NULL)` |
| uq_solicitacoes_tenant_numero | btree | tenant_id, numero | sim | sim |  | `CREATE UNIQUE INDEX uq_solicitacoes_tenant_numero ON public.solicitacoes USING btree (tenant_id, numero)` |


## Policies (RLS)

### `Only admins can delete requests`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | public |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |

### `Tenant isolation for solicitacoes`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(organization_id IN ( SELECT user_organizations.organization_id    FROM user_organizations   WHERE (user_organizations.user_id = ( SELECT auth.uid() AS uid))))` |
| WITH CHECK |  |

### `Users can create requests`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | public |
| USING |  |
| WITH CHECK | `(( SELECT auth.uid() AS uid) = solicitante_id)` |

### `Users can view their own requests`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `((( SELECT auth.uid() AS uid) = solicitante_id) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role))` |
| WITH CHECK |  |

### `solicitacoes_select_grupo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `solicitacoes_update_admin_coord`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role))` |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role))` |

### `solicitacoes_update_comprador_gera_ordem`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) AND (status = 'aprovada'::text))` |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) AND (status = 'em_andamento'::text))` |

### `solicitacoes_update_proprias_nao_aprovadas`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((solicitante_id = ( SELECT auth.uid() AS uid)) AND (status = ANY (ARRAY['pendente'::text, 'rejeitada'::text])))` |
| WITH CHECK | `((solicitante_id = ( SELECT auth.uid() AS uid)) AND (status = ANY (ARRAY['pendente'::text, 'cancelada'::text])))` |

### `tenant_isolation_solicitacoes`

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
| a0_guard_solicitacao_escrita | BEFORE | INSERT OR UPDATE | ROW | enabled | public.guard_solicitacao_escrita |
| a_fill_tenant_id | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_profile |
| b0_recalcular_ao_informar_valor | BEFORE | UPDATE | ROW | enabled | public.recalcular_solicitacao_ao_informar_valor |
| guard_solicitacao_exige_orcamento | BEFORE | INSERT OR UPDATE | ROW | enabled | public.guard_solicitacao_exige_orcamento |
| trg_assign_numero_sequencial | BEFORE | INSERT | ROW | enabled | public.assign_numero_sequencial |
| trg_auto_approve_low_value | BEFORE | INSERT | ROW | enabled | public.auto_approve_low_value_solicitacao |
| trg_orcamento_solicitacoes | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.orcamento_ao_mudar |
| trg_solicitacao_quantidade_compra | BEFORE | INSERT OR UPDATE | ROW | enabled | public.tg_solicitacao_quantidade_compra |
| trg_solicitacoes_autor_arquivamento | BEFORE | INSERT OR UPDATE | ROW | enabled | public.registrar_autor_do_arquivamento |
| trg_update_solicitacoes_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| validate_solicitacao_status | BEFORE | UPDATE | ROW | enabled | public.validate_solicitacao_status_transition |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
