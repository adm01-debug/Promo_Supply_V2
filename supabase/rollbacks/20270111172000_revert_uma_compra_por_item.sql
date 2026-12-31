-- Volta da 20270111172000. Sai so a trava; a coluna `papel_compra` e os valores ficam.
-- A receive-os-sync publicada continua funcionando sem o indice, so que sem a garantia do banco.
SET LOCAL lock_timeout = '5s';
DROP INDEX IF EXISTS public.uq_solicitacoes_item_papel;
