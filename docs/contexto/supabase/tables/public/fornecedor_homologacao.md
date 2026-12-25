# public.fornecedor_homologacao

> RB-020: desfecho da homologacao do fornecedor (homologado, nao homologado ou provisorio RN-22), com aprovador e validade.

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
| 4 | `desfecho` | `text` | não |  |  |  |
| 5 | `observacao` | `text` | sim |  |  |  |
| 6 | `provisorio_limite` | `numeric` | sim |  |  |  |
| 7 | `provisorio_expira_em` | `date` | sim |  |  |  |
| 8 | `aprovado_por` | `uuid` | sim |  |  |  |
| 9 | `aprovado_em` | `timestamp with time zone` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `singu_fornecedor_id` | `uuid` | sim |  |  | Chave do dono: id do fornecedor no Singu. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_homologacao_desfecho_check | CHECK | `CHECK (desfecho = ANY (ARRAY['homologado'::text, 'nao_homologado'::text, 'provisorio'::text]))` |  |  | sim |
| fornecedor_homologacao_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |
| fornecedor_homologacao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_homologacao_provisorio_check | CHECK | `CHECK (desfecho <> 'provisorio'::text OR provisorio_limite IS NOT NULL AND provisorio_limite > 0::numeric AND provisorio_limite <= 5000::numeric AND provisorio_expira_em IS NOT NULL)` |  |  | sim |
| fornecedor_homologacao_tenant_id_fkey | FOREIGN KEY | `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| fornecedor_homologacao_um_por_fornecedor | UNIQUE | `UNIQUE (fornecedor_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_homologacao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_homologacao_pkey ON public.fornecedor_homologacao USING btree (id)` |
| fornecedor_homologacao_um_por_fornecedor | btree | fornecedor_id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_homologacao_um_por_fornecedor ON public.fornecedor_homologacao USING btree (fornecedor_id)` |
| idx_fornecedor_homologacao_tenant | btree | tenant_id, desfecho | não | sim |  | `CREATE INDEX idx_fornecedor_homologacao_tenant ON public.fornecedor_homologacao USING btree (tenant_id, desfecho)` |
| ix_public_fornecedor_homologacao_singu_fornecedor_id | btree | singu_fornecedor_id | não | sim |  | `CREATE INDEX ix_public_fornecedor_homologacao_singu_fornecedor_id ON public.fornecedor_homologacao USING btree (singu_fornecedor_id)` |


## Policies (RLS)

### `fornecedor_homologacao_aprovador`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role))` |

### `fornecedor_homologacao_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `tenant_isolation_fornecedor_homologacao`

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
| trg_fill_tenant_id_from_fornecedor_homologacao | BEFORE | INSERT | ROW | enabled | public.fill_tenant_id_from_fornecedor_homologacao |
| trg_fornecedor_homologacao_set_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
