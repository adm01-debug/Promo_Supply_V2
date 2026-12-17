CREATE OR REPLACE FUNCTION public.catalogo_produtos_resumo(p_organization_id uuid)
 RETURNS TABLE(total bigint, ativos bigint, com_referencia bigint, preco_medio numeric, do_gifts bigint, espelho_mais_recente timestamp with time zone, espelho_mais_antigo timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
  SELECT
    count(*)                                                         AS total,
    count(*) FILTER (WHERE p.ativo)                                  AS ativos,
    count(*) FILTER (WHERE coalesce(p.preco_referencia, 0) > 0)      AS com_referencia,
    avg(p.preco_medio) FILTER (WHERE coalesce(p.preco_medio, 0) > 0) AS preco_medio,
    count(*) FILTER (WHERE p.origem = 'gifts')                       AS do_gifts,
    max(p.gifts_sincronizado_em) FILTER (WHERE p.origem = 'gifts')   AS espelho_mais_recente,
    min(p.gifts_sincronizado_em) FILTER (WHERE p.origem = 'gifts')   AS espelho_mais_antigo
  FROM public.produtos p
  WHERE p.organization_id = p_organization_id;
$function$
