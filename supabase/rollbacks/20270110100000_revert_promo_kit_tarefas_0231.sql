-- Volta de 20270110100000_promo_kit_tarefas_0231.sql.
--
-- O kit 0.23.1 so acrescenta colunas e troca corpo de funcao: nenhuma linha muda. Este
-- arquivo tira o que e novo e nada mais usa. As demais funcoes ficam na 0.23.1: as edges
-- da 0.20.1 e da 0.23.1 falam com elas do mesmo jeito. Colunas novas ficam, sao opcionais.
--
-- Se for preciso tambem o corpo antigo das funcoes, depois deste arquivo rode, nesta ordem
-- (ensaiado):
--   1. drop function if exists public.tarefas_publicar_ponte(public.tarefas, text, timestamptz);
--      o tipo de retorno mudou, e `create or replace` nao troca tipo de retorno;
--   2. 20261221100000_promo_tarefas_modelo.sql
--   3. 20261231180000_promo_eventos_02001.sql
--   4. 20261231191000_eventos_publicar_so_servico.sql
-- `tarefas_pode` e `tarefas_pode_configurar` ficam com o corpo da 20261221100000.
begin;
set local lock_timeout = '5s';
drop view if exists public.evento_inbox_sem_tratador;
drop view if exists public.tarefa_inbox_sem_tratador;
drop function if exists public.eventos_reprocessar_sem_tratador(text, timestamptz, integer);
drop function if exists public.acesso_colegas_do_time();
drop function if exists public.tarefas_regras_semear(text);
drop function if exists public.tarefas_regras_ligar(text, text[], boolean);
drop function if exists public.tarefas_regras_semente(text);
commit;
