-- Indice para a listagem de fornecedores por organizacao, ordenada por razao social.
--
-- CAUSA RAIZ (medida em producao em 25/12/2026):
--   A tela de fornecedores (PostgREST) faz
--     where organization_id = $1 order by razao_social asc limit $2 offset $3
--   O unique/btree existente `idx_fornecedores_org_status_razao` e
--     (organization_id, status, razao_social)
--   Como `status` fica ENTRE as duas colunas que a consulta usa, o ORDER BY nao
--   consegue aproveitar o indice: o Postgres precisa ler todas as linhas da
--   organizacao, ordenar em memoria e so entao paginar. O outro indice,
--   `idx_fornecedores_razao_social`, e (razao_social) puro -- serve a ordem, mas
--   nao filtra por organizacao.
--
--   Plano real ANTES (1 organizacao, tabela de 1.954 linhas):
--     Index Scan using idx_fornecedores_razao_social
--       Filter: (organization_id = ...)        <-- le e descarta, sem Index Cond
--       Buffers: shared hit=28
--     Execution Time: 3.317 ms
--
--   Plano real DEPOIS do indice abaixo (mesma transacao, revertida):
--     Index Scan using <indice novo>
--       Index Cond: (organization_id = ...)    <-- filtra DENTRO do indice
--       Buffers: shared hit=26 read=2
--     Execution Time: 0.071 ms
--
--   Com uma so organizacao o custo absoluto parece pequeno, mas o trabalho
--   descartado cresce com o numero de organizacoes: com N organizacoes o
--   servidor percorre N x 25 linhas para devolver 25. Em `pg_stat_statements`
--   esta consulta acumulou 1.278 ms de media por chamada (59 chamadas,
--   75,4 s no total) -- a maior media das consultas da aplicacao.
--
-- POR QUE SO ESTE INDICE:
--   Testei tambem um indice para o UPDATE de inativacao da sincronizacao do
--   Singu, `(tenant_id, origem, status) where status <> 'inativo'`. O planejador
--   RECUSOU o indice e manteve Seq Scan em 1.053 ms sobre 1.954 linhas, que ja
--   e praticamente o piso de custo. Criar aquele indice so adicionaria escrita
--   em todo INSERT/UPDATE de fornecedores sem leitura nenhuma. Nao foi criado.
--   O custo de 580 ms do `aplicar_espelho_singu_fornecedores` vem do UPDATE
--   reescrever 12 indices de uma vez quando inativa milhares de linhas -- isso
--   e comportamento esperado de um lote grande, nao falta de indice.
--
--   O indice de `cron.job_run_details` (739 ms) NAO pode ser criado por
--   migration: a tabela pertence a `supabase_admin` e o canal de aplicacao
--   conecta como `postgres` (ERROR 42501: must be owner of table
--   job_run_details). Ja foi diagnosticado e aposentado em RETIRADA_20261223130000.md.
--
-- Idempotente: if not exists.

create index if not exists idx_fornecedores_org_razao
  on public.fornecedores (organization_id, razao_social);

comment on index public.idx_fornecedores_org_razao is
  'Listagem de fornecedores por organizacao ordenada por razao social: sem status entre as colunas, o ORDER BY usa Index Cond em vez de Filter.';