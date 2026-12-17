# public.produto_personalizacoes

> Copia das tecnicas de personalizacao disponiveis por produto. Fonte: product_personalization_options do Promo Gifts V4.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `organization_id` | `uuid` | sim |  |  |  |
| 3 | `produto_id` | `uuid` | não |  |  |  |
| 4 | `gifts_technique_id` | `uuid` | sim |  |  |  |
| 5 | `tecnica_codigo` | `text` | sim |  |  |  |
| 6 | `tecnica_nome` | `text` | não |  |  |  |
| 7 | `preco_base` | `numeric(12,2)` | sim |  |  |  |
| 8 | `preco_por_cor` | `numeric(12,2)` | sim |  |  |  |
| 9 | `preco_por_posicao` | `numeric(12,2)` | sim |  |  |  |
| 10 | `preco_por_unidade` | `numeric(12,2)` | sim |  |  |  |
| 11 | `max_cores` | `integer` | sim |  |  |  |
| 12 | `max_area` | `jsonb` | sim |  |  |  |
| 13 | `posicoes_disponiveis` | `jsonb` | sim | `'[]'::jsonb` |  |  |
| 14 | `prazo_producao_dias` | `integer` | sim |  |  |  |
| 15 | `recomendada` | `boolean` | não | `false` |  |  |
| 16 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| produto_personalizacoes_organization_id_fkey | FOREIGN KEY | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| produto_personalizacoes_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| produto_personalizacoes_produto_id_fkey | FOREIGN KEY | `FOREIGN KEY (produto_id) REFERENCES produtos(id) ON UPDATE CASCADE ON DELETE CASCADE` | CASCADE | CASCADE | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_produto_personalizacoes_organization | btree | organization_id | não | sim |  | `CREATE INDEX idx_produto_personalizacoes_organization ON public.produto_personalizacoes USING btree (organization_id)` |
| idx_produto_personalizacoes_produto | btree | produto_id | não | sim |  | `CREATE INDEX idx_produto_personalizacoes_produto ON public.produto_personalizacoes USING btree (produto_id)` |
| produto_personalizacoes_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX produto_personalizacoes_pkey ON public.produto_personalizacoes USING btree (id)` |
| uq_produto_personalizacoes_tecnica | btree | produto_id, gifts_technique_id | sim | sim | `(gifts_technique_id IS NOT NULL)` | `CREATE UNIQUE INDEX uq_produto_personalizacoes_tecnica ON public.produto_personalizacoes USING btree (produto_id, gifts_technique_id) WHERE (gifts_technique_id IS NOT NULL)` |


## Policies (RLS)

### `Authenticated users can view personalizacoes`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(( SELECT auth.uid() AS uid) IS NOT NULL)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_update_produto_personalizacoes_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
