# public.pedido_ocorrencias

> Ocorrencia de fornecedor aberta pelo Estoki numa OC do Supply (divergencia/reprovacao). Enquanto houver linha com resolvida_em IS NULL a parcela triagem_aprovada da OC fica retida (RN-34).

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
| 2 | `tenant_id` | `uuid` | não |  |  |  |
| 3 | `pedido_id` | `uuid` | não |  |  |  |
| 4 | `origem` | `text` | não | `'estoki'::text` |  |  |
| 5 | `ocorrencia_id` | `text` | não |  |  | Id da ocorrencia no Estoki (dados.ocorrencia_id do evento ocorrencia.aberta@1). Junto com tenant+origem forma a chave de idempotencia. |
| 6 | `motivo` | `text` | não |  |  |  |
| 7 | `quantidade_divergente` | `numeric(12,3)` | sim |  |  |  |
| 8 | `champions_item_id` | `text` | sim |  |  |  |
| 9 | `singu_fornecedor_id` | `text` | sim |  |  |  |
| 10 | `champions_pedido_id` | `text` | sim |  |  |  |
| 11 | `detalhes` | `jsonb` | não | `'{}'::jsonb` |  | Payload do evento ocorrencia.aberta@1 como o Estoki mandou, para o comprador ver o que foi apontado. |
| 12 | `aberta_em` | `timestamp with time zone` | não |  |  |  |
| 13 | `recebida_em` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `resolvida_em` | `timestamp with time zone` | sim |  |  | Quando o comprador encerrou a ocorrencia (fechar_ocorrencia_fornecedor). NULL = aberta, saldo retido. |
| 15 | `resolvida_por` | `uuid` | sim |  |  |  |
| 16 | `resolucao` | `text` | sim |  |  |  |
| 17 | `evento_id` | `uuid` | sim |  |  |  |
| 18 | `situacao_prazo` | `text` | sim |  |  | no_prazo = a ocorrencia foi aberta dentro do prazo de reclamar do fornecedor; prazo_vencido = depois da data-limite (R-22 nao gera tarefa). |
| 19 | `data_limite_reclamacao` | `date` | sim |  |  | Ultimo dia para reclamar com o fornecedor (prazo_reclamacao: LTP 30 corridos da retirada; SPOT 7 uteis do recebimento). |
| 20 | `responsavel_custo` | `text` | sim |  |  | Quem paga a ocorrencia quando houver acordo: promo, fornecedor, transportadora ou cliente. Nulo = ainda em discussao. |
| 21 | `desfecho` | `text` | sim |  |  |  |
| 22 | `valor_abatimento` | `numeric` | sim |  |  | Desconto que vale: o combinado, na proporcao das pecas da ocorrencia que sao pagas. Calculado. |
| 23 | `atualizada_em` | `timestamp with time zone` | sim |  |  |  |
| 24 | `ja_reprovadas` | `boolean` | sim |  |  |  |
| 25 | `desconto_combinado` | `numeric` | sim |  |  | Desconto que Compras digitou para as pecas desta ocorrencia. Uma resolucao nova substitui. |
| 26 | `resolucao_automatica` | `boolean` | não | `false` |  |  |
| 27 | `historico` | `jsonb` | não | `'[]'::jsonb` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedido_ocorrencias_desfecho_check | CHECK | `CHECK ((desfecho IS NULL OR (desfecho = ANY (ARRAY['reposicao'::text, 'abatimento'::text, 'conserto_cobrado'::text, 'devolucao'::text, 'aceito_sem_ajuste'::text]))) AND (valor_abatimento IS NULL OR valor_abatimento > 0::numeric))` |  |  | sim |
| pedido_ocorrencias_idempotente | UNIQUE | `UNIQUE (tenant_id, origem, ocorrencia_id)` |  |  | sim |
| pedido_ocorrencias_motivo_nao_vazio | CHECK | `CHECK (btrim(motivo) <> ''::text)` |  |  | sim |
| pedido_ocorrencias_pedido_id_fkey | FOREIGN KEY | `FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON UPDATE CASCADE ON DELETE RESTRICT` | RESTRICT | CASCADE | sim |
| pedido_ocorrencias_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pedido_ocorrencias_quantidade_positiva | CHECK | `CHECK (quantidade_divergente IS NULL OR quantidade_divergente >= 0::numeric)` |  |  | sim |
| pedido_ocorrencias_resolucao_coerente | CHECK | `CHECK (resolvida_em IS NOT NULL OR resolucao IS NULL)` |  |  | sim |
| pedido_ocorrencias_responsavel_custo_check | CHECK | `CHECK (responsavel_custo IS NULL OR (responsavel_custo = ANY (ARRAY['promo'::text, 'fornecedor'::text, 'transportadora'::text, 'cliente'::text])))` |  |  | sim |
| pedido_ocorrencias_situacao_prazo_check | CHECK | `CHECK (situacao_prazo IS NULL OR (situacao_prazo = ANY (ARRAY['no_prazo'::text, 'prazo_vencido'::text])))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pedido_ocorrencias_abertas | btree | pedido_id | não | sim | `(resolvida_em IS NULL)` | `CREATE INDEX idx_pedido_ocorrencias_abertas ON public.pedido_ocorrencias USING btree (pedido_id) WHERE (resolvida_em IS NULL)` |
| idx_pedido_ocorrencias_pedido | btree | pedido_id | não | sim |  | `CREATE INDEX idx_pedido_ocorrencias_pedido ON public.pedido_ocorrencias USING btree (pedido_id)` |
| idx_pedido_ocorrencias_tenant_recentes | btree | tenant_id, aberta_em | não | sim |  | `CREATE INDEX idx_pedido_ocorrencias_tenant_recentes ON public.pedido_ocorrencias USING btree (tenant_id, aberta_em DESC)` |
| pedido_ocorrencias_idempotente | btree | tenant_id, origem, ocorrencia_id | sim | sim |  | `CREATE UNIQUE INDEX pedido_ocorrencias_idempotente ON public.pedido_ocorrencias USING btree (tenant_id, origem, ocorrencia_id)` |
| pedido_ocorrencias_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pedido_ocorrencias_pkey ON public.pedido_ocorrencias USING btree (id)` |


## Policies (RLS)

### `pedido_ocorrencias_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'buyer'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'coordinator'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'finance'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role))` |
| WITH CHECK |  |

### `pedido_ocorrencias_tenant`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `tenant_in_my_group(tenant_id)` |
| WITH CHECK | `tenant_in_my_group(tenant_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| pedido_ocorrencias_segura_parcela | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.pedido_ocorrencias_segura_parcela |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
