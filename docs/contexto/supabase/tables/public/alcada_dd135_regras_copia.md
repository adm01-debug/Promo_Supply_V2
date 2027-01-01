# public.alcada_dd135_regras_copia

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
| 1 | `id` | `uuid` | não |  |  |  |
| 2 | `ativo_antes` | `boolean` | sim |  |  |  |
| 3 | `escalacao_automatica_antes` | `boolean` | sim |  |  |  |
| 4 | `escalacao_para_antes` | `uuid` | sim |  |  |  |
| 5 | `ativo_depois` | `boolean` | sim |  |  |  |
| 6 | `escalacao_automatica_depois` | `boolean` | sim |  |  |  |
| 7 | `escalacao_para_depois` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| alcada_dd135_regras_copia_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| alcada_dd135_regras_copia_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX alcada_dd135_regras_copia_pkey ON public.alcada_dd135_regras_copia USING btree (id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
