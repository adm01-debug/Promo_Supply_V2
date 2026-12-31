# public.pedidos_de_cotacao

> Pedido de custo de item fora do catalogo, vindo do Gifts. Uma linha por revisao (E709).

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
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `gifts_orcamento_id` | `text` | não |  |  |  |
| 4 | `gifts_item_id` | `text` | não |  |  |  |
| 5 | `revisao` | `integer` | não |  |  |  |
| 6 | `orcamento_numero` | `text` | não |  |  |  |
| 7 | `descricao` | `text` | não |  |  |  |
| 8 | `quantidade` | `numeric` | não |  |  |  |
| 9 | `gravacao` | `jsonb` | sim |  |  |  |
| 10 | `observacao` | `text` | sim |  |  |  |
| 11 | `foto_ref` | `text` | sim |  |  |  |
| 12 | `responder_ate` | `timestamp with time zone` | sim |  |  |  |
| 13 | `vendedor_dp_colaborador_id` | `text` | sim |  |  |  |
| 14 | `singu_fornecedor_sugerido_id` | `text` | sim |  |  |  |
| 15 | `status` | `text` | não | `'aberto'::text` |  |  |
| 16 | `motivo` | `text` | sim |  |  |  |
| 17 | `cotacao_id` | `uuid` | sim |  |  |  |
| 18 | `resposta` | `jsonb` | sim |  |  |  |
| 19 | `respondido_por` | `uuid` | sim |  |  |  |
| 20 | `respondido_em` | `timestamp with time zone` | sim |  |  |  |
| 21 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedidos_de_cotacao_check | CHECK | `CHECK ((status = 'cotado'::text) = (cotacao_id IS NOT NULL))` |  |  | sim |
| pedidos_de_cotacao_cotacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (cotacao_id) REFERENCES cotacoes(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| pedidos_de_cotacao_descricao_check | CHECK | `CHECK (btrim(descricao) <> ''::text)` |  |  | sim |
| pedidos_de_cotacao_gifts_item_id_check | CHECK | `CHECK (btrim(gifts_item_id) <> ''::text)` |  |  | sim |
| pedidos_de_cotacao_gifts_orcamento_id_check | CHECK | `CHECK (btrim(gifts_orcamento_id) <> ''::text)` |  |  | sim |
| pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key | UNIQUE | `UNIQUE (gifts_orcamento_id, gifts_item_id, revisao)` |  |  | sim |
| pedidos_de_cotacao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pedidos_de_cotacao_quantidade_check | CHECK | `CHECK (quantidade > 0::numeric)` |  |  | sim |
| pedidos_de_cotacao_revisao_check | CHECK | `CHECK (revisao >= 1)` |  |  | sim |
| pedidos_de_cotacao_status_check | CHECK | `CHECK (status = ANY (ARRAY['aberto'::text, 'cotado'::text, 'sem_fornecedor'::text, 'cancelado'::text, 'substituido'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pedidos_de_cotacao_abertos | btree | tenant_id, criado_em | não | sim | `(status = 'aberto'::text)` | `CREATE INDEX pedidos_de_cotacao_abertos ON public.pedidos_de_cotacao USING btree (tenant_id, criado_em) WHERE (status = 'aberto'::text)` |
| pedidos_de_cotacao_cotacao | btree | cotacao_id | não | sim | `(cotacao_id IS NOT NULL)` | `CREATE INDEX pedidos_de_cotacao_cotacao ON public.pedidos_de_cotacao USING btree (cotacao_id) WHERE (cotacao_id IS NOT NULL)` |
| pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key | btree | gifts_orcamento_id, gifts_item_id, revisao | sim | sim |  | `CREATE UNIQUE INDEX pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key ON public.pedidos_de_cotacao USING btree (gifts_orcamento_id, gifts_item_id, revisao)` |
| pedidos_de_cotacao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pedidos_de_cotacao_pkey ON public.pedidos_de_cotacao USING btree (id)` |


## Policies (RLS)

### `Compras le os pedidos de cotacao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(tenant_in_my_group(tenant_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
