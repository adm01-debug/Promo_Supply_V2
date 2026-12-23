# public.fk_tenant_zero_movidas

> Registro de auditoria das linhas tiradas do tenant zero por migration (tabela, id, tenant_destino, migration). RLS sem policy de proposito: so service_role; e historico de migration, nao dado de uso.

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
| 1 | `id` | `text` | não |  |  |  |
| 2 | `tabela` | `text` | não |  |  |  |
| 3 | `tenant_destino` | `uuid` | não |  |  |  |
| 4 | `movido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `migration` | `text` | não | `'20261208200000'::text` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fk_tenant_zero_movidas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fk_tenant_zero_movidas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fk_tenant_zero_movidas_pkey ON public.fk_tenant_zero_movidas USING btree (id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
