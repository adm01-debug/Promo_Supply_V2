-- Volta de 20270110100000_promo_kit_tarefas_0230.sql.
--
-- O kit 0.23.0 so acrescenta colunas e troca corpo de funcao: nenhuma linha muda. Aqui sai
-- o que e novo e ninguem mais usa. As demais funcoes ficam na 0.23.0: as edges da 0.20.1 e
-- da 0.23.0 falam com elas do mesmo jeito. Colunas novas ficam, sao opcionais.
--
-- Se for preciso o corpo antigo das funcoes, reaplique depois deste arquivo, nesta ordem:
--   20261221100000_promo_tarefas_modelo.sql, 20261231180000_promo_eventos_02001.sql,
--   20261231191000_eventos_publicar_so_servico.sql.
-- NAO reaplique 20270108090000 por cima: `tarefas_pode` e `tarefas_pode_configurar` devem
-- continuar com o corpo desta versao.
begin;
drop view if exists public.evento_inbox_sem_tratador;
drop view if exists public.tarefa_inbox_sem_tratador;
drop function if exists public.eventos_reprocessar_sem_tratador(text, timestamptz, integer);
drop function if exists public.tarefas_regras_semear(text);
drop function if exists public.tarefas_regras_ligar(text, text[], boolean);
drop function if exists public.tarefas_regras_semente(text);
commit;
