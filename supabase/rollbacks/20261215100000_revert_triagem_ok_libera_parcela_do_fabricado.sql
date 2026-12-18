-- Rollback de 20261215100000_triagem_ok_libera_parcela_do_fabricado.sql (evento 22 / RN-21).
--
-- ATENCAO: apaga o registro das triagens (`pedidos.triagem_ok_em`, `pedidos.triagem_resumo`).
-- As linhas de `evento_inbox` do tipo `triagem.ok` NAO sao apagadas (regra do dono: nada e
-- apagado) -- elas sao a prova de que o evento chegou. As parcelas ja liberadas continuam
-- 'aprovado' em `pagamentos`: o saldo do fabricado foi liberado por uma triagem real e nao
-- volta a pendente por causa de rollback. Rodar so com o dono.

DROP FUNCTION IF EXISTS public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb);

ALTER TABLE public.pedidos
  DROP COLUMN IF EXISTS triagem_resumo,
  DROP COLUMN IF EXISTS triagem_ok_em;

-- evento_inbox pertence ao RB-013 (20261210200000), nao a esta migration: nada e apagado
-- aqui. Se for preciso limpar, e por decisao explicita do dono e por fora deste rollback.