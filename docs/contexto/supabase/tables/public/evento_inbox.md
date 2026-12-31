# public.evento_inbox

> Eventos recebidos de outros sistemas, por evento_id, para o consumo ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-inbox) escreve.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.evento_fila_motivos, public.evento_inbox_sem_tratador, public.evento_rota_entrada, public.tarefa_inbox_sem_tratador |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `evento_id` | `uuid` | não |  |  |  |
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `origem` | `text` | sim |  |  |  |
| 4 | `ocorrido_em` | `timestamp with time zone` | sim |  |  |  |
| 5 | `ids` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 6 | `dados` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 7 | `recebido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `processado_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `motivo` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| evento_inbox_pkey | PRIMARY KEY | `PRIMARY KEY (evento_id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.comprovantes_fornecedor | comprovantes_fornecedor_evento_id_fkey | evento_id | RESTRICT |
| public.evento_inbox_erros | evento_inbox_erros_evento_id_fkey | evento_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| evento_inbox_motivo_idx | btree | motivo, tipo, recebido_em | não | sim | `(motivo IS NOT NULL)` | `CREATE INDEX evento_inbox_motivo_idx ON public.evento_inbox USING btree (motivo, tipo, recebido_em) WHERE (motivo IS NOT NULL)` |
| evento_inbox_ocorrencia_por_pedido | btree |  | não | sim | `(tipo = 'ocorrencia.aberta'::text)` | `CREATE INDEX evento_inbox_ocorrencia_por_pedido ON public.evento_inbox USING btree (lower((ids ->> 'supply_pedido_compra_id'::text))) WHERE (tipo = 'ocorrencia.aberta'::text)` |
| evento_inbox_pkey | btree | evento_id | sim | sim |  | `CREATE UNIQUE INDEX evento_inbox_pkey ON public.evento_inbox USING btree (evento_id)` |
| evento_inbox_tipo_idx | btree | tipo, recebido_em | não | sim |  | `CREATE INDEX evento_inbox_tipo_idx ON public.evento_inbox USING btree (tipo, recebido_em)` |
| evento_inbox_triagem_por_pedido | btree |  | não | sim | `(tipo = 'triagem.ok'::text)` | `CREATE INDEX evento_inbox_triagem_por_pedido ON public.evento_inbox USING btree (lower((ids ->> 'supply_pedido_compra_id'::text))) WHERE (tipo = 'triagem.ok'::text)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_evento_inbox_processar | AFTER | INSERT | ROW | enabled | public.evento_inbox_ao_receber |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
