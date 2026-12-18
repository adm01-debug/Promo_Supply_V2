-- ============================================================================
-- Rollback de 20261203010000_congelamento_fiscal_imutavel.sql
--
-- ATENCAO: REABRE as tres portas de escrita em DADO FISCAL. Depois disto,
-- qualquer usuario com a policy "Buyers coordinators admins can manage order
-- items" (admin/coordinator/buyer, cmd=ALL) volta a poder, em item de pedido JA
-- EMITIDO ou ENTREGUE:
--   UPDATE  reescrever descricao, quantidade, valor_unitario, valor_total,
--           codigo_fornecedor, ncm, ipi_rate e o vinculo com o PIM;
--   DELETE  apagar a linha (e, de tabela, zerar devolucao_itens.pedido_item_id,
--           que e ON DELETE SET NULL);
--   INSERT  lancar linha nova, inflando o total do documento.
-- Juntos, DELETE + INSERT reescrevem a nota de um pedido entregue sem deixar
-- rastro -- e o congelamento que o AGENTS.md trata como exigencia fiscal deixa
-- de existir no banco.
-- So rode se o gatilho estiver barrando um fluxo legitimo, e nesse caso corrija
-- a regra da operacao que esta barrando (lista de colunas liberadas no UPDATE,
-- ou lista de status no INSERT/DELETE) em vez de deixar o buraco aberto.
-- ============================================================================

DROP TRIGGER IF EXISTS a1_guard_pedido_item_congelado ON public.pedido_itens;
DROP FUNCTION IF EXISTS public.guard_pedido_item_congelado();
