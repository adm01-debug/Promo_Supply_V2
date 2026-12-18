-- Reverte 20261220130000_resumo_do_catalogo_de_produtos.sql
--
-- ATENCAO: sem esta funcao, a tela de catalogo volta a nao ter como contar o
-- catalogo inteiro. Se o front ja estiver paginando no servidor, os quatro
-- cards do topo ficam sem numero. So reverta junto com o front.

DROP FUNCTION IF EXISTS public.catalogo_produtos_resumo(uuid);
DROP INDEX IF EXISTS public.idx_produtos_org_nome;
