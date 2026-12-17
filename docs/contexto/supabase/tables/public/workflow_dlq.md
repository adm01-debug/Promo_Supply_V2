# public.workflow_dlq

> Dead-letter queue das operacoes de aprovacao que falharam na API. Substitui o localStorage do hook useWorkflowDLQ para a pendencia sobreviver ao navegador.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `organization_id` | `uuid` | não |  |  |  |
| 4 | `tipo` | `text` | não |  |  |  |
| 5 | `payload` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 6 | `erro` | `text` | não | `''::text` |  | Mensagem da ultima falha, mostrada no WorkflowDLQPanel. |
| 7 | `status` | `text` | não | `'pendente'::text` |  | pendente = aguardando retry; descartada = alguem decidiu nao reprocessar (fica no historico). |
| 8 | `retry_count` | `integer` | não | `0` |  |  |
| 9 | `next_retry_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `criado_por` | `uuid` | sim |  |  |  |
| 11 | `falhou_em` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| workflow_dlq_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| workflow_dlq_retry_nao_negativo | CHECK | `CHECK (retry_count >= 0)` |  |  | sim |
| workflow_dlq_status_valido | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'descartada'::text]))` |  |  | sim |
| workflow_dlq_tipo_valido | CHECK | `CHECK (tipo = ANY (ARRAY['create_workflow'::text, 'approve_step'::text, 'reject_step'::text, 'escalate'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_workflow_dlq_pendentes | btree | tenant_id, next_retry_at | não | sim | `(status = 'pendente'::text)` | `CREATE INDEX idx_workflow_dlq_pendentes ON public.workflow_dlq USING btree (tenant_id, next_retry_at) WHERE (status = 'pendente'::text)` |
| workflow_dlq_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX workflow_dlq_pkey ON public.workflow_dlq USING btree (id)` |


## Policies (RLS)

### `workflow_dlq_insert_proprio`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(tenant_in_my_group(tenant_id) AND (criado_por = ( SELECT auth.uid() AS uid)))` |

### `workflow_dlq_select_grupo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK |  |

### `workflow_dlq_update_grupo`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK | `tenant_in_my_group(tenant_id)` |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
