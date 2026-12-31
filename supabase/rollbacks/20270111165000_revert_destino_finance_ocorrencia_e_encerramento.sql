-- ============================================================================
-- Reversao de 20270111165000_destino_finance_ocorrencia_e_encerramento.sql
-- O destino deixa de assinar o aviso de ocorrencia resolvida. NAO apaga evento,
-- entrega nem o que o Finance ja recebeu. Entrega que ja esta na fila continua
-- saindo. Avisos novos voltam a ser guardados como "sem destino", para sair
-- depois.
-- ============================================================================
UPDATE public.evento_destinos
   SET tipos = array_remove(tipos, 'ocorrencia.resolvida')
 WHERE nome = 'finance';
