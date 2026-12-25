# public.fornecedor_homologacao_checklist

> RB-020: um item do checklist de homologacao de fornecedor (Receita, Escavador, financeiro, Street View, Google, Reclame Aqui, visita) com resultado e evidencia.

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
| 2 | `fornecedor_id` | `uuid` | não |  |  |  |
| 3 | `tenant_id` | `uuid` | não |  |  |  |
| 4 | `item` | `text` | não |  |  |  |
| 5 | `resultado` | `text` | não | `'pendente'::text` |  |  |
| 6 | `evidencia` | `text` | sim |  |  |  |
| 7 | `observacao` | `text` | sim |  |  |  |
| 8 | `processos` | `jsonb` | sim |  |  |  |
| 9 | `conferido_por` | `uuid` | sim |  |  |  |
| 10 | `conferido_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_homologacao_checklist_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| fornecedor_homologacao_checklist_item_check | CHECK | `CHECK (item = ANY (ARRAY['receita'::text, 'escavador'::text, 'financeiro'::text, 'street_view'::text, 'google'::text, 'reclame_aqui'::text, 'visita'::text]))` |  |  | sim |
| fornecedor_homologacao_checklist_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_homologacao_checklist_processos_check | CHECK | `CHECK (processos IS NULL OR jsonb_typeof(processos) = 'array'::text)` |  |  | sim |
| fornecedor_homologacao_checklist_resultado_check | CHECK | `CHECK (resultado = ANY (ARRAY['pendente'::text, 'aprovado'::text, 'reprovado'::text, 'nao_se_aplica'::text]))` |  |  | sim |
| fornecedor_homologacao_checklist_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| fornecedor_homologacao_checklist_um_por_item | UNIQUE | `UNIQUE (fornecedor_id, item)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_homologacao_checklist_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_homologacao_checklist_pkey ON public.fornecedor_homologacao_checklist USING btree (id)` |
| fornecedor_homologacao_checklist_um_por_item | btree | fornecedor_id, item | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_homologacao_checklist_um_por_item ON public.fornecedor_homologacao_checklist USING btree (fornecedor_id, item)` |
| idx_fornecedor_homologacao_checklist_fornecedor | btree | fornecedor_id | não | sim |  | `CREATE INDEX idx_fornecedor_homologacao_checklist_fornecedor ON public.fornecedor_homologacao_checklist USING btree (fornecedor_id)` |


## Policies (RLS)

### `fornecedor_homologacao_checklist_compras`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role))` |

### `fornecedor_homologacao_checklist_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `tenant_isolation_fornecedor_homologacao_checklist`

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
| trg_fill_tenant_id_from_fornecedor_homologacao_checklist | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_fornecedor_homologacao |
| trg_fornecedor_homologacao_checklist_set_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
