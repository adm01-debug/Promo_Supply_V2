# public.acesso_delegacao

> E027: A empresta papeis para B entre inicio e fim (ferias, afastamento). papeis vazio = todos os papeis de A. revogada_em fecha antes do fim da janela.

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
| 2 | `de_colaborador` | `uuid` | não |  |  |  |
| 3 | `para_colaborador` | `uuid` | não |  |  |  |
| 4 | `papeis` | `text[]` | não | `'{}'::text[]` |  |  |
| 5 | `inicio` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `fim` | `timestamp with time zone` | não |  |  |  |
| 7 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `revogada_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| acesso_delegacao_check | CHECK | `CHECK (para_colaborador <> de_colaborador)` |  |  | sim |
| acesso_delegacao_check1 | CHECK | `CHECK (fim > inicio)` |  |  | sim |
| acesso_delegacao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| acesso_delegacao_de_idx | btree | de_colaborador, inicio, fim | não | sim | `(revogada_em IS NULL)` | `CREATE INDEX acesso_delegacao_de_idx ON public.acesso_delegacao USING btree (de_colaborador, inicio, fim) WHERE (revogada_em IS NULL)` |
| acesso_delegacao_para_idx | btree | para_colaborador, inicio, fim | não | sim | `(revogada_em IS NULL)` | `CREATE INDEX acesso_delegacao_para_idx ON public.acesso_delegacao USING btree (para_colaborador, inicio, fim) WHERE (revogada_em IS NULL)` |
| acesso_delegacao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX acesso_delegacao_pkey ON public.acesso_delegacao USING btree (id)` |


## Policies (RLS)

### `acesso_delegacao_ler_minhas`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((para_colaborador = acesso_meu_colaborador_id()) OR (de_colaborador = acesso_meu_colaborador_id()))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
