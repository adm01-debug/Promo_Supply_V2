-- Rollback de 20261215100000_triagem_ok_libera_parcela_do_fabricado.sql (evento 22 / RN-21).
--
-- ATENCAO: apaga o registro das triagens (`pedidos.triagem_ok_em`, `pedidos.triagem_resumo`)
-- e as linhas de `evento_inbox` do tipo `triagem.ok`. As parcelas ja liberadas continuam
-- 'aprovado' em `pagamentos` — o saldo do fabricado foi liberado por uma triagem real e nao
-- volta a pendente por causa de rollback. Rodar so com o dono.

DROP FUNCTION IF EXISTS public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb);

ALTER TABLE public.pedidos
  DROP COLUMN IF EXISTS triagem_resumo,
  DROP COLUMN IF EXISTS triagem_ok_em;

DELETE FROM public.evento_inbox WHERE tipo = 'triagem.ok';