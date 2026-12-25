# public.chave_mestra_registro

> Catálogo das chaves do dono (E039). Uma linha por entidade do ecossistema: qual coluna leva a chave, de que tipo e de qual sistema-dono.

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
| 1 | `entidade` | `text` | não |  |  |  |
| 2 | `coluna` | `text` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `dono` | `text` | não |  |  |  |
| 5 | `comentario` | `text` | não |  |  |  |
| 6 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| chave_mestra_registro_pkey | PRIMARY KEY | `PRIMARY KEY (entidade)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.chave_mestra_alvo | chave_mestra_alvo_entidade_fkey | entidade | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| chave_mestra_registro_pkey | btree | entidade | sim | sim |  | `CREATE UNIQUE INDEX chave_mestra_registro_pkey ON public.chave_mestra_registro USING btree (entidade)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
