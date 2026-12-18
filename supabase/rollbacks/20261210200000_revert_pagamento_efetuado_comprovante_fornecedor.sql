-- Rollback de 20261210200000_pagamento_efetuado_comprovante_fornecedor.sql (RB-013).
--
-- ATENCAO: apaga os comprovantes recebidos do Finance (tabela comprovantes_fornecedor),
-- a inbox de eventos e o marco do prazo de producao. Os arquivos continuam no bucket
-- `comprovantes`; as parcelas ja marcadas como pagas em `pagamentos` NAO voltam a pendente
-- (o Finance pagou de verdade). Rodar so com o dono.

DROP POLICY IF EXISTS "storage_comprovante_fornecedor_select" ON storage.objects;

DROP FUNCTION IF EXISTS public.marcar_comprovante_enviado(uuid);
DROP FUNCTION IF EXISTS public.registrar_falha_arquivo_comprovante(uuid, text);
DROP FUNCTION IF EXISTS public.anexar_arquivo_comprovante(uuid, text, text, bigint, text);
DROP FUNCTION IF EXISTS public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb);

DROP TABLE IF EXISTS public.comprovantes_fornecedor;
DROP FUNCTION IF EXISTS public.guard_comprovante_fornecedor_envio();
DROP TABLE IF EXISTS public.evento_inbox;

ALTER TABLE public.pedidos DROP CONSTRAINT IF EXISTS pedidos_producao_inicio_origem_check;
ALTER TABLE public.pedidos
  DROP COLUMN IF EXISTS producao_inicio_origem,
  DROP COLUMN IF EXISTS producao_inicio_em;
