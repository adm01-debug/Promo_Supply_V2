-- Rollback de 20261216120000_porta_prazo_aceite_por_fornecedor.sql
--
-- Remove a porta de leitura. Nada mais depende dela: e' view sobre pedidos e
-- fornecedores, sem tabela, cron, grant de escrita ou dado proprio.
-- Quem consome (motor da politica de prazo) volta a usar o tempo padrao
-- cadastrado e marca a etapa como "estimativa".
--
-- Aplicar so com o dono, depois de conferir que nenhum consumidor externo ainda
-- consulta public.prazo_aceite_por_fornecedor.

DROP VIEW IF EXISTS public.prazo_aceite_por_fornecedor;