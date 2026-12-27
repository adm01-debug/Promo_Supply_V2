# public.tarefa_ferias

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


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `dp_ferias_id` | `text` | não |  |  |  |
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `inicio` | `date` | não |  |  |  |
| 4 | `fim` | `date` | não |  |  |  |
| 5 | `situacao` | `text` | não |  |  |  |
| 6 | `ocorrido_em` | `timestamp with time zone` | não |  |  |  |
| 7 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_ferias_check | CHECK | `CHECK (fim >= inicio)` |  |  | sim |
| tarefa_ferias_pkey | PRIMARY KEY | `PRIMARY KEY (dp_ferias_id)` |  |  | sim |
| tarefa_ferias_situacao_check | CHECK | `CHECK (situacao = ANY (ARRAY['marcada'::text, 'encerrada'::text, 'cancelada'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_ferias_colaborador_idx | btree | colaborador_id, inicio, fim | não | sim | `(situacao = 'marcada'::text)` | `CREATE INDEX tarefa_ferias_colaborador_idx ON public.tarefa_ferias USING btree (colaborador_id, inicio, fim) WHERE (situacao = 'marcada'::text)` |
| tarefa_ferias_pkey | btree | dp_ferias_id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_ferias_pkey ON public.tarefa_ferias USING btree (dp_ferias_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
