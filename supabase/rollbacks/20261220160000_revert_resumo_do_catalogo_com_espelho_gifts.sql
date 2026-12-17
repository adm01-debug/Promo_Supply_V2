-- Reverte 20261220160000_resumo_do_catalogo_com_espelho_gifts.sql: devolve
-- `public.catalogo_produtos_resumo(uuid)` a assinatura de quatro colunas da
-- 20261220130000. A tela volta a nao mostrar a idade do espelho do Gifts.
--
-- O DROP e necessario porque o tipo de retorno muda.

DROP FUNCTION IF EXISTS public.catalogo_produtos_resumo(uuid);

CREATE OR REPLACE FUNCTION public.catalogo_produtos_resumo(p_organization_id uuid)
RETURNS TABLE (
  total           bigint,
  ativos          bigint,
  com_referencia  bigint,
  preco_medio     numeric
)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $$
  SELECT
    count(*)                                                        AS total,
    count(*) FILTER (WHERE p.ativo)                                 AS ativos,
    count(*) FILTER (WHERE coalesce(p.preco_referencia, 0) > 0)     AS com_referencia,
    avg(p.preco_medio) FILTER (WHERE coalesce(p.preco_medio, 0) > 0) AS preco_medio
  FROM public.produtos p
  WHERE p.organization_id = p_organization_id;
$$;

COMMENT ON FUNCTION public.catalogo_produtos_resumo(uuid) IS
  'Totais do catalogo de produtos (total, ativos, com preco de referencia, preco medio) sobre todas as linhas visiveis pela RLS. Existe porque a tela pagina no servidor e a pagina nao serve para contar; o PostgREST corta em max_rows = 1000.';

REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO service_role;
