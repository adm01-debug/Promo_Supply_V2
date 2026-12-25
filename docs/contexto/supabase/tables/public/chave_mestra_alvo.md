# public.chave_mestra_alvo

> Declaração deste sistema (E039): qual tabela local é qual entidade do ecossistema. Só esta tabela muda de repo para repo.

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
| 1 | `tabela` | `text` | não |  |  |  |
| 2 | `entidade` | `text` | não |  |  |  |
| 3 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| chave_mestra_alvo_entidade_fkey | FOREIGN KEY | `FOREIGN KEY (entidade) REFERENCES chave_mestra_registro(entidade)` | NO ACTION | NO ACTION | sim |
| chave_mestra_alvo_pkey | PRIMARY KEY | `PRIMARY KEY (tabela)` |  |  | sim |
| chave_mestra_alvo_tabela_qualificada | CHECK | `CHECK (tabela ~ '^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$'::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| chave_mestra_alvo_entidade_idx | btree | entidade | não | sim |  | `CREATE INDEX chave_mestra_alvo_entidade_idx ON public.chave_mestra_alvo USING btree (entidade)` |
| chave_mestra_alvo_pkey | btree | tabela | sim | sim |  | `CREATE UNIQUE INDEX chave_mestra_alvo_pkey ON public.chave_mestra_alvo USING btree (tabela)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
