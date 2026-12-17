# public.xbz_api_cache

> Cache de resposta da API da XBZ por chave, para nao repetir chamada dentro da janela. RLS sem policy de proposito: so service_role (edge xbz).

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
| 1 | `req_id` | `bigint` | não |  |  |  |
| 2 | `status` | `integer` | sim |  |  |  |
| 3 | `body` | `text` | sim |  |  |  |
| 4 | `error` | `text` | sim |  |  |  |
| 5 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| xbz_api_cache_pkey | PRIMARY KEY | `PRIMARY KEY (req_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_xbz_api_cache_created | btree | created_at | não | sim |  | `CREATE INDEX idx_xbz_api_cache_created ON public.xbz_api_cache USING btree (created_at)` |
| xbz_api_cache_pkey | btree | req_id | sim | sim |  | `CREATE UNIQUE INDEX xbz_api_cache_pkey ON public.xbz_api_cache USING btree (req_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
