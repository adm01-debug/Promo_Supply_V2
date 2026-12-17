# public.qualification_requirements

> Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `name` | `text` | não |  |  |  |
| 3 | `description` | `text` | sim |  |  |  |
| 4 | `category` | `text` | não | `'geral'::text` |  |  |
| 5 | `is_mandatory` | `boolean` | não | `true` |  |  |
| 6 | `validity_days` | `integer` | sim |  |  |  |
| 7 | `applies_to_types` | `text[]` | sim | `ARRAY['nacional'::text, 'internacional'::text, 'local'::text]` |  | Tipos de fornecedor a que o requisito se aplica. So os tres valores de fornecedores_tipo_check: nacional, internacional, local (local = DISTRIBUIDORA na tela). NULL nao casa com tipo nenhum em calculate_supplier_qualification_score (v_supplier_type = ANY(applies_to_types)), entao requisito com NULL nao entra na nota de ninguem. |
| 8 | `weight` | `integer` | não | `10` |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `is_active` | `boolean` | não | `true` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| qualification_requirements_applies_to_types_check | CHECK | `CHECK (applies_to_types IS NULL OR COALESCE(array_length(applies_to_types, 1), 0) >= 1 AND applies_to_types <@ ARRAY['nacional'::text, 'internacional'::text, 'local'::text])` |  |  | sim |
| qualification_requirements_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.supplier_documents | supplier_documents_requirement_id_fkey | requirement_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| qualification_requirements_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX qualification_requirements_pkey ON public.qualification_requirements USING btree (id)` |


## Policies (RLS)

### `Admin and coordinator can manage requirements`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(EXISTS ( SELECT 1    FROM user_roles   WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = ANY (ARRAY['admin'::app_role, 'coordinator'::app_role])))))` |
| WITH CHECK |  |

### `Procurement roles can view qualification requirements`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_qualification_requirements_set_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
